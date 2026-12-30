const assert = require('node:assert/strict'),
  pw = require('playwright'),
  server = require('./server.cjs')
const base = 'http://127.0.0.1:4190/pausa-tiempo/'
server.listen(4190, '127.0.0.1', async () => {
  const b = await pw.chromium.launch({ channel: 'chrome' })
  try {
    const c = await b.newContext(),
      p = await c.newPage()
    await p.goto(base + 'style.css')
    const old = await p.evaluate(async () => {
      const { initial, save, start } = await import('./core.js')
      const d = initial()
      save(
        d,
        { activityId: 'work', date: '2025-01-01', values: ['1', '', ''], note: 'Test' },
        'manual',
        'history',
      )
      start(d, 'work')
      await new Promise((resolve, reject) => {
        const r = indexedDB.open('pausa-tiempo', 1)
        r.onupgradeneeded = () => r.result.createObjectStore('state').put(d, 'root')
        r.onsuccess = () => {
          r.result.close()
          resolve()
        }
        r.onerror = reject
      })
      return d
    })
    await p.goto(base)
    const read = (page) =>
      page.evaluate(async () => {
        const { transact } = await import('./db.js')
        return (await transact()).data
      })
    await p.waitForSelector('.watch')
    assert.deepEqual(await read(p), old)
    const race = await p.evaluate(async () => {
      const { transact } = await import('./db.js')
      const { revision } = await transact()
      const update = (d) => {
        d.settings.lastBackupConfirmedAt = new Date().toISOString()
      }
      return (await Promise.allSettled([transact(revision, update), transact(revision, update)]))
        .map((r) => r.status)
        .sort()
    })
    assert.deepEqual(race, ['fulfilled', 'rejected'])
    const expected = await read(p)
    await p.evaluate(async () => {
      await navigator.serviceWorker.ready
      await caches.open('other-app')
    })
    server.nextVersion = true
    await p.evaluate(async () => {
      const r = await navigator.serviceWorker.ready
      await r.update()
    })
    await p.waitForFunction(async () => !!(await navigator.serviceWorker.ready).waiting)
    await p.close()
    await new Promise((resolve) => setTimeout(resolve, 300))
    const q = await c.newPage()
    await q.goto(base)
    await q.waitForSelector('.watch')
    await q.waitForFunction(async () => !(await caches.keys()).includes('pausa-tiempo-shell-1'))
    assert.deepEqual(await read(q), expected)
    assert.deepEqual((await q.evaluate(() => caches.keys())).sort(), [
      'other-app',
      'pausa-tiempo-shell-2',
    ])
    console.log('Migration, concurrent writes, update OK')
  } finally {
    await b.close()
    server.close()
  }
})
