import {
  local,
  date,
  shift,
  monday,
  first,
  label,
  sum,
  parts,
  clock,
  duration,
  totals,
  summary,
  stamp,
  normalize,
  reminder,
  elapsed,
  start,
  change,
  save,
  backup,
  parse,
  palette,
  validate,
} from './core.js'
import { openDB, transact } from './db.js'
import { icon, sun } from './art.js'
const $ = (s) => document.querySelector(s),
  main = $('main'),
  foot = $('footer'),
  dialog = $('dialog')
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const btn = (action, body, cls = '', attrs = '') =>
  '<button data-do="' + action + '" class="' + cls + '" ' + attrs + '>' + body + '</button>'
const aria = (s) => 'aria-label="' + esc(s) + '"'
const disabled = (b) => (b ? 'disabled' : '')
const primary = (a, b) => btn(a, b, 'primary wide')
const heading = (s, b = 'home') =>
  '<div class="row heading">' + btn(b, icon(18), 'plain', aria('Volver')) + '<h1>' + s + '</h1></div>'
const theme = (i) => {
  const [bg, fg] = palette[i].split(' ')
  return 'style="--bg:#' + bg + ';--fg:#' + fg + '"'
}
const badge = (a) => '<span class="badge" ' + theme(a.color) + '>' + icon(a.icon) + '</span>'
const pages = ['home', 'history', 'stats', 'settings'],
  titles = ['Hoy', 'Historial', 'Estadísticas', 'Ajustes']
const modes = ['Día', 'Semana', 'Mes'],
  states = { running: 'En marcha', paused: 'En pausa', review: 'Por guardar' }
const tabs = (list, index, action) =>
  '<div class="tabs">' +
  list.map((s, i) => btn(action + ':' + i, s, '', 'aria-pressed="' + (index === i) + '"')).join('') +
  '</div>'
const minutes = [5, 10, 15, 25, 30, 45, 60]
const presets = () =>
  '<div class="quick">' +
  minutes.map((n) => btn('quick:' + n, n, '', aria(n + ' minutos'))).join('') +
  '</div>'
const field = (s, id, v, max = 16) =>
  '<label>' +
  s +
  '<input id="' +
  id +
  '" inputmode="numeric" maxlength="' +
  max +
  '" value="' +
  esc(v) +
  '" placeholder="0"></label>'
const nice = (s) => new Date(s).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })
let db,
  revision,
  page = 'home',
  day = local(),
  period = 0,
  cursor = day,
  filter = '',
  list = 0,
  mode = 0,
  draft,
  editId,
  activity,
  custom,
  ready = false,
  preview,
  url,
  exportRev,
  timer,
  oldDay = day
