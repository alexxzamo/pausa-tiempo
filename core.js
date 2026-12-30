export const names = [
  'Fuerza',
  'Yoga',
  'Estiramientos',
  'Bici',
  'Lectura',
  'Euskera',
  'Aprendizaje',
  'Trabajo',
]
export const keys = [
  'strength',
  'yoga',
  'stretching',
  'cycling',
  'reading',
  'basque',
  'learning',
  'work',
]
export const palette = [
  'f5c5b9 762d24',
  'e3d4f4 543670',
  'f9dfb9 734216',
  'd4e8bf 34512a',
  'd3e2ff 234888',
  'ffeb9c 654c08',
  'c3e6e1 185952',
  '801433 ffffff',
  '2047b1 ffffff',
  'ffe1ec 801433',
  'ffe263 172f78',
  'e6e9fa 353956',
]
export const pad = (n) => String(n).padStart(2, '0')
export const local = (d = new Date()) =>
  String(d.getFullYear()).padStart(4, '0') + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
export const date = (s) => new Date(s + 'T12:00:00')
export function shift(s, n, month = false) {
  const d = date(s)
  if (month) d.setMonth(d.getMonth() + n, 1)
  else d.setDate(d.getDate() + n)
  return local(d)
}
export const monday = (s) => shift(s, -((date(s).getDay() + 6) % 7))
export const first = (s) => s.slice(0, 8) + '01'
export const label = (s, options = { dateStyle: 'long' }) => date(s).toLocaleDateString('es-ES', options)
export const sum = (rows) => rows.reduce((n, r) => n + r.durationSeconds, 0)
export const parts = (n) => [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
export const clock = (n) => parts(n).map(pad).join(':')
export const duration = (n) =>
  parts(n)
    .map((v, i) => (v ? v + [' h', ' min', ' s'][i] : ''))
    .filter(Boolean)
    .join(' ') || '0 min'
export const totals = (db, rows) =>
  db.activities
    .map((a) => ({ ...a, total: sum(rows.filter((r) => r.activityId === a.id)) }))
    .filter((a) => !a.archivedAt || a.total)
export const summary = (db, s, rows = db.sessions.filter((r) => r.date === s)) =>
  [
    'Pausa Tiempo — ' + label(s),
    ...totals(db, rows).map((a) => a.name + ': ' + duration(a.total)),
    'Total registrado: ' + duration(sum(rows)),
  ].join('\n')
export const stamp = () => new Date().toISOString()
export const normalize = (s) => s.trim().replace(/\s+/gu, ' ').normalize('NFC').toLowerCase()
export function initial(now = stamp()) {
  return {
    schemaVersion: 1,
    activities: names.map((name, i) => ({
      name,
      id: keys[i],
      color: i,
      icon: i,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    })),
    sessions: [],
    activeSession: null,
    settings: { firstUse: now, lastBackupConfirmedAt: null },
  }
}
export const reminder = (d, now = Date.now()) =>
  Boolean(
    (d.sessions.length ||
      d.activeSession ||
      d.activities.some((a) => a.updatedAt !== d.settings.firstUse)) &&
      now - Date.parse(d.settings.lastBackupConfirmedAt || d.settings.firstUse) >= 604800000,
  )
export const elapsed = (t, now = Date.now()) =>
  t.accumulatedMs + (t.state === 'running' ? Math.max(0, now - t.runningSinceMs) : 0)
export function start(db, activityId, targetSeconds = null, now = Date.now()) {
  if (db.activeSession) throw Error('Ya hay una sesión pendiente.')
  db.activeSession = {
    id: crypto.randomUUID(),
    activityId,
    targetSeconds,
    mode: targetSeconds ? 'countdown' : 'stopwatch',
    state: 'running',
    startDate: local(new Date(now)),
    startedAt: new Date(now).toISOString(),
    runningSinceMs: now,
    accumulatedMs: 0,
    reviewDraft: null,
  }
}
export function change(t, state, now = Date.now()) {
  t.accumulatedMs = elapsed(t, now)
  t.runningSinceMs = state === 'running' ? now : null
  t.state = state
  if (state === 'review') {
    const seconds = Math.max(1, Math.floor(t.accumulatedMs / 1000))
    t.reviewDraft = {
      activityId: t.activityId,
      date: t.startDate,
      values: parts(seconds).map(String),
      note: '',
      finishedAt: new Date(now).toISOString(),
      measuredSeconds: seconds,
    }
  }
}
export function seconds(values) {
  if (!values.every((v) => /^\d*$/.test(v)) || +values[1] > 59 || +values[2] > 59) return 0
  const n = +values[0] * 3600 + +values[1] * 60 + +values[2]
  return Number.isSafeInteger(n) ? n : 0
}
export function save(db, draft, kind, id) {
  const { activityId, date, note, values } = draft
  const durationSeconds = seconds(values)
  if (!validDay(date) || date > local()) throw Error('Elige hoy o una fecha anterior.')
  if (!durationSeconds) throw Error('Indica una duración positiva. Minutos y segundos van de 0 a 59.')
  const now = stamp()
  let row =
    kind === 'edit' ? db.sessions.find((r) => r.id === id) : { id, source: 'manual', createdAt: now }
  if (kind === 'review') {
    const t = db.activeSession
    if (t?.id !== id || t.state !== 'review') throw Error('Revisión no disponible.')
    Object.assign(row, {
      source: t.mode,
      startedAt: t.startedAt,
      targetSeconds: t.targetSeconds,
      finishedAt: draft.finishedAt,
      measuredSeconds: draft.measuredSeconds,
    })
    db.activeSession = null
  }
  Object.assign(row, { activityId, date, note, durationSeconds, updatedAt: now })
  if (kind !== 'edit') db.sessions.push(row)
}
const str = (x) => typeof x === 'string'
const good = (n) => Number.isSafeInteger(n) && n > 0
const instant = (s) => str(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString() === s
export const validDay = (s) =>
  str(s) && /^\d{4}-\d\d-\d\d$/.test(s) && s > '0000-12-31' && local(date(s)) === s
export function validate(db) {
  function check(ok) {
    if (!ok) throw Error('Datos incompatibles o incompletos. Revisa la copia o los campos.')
  }
  const ids = new Set(),
    labels = new Set(),
    active = new Set()
  function unique(id) {
    check(str(id) && /^[\w-]{1,100}$/.test(id) && !ids.has(id))
    ids.add(id)
  }
  const timestamps = (r) => instant(r.createdAt) && instant(r.updatedAt)
  const mode = (m, n) => (m === 'countdown' ? good(n) : m === 'stopwatch' && n === null)
  const { activities, sessions, activeSession: t, settings: p } = db
  check(
    db.schemaVersion === 1 &&
      instant(p.firstUse) &&
      (p.lastBackupConfirmedAt === null || instant(p.lastBackupConfirmedAt)),
  )
  check(Array.isArray(activities) && Array.isArray(sessions))
  for (const a of activities) {
    unique(a.id)
    check(
      timestamps(a) &&
        str(a.name) &&
        a.name.trim() &&
        a.name.length <= 40 &&
        !labels.has(normalize(a.name)),
    )
    labels.add(normalize(a.name))
    check(
      Number.isInteger(a.icon) &&
        a.icon >= 0 &&
        a.icon < 12 &&
        Number.isInteger(a.color) &&
        !!palette[a.color],
    )
    if (a.archivedAt === null) active.add(a.id)
    else check(instant(a.archivedAt))
  }
  check(keys.every((k) => ids.has(k)))
  const all = new Set(ids)
  for (const r of sessions) {
    unique(r.id)
    check(
      all.has(r.activityId) &&
        timestamps(r) &&
        validDay(r.date) &&
        good(r.durationSeconds) &&
        str(r.note) &&
        r.note.length <= 500,
    )
    if (r.source !== 'manual')
      check(
        mode(r.source, r.targetSeconds) &&
          instant(r.startedAt) &&
          instant(r.finishedAt) &&
          good(r.measuredSeconds),
      )
  }
  check(Number.isSafeInteger(sum(sessions)))
  if (t !== null) {
    unique(t.id)
    check(
      active.has(t.activityId) &&
        mode(t.mode, t.targetSeconds) &&
        validDay(t.startDate) &&
        instant(t.startedAt),
    )
    check(
      ['running', 'paused', 'review'].includes(t.state) &&
        Number.isSafeInteger(t.accumulatedMs) &&
        t.accumulatedMs >= 0,
    )
    check(
      t.state === 'running'
        ? Number.isSafeInteger(t.runningSinceMs) && Math.abs(t.runningSinceMs) <= 8640000000000000
        : t.runningSinceMs === null,
    )
    const d = t.reviewDraft
    if (t.state === 'review')
      check(
        active.has(d.activityId) &&
          (validDay(d.date) || d.date === '') &&
          str(d.note) &&
          d.note.length <= 500 &&
          instant(d.finishedAt) &&
          good(d.measuredSeconds) &&
          Array.isArray(d.values) &&
          d.values.length === 3 &&
          d.values.every((v) => str(v) && v.length <= 16),
      )
    else check(d === null)
  }
  return db
}
export const backup = (db) => ({
  format: 'pausa-tiempo-backup',
  durationUnit: 'seconds',
  exportedAt: stamp(),
  ...db,
})
export function parse(text) {
  const { format, durationUnit, exportedAt, ...db } = JSON.parse(text)
  if (format !== 'pausa-tiempo-backup' || durationUnit !== 'seconds' || !instant(exportedAt))
    throw Error('Archivo incompatible.')
  const { schemaVersion, settings, activities, sessions, activeSession } = db
  return { exportedAt, db: validate({ schemaVersion, settings, activities, sessions, activeSession }) }
}
