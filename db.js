import { initial, validate } from './core.js'
let connection
export function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('pausa-tiempo', 2)
    req.onupgradeneeded = (e) => {
      // v1: raw snapshot. v2: envelope with optimistic revision.
      const store = e.oldVersion
        ? req.transaction.objectStore('state')
        : req.result.createObjectStore('state')
      const read = store.get('root')
      read.onsuccess = () => {
        if (e.oldVersion && !read.result) return req.transaction.abort()
        store.put({ revision: 0, data: e.oldVersion ? read.result : initial() }, 'root')
      }
    }
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(Error('Cierra las otras ventanas y vuelve a abrir.'))
    req.onsuccess = () => {
      connection = req.result
      connection.onversionchange = () => connection.close()
      resolve()
    }
  })
}
// The singleton and all related records commit together. Never overwrite a stale view.
export function transact(revision, mutate) {
  return new Promise((resolve, reject) => {
    const tx = connection.transaction('state', mutate ? 'readwrite' : 'readonly')
    const store = tx.objectStore('state')
    let result, error
    tx.oncomplete = () => resolve(result)
    tx.onabort = () => reject(error || tx.error)
    const read = store.get('root')
    read.onsuccess = () => {
      try {
        result = read.result
        if (!result) throw Error('Faltan datos locales.')
        if (!mutate) return
        if (result.revision !== revision)
          throw Error('Los datos cambiaron en otra ventana. Vuelve a abrir la app antes de continuar.')
        mutate(result.data)
        validate(result.data)
        result.revision++
        store.put(result, 'root')
        const verify = store.get('root')
        verify.onsuccess = () => {
          if (JSON.stringify(verify.result) !== JSON.stringify(result)) tx.abort()
        }
      } catch (e) {
        error = e
        try {
          tx.abort()
        } catch (alreadyAborted) {
          if (alreadyAborted.name !== 'InvalidStateError') throw alreadyAborted
        }
      }
    }
  })
}