const active = () => db.activeSession
const find = (id) => db.activities.find((a) => a.id === id)
const todayRows = (s) => db.sessions.filter((r) => r.date === s)
const fresh = () => ({ activityId: '', date: local(), note: '', values: ['', '', ''] })
const clone = (o) => JSON.parse(JSON.stringify(o))
function toast(s, long = false) {
  clearTimeout(timer)
  $('#toast').textContent = s
  $('#toast').hidden = false
  timer = setTimeout(() => ($('#toast').hidden = true), long ? 8000 : 2400)
}
function modal(title, body, actions) {
  dialog.innerHTML =
    '<h2 id="question">' + title + '</h2>' + body + actions + btn('close', 'Cerrar', 'plain wide')
  dialog.showModal()
}
function confirmAction(title, text, action, caption) {
  modal(title, '<p>' + text + '</p>', primary(action, caption))
}
function summaryBox(s) {
  modal(
    'Resumen del día',
    '<textarea readonly aria-label="Resumen" rows="11">' + esc(summary(db, s)) + '</textarea>',
    primary('copy', 'Copiar texto') + (navigator.share ? btn('share', 'Compartir', 'wide') : ''),
  )
}
function home() {
  const s = local(),
    rows = todayRows(s)
  return (
    '<header><div><h1>pausa<span>.</span> <em>tiempo</em></h1><p>' +
    label(s, { weekday: 'long', day: 'numeric', month: 'long' }) +
    '</p></div>' +
    sun +
    '</header>' +
    '<div class="pair actions">' +
    btn(
      'start',
      icon(20) + '<strong>' + (active() ? 'Ver sesión' : 'Iniciar sesión') + '</strong>',
      'wine',
    ) +
    btn('manual', icon(17) + '<strong>Añadir sesión</strong>', 'blue') +
    '</div>' +
    '<div class="row total"><div><h2>Hoy</h2><strong>' +
    duration(sum(rows)) +
    '</strong></div>' +
    btn('summary:' + s, icon(16) + ' Resumen', 'share', aria('Compartir resumen del día')) +
    '</div>' +
    (active() ? '<p class="hint">La sesión pendiente aún no se suma.</p>' : '') +
    '<div class="pair cards">' +
    totals(db, rows)
      .map(
        (a) =>
          '<div ' +
          theme(a.color) +
          '>' +
          icon(a.icon) +
          '<div>' +
          esc(a.name) +
          '<b>' +
          duration(a.total) +
          '</b></div></div>',
      )
      .join('') +
    '</div>' +
    (reminder(db) ? btn('export', 'Guardar la copia semanal', 'wide') : '')
  )
}
function picker() {
  const options = db.activities.filter(
    (a) =>
      !a.archivedAt || (page === 'edit' && db.sessions.find((r) => r.id === editId).activityId === a.id),
  )
  return (
    '<h3>Actividad</h3><div class="pair picker">' +
    options
      .map((a) =>
        btn(
          'choose:' + a.id,
          icon(a.icon) + esc(a.name),
          '',
          theme(a.color) + ' aria-pressed="' + (draft.activityId === a.id) + '"',
        ),
      )
      .join('') +
    '</div>' +
    (options.length ? '' : btn('settings', 'Activa una actividad en Ajustes', 'wide'))
  )
}
function form() {
  if (page === 'setup')
    return (
      heading('Iniciar sesión') +
      picker() +
      tabs(['Cronómetro', 'Cuenta atrás'], mode, 'mode') +
      (mode ? field('Duración en minutos', 'custom', custom) + presets() : '') +
      primary('begin', 'Iniciar')
    )
  const review = page === 'review',
    edit = page === 'edit'
  return (
    heading(
      review ? 'Revisar sesión' : edit ? 'Editar sesión' : 'Añadir sesión',
      edit ? 'history' : 'home',
    ) +
    (review
      ? '<p class="notice">Tiempo medido · ' +
        duration(draft.measuredSeconds) +
        '<br>Inicio · ' +
        label(active().startDate) +
        '</p>'
      : '') +
    picker() +
    '<label>Fecha<input id="date" type="date" max="' +
    local() +
    '" value="' +
    esc(draft.date) +
    '"></label><div class="row numbers">' +
    ['Horas', 'Minutos', 'Segundos']
      .slice(0, review || edit ? 3 : 2)
      .map((s, i) => field(s, 'v' + i, draft.values[i]))
      .join('') +
    '</div>' +
    (!edit && !review ? presets() : '') +
    '<label>Nota opcional<textarea id="note" rows="2" maxlength="500">' +
    esc(draft.note) +
    '</textarea></label>' +
    primary('save', edit ? 'Guardar cambios' : 'Guardar sesión') +
    (edit
      ? btn('remove', 'Eliminar sesión', 'plain wide')
      : review
        ? btn('discard', 'Descartar sesión', 'plain wide')
        : '')
  )
}
function clockView() {
  const t = active(),
    a = find(t.activityId)
  return (
    heading('Temporizador') +
    '<div class="watch" ' +
    theme(a.color) +
    '>' +
    icon(a.icon) +
    '<h2>' +
    esc(a.name) +
    '</h2><p>' +
    states[t.state] +
    '</p><div role="timer"></div>' +
    (t.targetSeconds
      ? '<progress aria-label="Tiempo transcurrido" max="' +
        t.targetSeconds +
        '"></progress><p id="status" role="status"></p>'
      : '') +
    '</div><div class="pair">' +
    btn('toggle', t.state === 'paused' ? 'Reanudar' : 'Pausar') +
    btn('finish', 'Finalizar', 'primary') +
    '</div>' +
    btn('discard', 'Descartar sesión', 'wide plain')
  )
}
function tick() {
  if (!db) return
  if (oldDay !== local()) {
    oldDay = local()
    if (page === 'home') render()
    if ($('#date')) $('#date').max = oldDay
  }
  const t = active(),
    el = $('[role=timer]')
  if (!t || !el) return
  const n = Math.floor(elapsed(t) / 1000),
    extra = t.targetSeconds && n >= t.targetSeconds
  const value =
    t.state === 'review'
      ? 'Revisar'
      : t.targetSeconds
        ? (extra ? '+' : '') + clock(Math.abs(t.targetSeconds - n))
        : clock(n)
  if (el.textContent !== value) el.textContent = value
  if ($('progress')) {
    $('progress').value = n
    const msg = extra ? 'Tiempo completado' : 'Objetivo · ' + duration(t.targetSeconds)
    if ($('#status').textContent !== msg) $('#status').textContent = msg
  }
}
function periodNav(title, end) {
  return (
    '<div class="row between">' +
    btn('prev', icon(18), 'plain', aria('Anterior')) +
    '<b>' +
    title +
    '</b>' +
    btn('next', icon(19), 'plain', aria('Siguiente') + ' ' + disabled(end >= local())) +
    '</div>'
  )
}
function history() {
  const rows = db.sessions
    .filter((r) => !filter || r.activityId === filter)
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date))
  const start = first(day),
    end = shift(shift(start, 1, true), -1)
  const days = new Set(rows.map((r) => r.date))
  const entries = list ? rows : rows.filter((r) => r.date === day)
  return (
    '<div class="row between"><h1>Historial</h1>' +
    btn('today', 'Hoy') +
    '</div>' +
    tabs(['Calendario', 'Listado'], list, 'list') +
    '<label>Actividad<select id="filter"><option value="">Todas</option>' +
    db.activities
      .filter((a) => !a.archivedAt || db.sessions.some((r) => r.activityId === a.id))
      .map(
        (a) =>
          '<option value="' +
          a.id +
          '" ' +
          (a.id === filter ? 'selected' : '') +
          '>' +
          esc(a.name) +
          (a.archivedAt ? ' · archivada' : '') +
          '</option>',
      )
      .join('') +
    '</select></label>' +
    (list
      ? ''
      : periodNav(label(day, { month: 'long', year: 'numeric' }), end) +
        '<div class="calendar">' +
        [...'LMXJVSD'].map((l) => '<span>' + l + '</span>').join('') +
        '<i></i>'.repeat((date(start).getDay() + 6) % 7) +
        Array.from({ length: date(end).getDate() }, (_, i) => {
          const s = shift(start, i)
          return btn(
            'day:' + s,
            i + 1,
            days.has(s) ? 'marked' : '',
            aria(label(s) + (days.has(s) ? ', con registros' : '')) +
              ' aria-pressed="' +
              (s === day) +
              '" ' +
              disabled(s > local()),
          )
        }).join('') +
        '</div><h3>' +
        label(day) +
        ' · ' +
        duration(sum(entries)) +
        '</h3>') +
    (entries
      .map((r) => {
        const a = find(r.activityId)
        return btn(
          'edit:' + r.id,
          badge(a) +
            '<span><b>' +
            esc(a.name) +
            '</b><small>' +
            (list ? label(r.date) + ' · ' : '') +
            { manual: 'Manual', stopwatch: 'Cronómetro', countdown: 'Cuenta atrás' }[r.source] +
            '</small><small>' +
            esc(r.note) +
            '</small></span><b>' +
            duration(r.durationSeconds) +
            '</b>',
          'entry',
        )
      })
      .join('') || '<p>Sin sesiones.</p>') +
    (!list ? btn('summary:' + day, 'Compartir resumen del día', 'wide') : '')
  )
}
function bars(data) {
  const max = Math.max(1, ...data.map((a) => a.total))
  return data
    .map(
      (a) =>
        '<div class="bar"><div class="row between"><span>' +
        esc(a.name) +
        '</span><b>' +
        duration(a.total) +
        '</b></div><div><i style="width:' +
        (100 * a.total) / max +
        '%;background:#' +
        (a.color == null ? '2047b1' : palette[a.color].split(' ')[0]) +
        '"></i></div></div>',
    )
    .join('')
}
function stats() {
  const from = [cursor, monday(cursor), first(cursor)][period],
    end = [from, shift(from, 6), shift(shift(from, 1, true), -1)][period]
  const range = (a, b) => db.sessions.filter((r) => r.date >= a && r.date <= b)
  const rows = range(from, end),
    data = []
  if (period)
    for (let s = from; s <= end; ) {
      const last = period === 1 ? s : [end, shift(monday(s), 6)].sort()[0]
      data.push({
        name:
          period === 1
            ? label(s, { weekday: 'long', day: 'numeric' })
            : 'Días ' + date(s).getDate() + '–' + date(last).getDate(),
        total: sum(range(s, last)),
      })
      s = shift(last, 1)
    }
  return (
    '<h1>Estadísticas</h1>' +
    tabs(modes, period, 'period') +
    periodNav(
      [
        label(from),
        label(from, { day: 'numeric', month: 'short' }) + ' – ' + label(end, { dateStyle: 'medium' }),
        label(from, { month: 'long', year: 'numeric' }),
      ][period],
      end,
    ) +
    '<div class="notice row between"><h2>' +
    duration(sum(rows)) +
    '</h2>' +
    rows.length +
    (rows.length === 1 ? ' sesión' : ' sesiones') +
    '</div>' +
    btn('today', ['Hoy', 'Esta semana', 'Este mes'][period], 'wide') +
    bars(data) +
    '<h3>Por actividad</h3>' +
    bars(totals(db, rows)) +
    (!period ? btn('summary:' + from, 'Compartir resumen del día', 'wide') : '')
  )
}
function settings() {
  const last = db.settings.lastBackupConfirmedAt
  return (
    '<h1>Ajustes</h1><p class="notice" id="offline">' +
    offlineText() +
    '</p><h2>Copias de seguridad</h2><p>Última copia confirmada · ' +
    (last ? nice(last) : 'Ninguna') +
    '</p>' +
    primary('export', 'Crear copia JSON') +
    '<label class="upload">Restaurar desde archivo<input type="file" id="file" accept=".json,application/json"></label>' +
    '<details><summary>Cómo guardar y restaurar</summary><p>Guarda el JSON en Archivos › En mi iPhone y conserva otra copia fuera del móvil. Incluye notas y reloj pendiente sin cifrar. Confirma la copia solo si la ves en Archivos.</p><p>Para recuperar tus datos, selecciona el archivo, revisa los recuentos y confirma la sustitución completa. Guarda antes una copia actual. Un reloj en marcha seguirá contando desde la marca original.</p></details>' +
    '<details><summary>Instalación y ayuda</summary><p>En Safari, abre Compartir (puede estar en Más), Añadir a pantalla de inicio, activa Abrir como app web si aparece y pulsa Añadir. Abre desde ese icono con internet, espera la confirmación en Ajustes y prueba en modo avión. Guarda una sesión de prueba, vuelve a abrir, crea una copia y elimina solo esa sesión en Historial.</p><p>Usa siempre el mismo icono. Safari puede tener datos distintos. Si iOS elimina la caché, vuelve a abrir con internet. Borrar la app o sus datos, o la falta de espacio, pueden destruir los registros locales.</p><p>Al bloquear el teléfono, la app calcula el tiempo al volver. Cambiar la hora puede alterar la medición. Al cruzar medianoche se usa el día inicial. Puedes corregir fecha y duración al finalizar. Las pausas no cuentan. La cuenta atrás continúa sin sonido al llegar a cero.</p></details>' +
    '<div class="row between"><h2>Actividades</h2>' +
    btn('new', 'Crear') +
    '</div><p>Toca una actividad para editarla o archivarla.</p>' +
    db.activities
      .map(
        (a, i) =>
          '<div class="row manage">' +
          btn(
            'activity:' + a.id,
            badge(a) +
              '<span>' +
              esc(a.name) +
              (a.archivedAt ? '<small>Archivada</small>' : '') +
              '</span>',
            'plain',
          ) +
          btn('up:' + i, '↑', '', aria('Subir ' + a.name) + ' ' + disabled(!i)) +
          btn(
            'down:' + i,
            '↓',
            '',
            aria('Bajar ' + a.name) + ' ' + disabled(i === db.activities.length - 1),
          ) +
          '</div>',
      )
      .join('')
  )
}
function activityForm() {
  const a = activity
  const group = (key, values) =>
    '<div class="options">' +
    values
      .map((name, i) =>
        btn(
          key + ':' + i,
          key === 'icon' ? icon(i) : a.color === i ? icon(21) : '',
          '',
          aria(name) +
            ' ' +
            (key === 'color' ? theme(i) : '') +
            ' aria-pressed="' +
            (a[key] === i) +
            '"',
        ),
      )
      .join('') +
    '</div>'
  const locked = [active()?.activityId, active()?.reviewDraft?.activityId].includes(a.id)
  return (
    heading(editId ? 'Editar actividad' : 'Crear actividad', 'settings') +
    '<label>Nombre<input id="name" maxlength="40" value="' +
    esc(a.name) +
    '"></label><h3>Icono</h3>' +
    group(
      'icon',
      'Pesa,Flor,Movimiento,Bicicleta,Libro,Idiomas,Birrete,Maletín,Música,Corazón,Lápiz,Montaña'.split(
        ',',
      ),
    ) +
    '<h3>Color</h3>' +
    group(
      'color',
      'Coral,Lila,Melocotón,Verde,Celeste,Amarillo,Turquesa,Granate,Azul,Rosa,Limón,Gris'.split(','),
    ) +
    primary('store', 'Guardar actividad') +
    (editId
      ? locked
        ? '<p>Guarda o descarta la sesión pendiente para poder archivar.</p>'
        : btn('archive', a.archivedAt ? 'Desarchivar' : 'Archivar', 'plain wide')
      : '')
  )
}
const offlineText = () =>
  ready
    ? 'Lista para usar sin conexión'
    : 'Sin conexión aún no verificada. Abre con internet para preparar la app.'
function render() {
  const focus = document.activeElement?.dataset?.do
  main.innerHTML = {
    home,
    history,
    stats,
    settings,
    watch: clockView,
    setup: form,
    manual: form,
    edit: form,
    review: form,
    activity: activityForm,
  }[page]()
  const t = active()
  foot.innerHTML =
    (t && page !== 'watch' && page !== 'review'
      ? btn(
          'resume',
          '<span>' +
            esc(find(t.reviewDraft?.activityId || t.activityId).name) +
            ' · ' +
            states[t.state] +
            '</span><b role="timer"></b>',
          'running',
        )
      : '') +
    '<nav>' +
    pages
      .map((p, i) => btn(p, icon(12 + i) + titles[i], 'plain', page === p ? 'aria-current="page"' : ''))
      .join('') +
    '</nav>'
  if (focus) document.querySelector('[data-do="' + focus + '"]')?.focus({ preventScroll: true })
  tick()
}
new ResizeObserver(() => document.body.style.setProperty('--bottom', foot.offsetHeight + 'px')).observe(
  foot,
)
function go(p) {
  $('#toast').hidden = true
  page = p
  main.className = p
  if (p === 'review') {
    draft = clone(active().reviewDraft)
    editId = active().id
  }
  render()
  main.tabIndex = -1
  main.focus({ preventScroll: true })
  window.scrollTo(0, 0)
}
let queue = Promise.resolve(),
  busy = false,
  dirty = false
function adopt(result) {
  revision = result.revision
  db = result.data
}
function write(fn) {
  const task = queue.then(() => transact(revision, fn)).then(adopt)
  queue = task.catch(() => {})
  return task
}
function failure(e) {
  const msg =
    e.name === 'Error'
      ? e.message
      : 'No se pudo completar la operación. Comprueba el espacio disponible y vuelve a intentarlo.'
  if (dialog.open) dialog.close()
  toast(msg, true)
}
function persistDraft() {
  if (page !== 'review') return
  const snapshot = clone(draft),
    id = editId
  dirty = true
  write((d) => {
    if (d.activeSession?.id !== id || d.activeSession.state !== 'review')
      throw Error('Revisión no disponible.')
    d.activeSession.reviewDraft = snapshot
  })
    .then(() => {
      if (JSON.stringify(snapshot) === JSON.stringify(draft)) dirty = false
    })
    .catch(failure)
}
document.addEventListener('input', (e) => {
  const { id, value } = e.target
  if (id === 'custom') custom = value
  else if (id === 'name') activity.name = value
  else if (id === 'note' || id === 'date') draft[id] = value
  else if (/^v[012]$/.test(id)) draft.values[+id[1]] = value
  else return
  persistDraft()
})
document.addEventListener('change', async (e) => {
  const el = e.target
  if (el.id === 'filter') {
    filter = el.value
    render()
  }
  if (el.id !== 'file' || !el.files.length) return
  const file = el.files[0]
  el.value = ''
  try {
    preview = parse(await file.text())
    const d = preview.db
    confirmAction(
      'Restaurar copia',
      nice(preview.exportedAt) +
        '<br>' +
        d.activities.length +
        ' actividades · ' +
        d.sessions.length +
        ' sesiones<br>Reloj de la copia · ' +
        (d.activeSession ? states[d.activeSession.state] : 'Ninguno') +
        '<br><br>Se sustituirán todos los datos locales.' +
        (active() ? '<b> También perderás la sesión pendiente actual.</b>' : '') +
        ' Guarda antes una copia actual.',
      'restore',
      'Sustituir mis datos',
    )
  } catch {
    toast('Copia dañada o incompatible. Tus datos siguen intactos.', true)
  }
})
let file
function exportFile() {
  if (url) URL.revokeObjectURL(url)
  file = new File([JSON.stringify(backup(db), null, 2)], 'Pausa-Tiempo-copia-' + local() + '.json', {
    type: 'application/json',
  })
  exportRev = revision
  url = URL.createObjectURL(file)
  modal(
    'Guardar copia',
    '<p>Guárdala en Archivos › En mi iPhone. El JSON contiene tus notas sin cifrar.</p><a class="wide primary" href="' +
      url +
      '" download="' +
      file.name +
      '">Descargar JSON</a>',
    (navigator.canShare?.({ files: [file] }) ? btn('send', 'Compartir archivo', 'wide') : '') +
      btn('confirmed', 'Ya la he guardado', 'wide', 'disabled'),
  )
}
dialog.addEventListener('click', (e) => {
  if (e.target.closest('a')) $('[data-do=confirmed]').disabled = false
})
async function action(key, arg) {
  const t = active(),
    now = Date.now()
  if (key === 'close') return dialog.close()
  if (key === 'share') {
    try {
      await navigator.share({ text: $('dialog textarea').value })
    } catch (e) {
      if (e.name !== 'AbortError') $('#question').textContent = 'Puedes copiar el texto'
    }
    return
  }
  if (key === 'copy') {
    const area = $('dialog textarea')
    try {
      await navigator.clipboard.writeText(area.value)
      dialog.close()
      toast('Resumen copiado')
    } catch {
      area.focus()
      area.select()
      $('#question').textContent = 'Selecciona el texto y pulsa Copiar'
    }
    return
  }
  if (key === 'send') {
    try {
      await navigator.share({ files: [file] })
      $('[data-do=confirmed]').disabled = false
    } catch (e) {
      if (e.name !== 'AbortError') $('#question').textContent = 'Usa Descargar JSON'
    }
    return
  }
  if (key === 'summary') return summaryBox(arg)
  if (key === 'export') return exportFile()
  if (key === 'restore') {
    const source = preview.db
    await write((d) => {
      for (const k of Object.keys(d)) delete d[k]
      Object.assign(d, source)
    })
    preview = null
    filter = ''
    day = cursor = local()
    dialog.close()
    go('home')
    toast('Copia restaurada')
    return
  }
  if (key === 'confirmed') {
    if (exportRev !== revision) throw Error('Los datos han cambiado. Genera otra copia.')
    await write((d) => {
      d.settings.lastBackupConfirmedAt = stamp()
    })
    dialog.close()
    render()
    toast('Copia confirmada')
    return
  }
  if (key === 'save') {
    const data = clone(draft),
      kind = page,
      id = editId
    if (!data.activityId) throw Error('Elige una actividad.')
    await write((d) => save(d, data, kind, id))
    dirty = false
    go(kind === 'edit' ? 'history' : 'home')
    toast('Sesión guardada')
    return
  }
  if (key === 'discard')
    return confirmAction('¿Descartar sesión?', 'Se perderá esta medición.', 'discardYes', 'Descartar')
  if (key === 'remove')
    return confirmAction('¿Eliminar sesión?', 'Se borrará del historial.', 'deleteYes', 'Eliminar')
  if (key === 'discardYes' || key === 'deleteYes') {
    await write((d) => {
      if (key === 'discardYes') d.activeSession = null
      else d.sessions = d.sessions.filter((r) => r.id !== editId)
    })
    dirty = false
    dialog.close()
    go(key === 'discardYes' ? 'home' : 'history')
    return
  }
  if (dirty && page === 'review' && key !== 'choose') {
    await queue
    if (dirty) throw Error('No se guardaron las correcciones. Vuelve a editar o guarda la sesión.')
  }
  if (pages.includes(key)) {
    if (key === 'settings' && 'serviceWorker' in navigator) checkOffline()
    if (key === 'history') {
      day = local()
      list = 0
      filter = ''
    }
    if (key === 'stats') cursor = local()
    return go(key)
  }
  switch (key) {
    case 'start':
    case 'resume':
      if (t) return go(t.state === 'review' ? 'review' : 'watch')
      draft = fresh()
      mode = 0
      custom = '25'
      return go('setup')
    case 'manual':
      draft = fresh()
      editId = crypto.randomUUID()
      return go('manual')
    case 'edit': {
      const r = db.sessions.find((r) => r.id === arg)
      draft = { ...r, values: parts(r.durationSeconds).map(String) }
      editId = arg
      return go('edit')
    }
    case 'choose':
      draft.activityId = arg
      persistDraft()
      break
    case 'quick':
      if (page === 'setup') custom = arg
      else draft.values = parts(+arg * 60).map(String)
      break
    case 'mode':
      mode = +arg
      break
    case 'begin':
      if (!draft.activityId) throw Error('Elige una actividad.')
      if (mode && (!/^\d+$/.test(custom) || +custom <= 0 || !Number.isSafeInteger(custom * 60)))
        throw Error('Introduce minutos enteros positivos.')
      await write((d) => start(d, draft.activityId, mode ? custom * 60 : null, now))
      return go('watch')
    case 'toggle':
    case 'finish':
      await write((d) =>
        change(
          d.activeSession,
          key === 'finish' ? 'review' : t.state === 'paused' ? 'running' : 'paused',
          now,
        ),
      )
      return go(key === 'finish' ? 'review' : 'watch')
    case 'period':
      period = +arg
      break
    case 'list':
      list = +arg
      break
    case 'day':
      day = arg
      break
    case 'today':
      if (page === 'history') {
        day = local()
        list = 0
      } else cursor = local()
      break
    case 'prev':
    case 'next': {
      const n = key === 'prev' ? -1 : 1
      if (page === 'history') day = shift(day, n, true)
      else cursor = shift(period === 1 ? monday(cursor) : cursor, period === 1 ? 7 * n : n, period === 2)
      break
    }
    case 'activity':
    case 'new':
      editId = arg
      activity = arg
        ? clone(find(arg))
        : { name: '', color: 0, icon: 0, id: crypto.randomUUID(), createdAt: stamp(), archivedAt: null }
      return go('activity')
    case 'icon':
    case 'color':
      activity[key] = +arg
      break
    case 'store':
    case 'archive':
      await write((d) => {
        const a = d.activities.find((a) => a.id === editId)
        if (key === 'archive') {
          a.archivedAt = a.archivedAt ? null : stamp()
          a.updatedAt = stamp()
          return
        }
        const name = activity.name.trim()
        if (!name || d.activities.some((a) => a.id !== editId && normalize(a.name) === normalize(name)))
          throw Error('Elige un nombre distinto y no vacío.')
        const updated = { ...activity, name, updatedAt: stamp() }
        if (a) Object.assign(a, updated)
        else d.activities.push(updated)
      })
      return go('settings')
    case 'up':
    case 'down':
      await write((d) => {
        const [a] = d.activities.splice(+arg, 1)
        a.updatedAt = stamp()
        d.activities.splice(+arg + (key === 'up' ? -1 : 1), 0, a)
      })
      break
  }
  render()
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-do]')
  if (!b || busy) return
  $('#toast').hidden = true
  busy = true
  try {
    await action(...b.dataset.do.split(':'))
  } catch (error) {
    if (error.name !== 'AbortError') failure(error)
  } finally {
    busy = false
  }
})
async function refresh() {
  if (!db || document.hidden) return
  tick()
  if (page === 'settings' && 'serviceWorker' in navigator) checkOffline()
  await queue
  if (busy || dirty || dialog.open || ![...pages, 'watch'].includes(page)) return
  const rev = revision
  try {
    const result = await transact()
    if (
      !busy &&
      !dirty &&
      !dialog.open &&
      revision === rev &&
      result.revision !== revision &&
      [...pages, 'watch'].includes(page)
    ) {
      adopt(result)
      if (page === 'watch' && active()?.state !== 'running' && active()?.state !== 'paused') go('home')
      else render()
    }
  } catch (e) {
    failure(e)
  }
}
function checkOffline() {
  const worker = navigator.serviceWorker.controller
  if (!worker) return
  const channel = new MessageChannel()
  channel.port1.onmessage = (e) => {
    ready = e.data
    if ($('#offline')) $('#offline').textContent = offlineText()
    channel.port1.close()
  }
  worker.postMessage('ready', [channel.port2])
}
async function boot() {
  try {
    await openDB()
    adopt(await transact())
    validate(db)
    go(active()?.state === 'review' ? 'review' : active() ? 'watch' : 'home')
    setInterval(tick, 250)
    for (const name of ['focus', 'pageshow']) window.addEventListener(name, refresh)
    document.addEventListener('visibilitychange', refresh)
  } catch (e) {
    main.textContent =
      'No se pueden abrir los datos locales. Comprueba el espacio disponible, cierra las demás ventanas y vuelve a abrir sin borrar los datos.'
    return
  }
  if ('serviceWorker' in navigator) {
    window.addEventListener('online', checkOffline)
    navigator.serviceWorker.addEventListener('controllerchange', checkOffline)
    navigator.serviceWorker
      .register('./sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then(checkOffline)
      .catch(() => {})
  }
}
boot()
