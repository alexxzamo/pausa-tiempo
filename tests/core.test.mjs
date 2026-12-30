import test from 'node:test'
import assert from 'node:assert/strict'
import * as c from '../core.js'
const at = Date.parse('2026-07-26T19:00:00Z')
const sample = () => {
  const d = c.initial(new Date(at).toISOString())
  ;[35, 20, 10, 0, 45, 15, 15, 180].forEach((m, i) => {
    if (m)
      c.save(
        d,
        {
          activityId: c.keys[i],
          date: '2025-01-11',
          values: c.parts(m * 60).map(String),
          note: 'Árbol · kaixo 🌳',
        },
        'manual',
        'ses' + i,
      )
  })
  return d
}
test('Ocho actividades, 320 minutos y resumen privado', () => {
  const d = sample()
  assert.equal(c.duration(c.sum(d.sessions)), '5 h 20 min')
  assert.equal(c.totals(d, d.sessions).length, 8)
  const text = c.summary(d, '2025-01-11')
  assert.match(text, /Bici: 0 min/)
  assert.doesNotMatch(text, /kaixo/)
  assert.equal(c.duration(c.sum([{ durationSeconds: 29 }, { durationSeconds: 31 }])), '1 min')
  assert.equal(c.duration(1), '1 s')
})
test('Lunes, domingo, fin de año, febrero y bisiesto', () => {
  assert.equal(c.monday('2027-01-03'), '2026-12-28')
  assert.equal(c.monday('2027-01-04'), '2027-01-04')
  assert.equal(c.shift('2028-03-01', -1), '2028-02-29')
  assert.equal(c.shift('2027-03-01', -1), '2027-02-28')
  assert.equal(c.validDay('2027-02-29'), false)
  assert.equal(c.shift('2027-12-31', 1, true), '2028-01-01')
})
test('Reloj, pausas, salto atrás, medianoche y guardado único', () => {
  const d = c.initial()
  c.start(d, 'work', 60, at)
  const t = d.activeSession
  assert.throws(() => c.start(d, 'work'))
  assert.equal(c.elapsed(t, at - 100), 0)
  assert.equal(c.clock(c.elapsed(t, at + 59000) / 1000), '00:00:59')
  c.change(t, 'paused', at + 60000)
  assert.equal(c.clock(c.elapsed(t, at + 400000) / 1000), '00:01:00')
  c.change(t, 'running', at + 500000)
  c.change(t, 'review', at + 500000 + 360000000)
  assert.equal(c.clock(t.reviewDraft.measuredSeconds), '100:01:00')
  assert.equal(t.reviewDraft.date, c.local(new Date(at)))
  assert.equal(c.elapsed(t, at + 800000000), 360060000)
  const draft = t.reviewDraft
  draft.values = ['1', '3', '2']
  draft.date = '2025-03-02'
  c.save(d, draft, 'review', t.id)
  assert.throws(() => c.save(d, draft, 'review', t.id))
  assert.equal(d.sessions.length, 1)
  assert.equal(d.sessions[0].durationSeconds, 3782)
  assert.equal(d.sessions[0].id, t.id)
})
test('Copias en los tres estados y rechazo de corrupción', () => {
  const d = sample()
  d.activities[1].archivedAt = c.stamp()
  c.start(d, 'strength', null, at)
  for (const state of ['running', 'paused', 'review']) {
    c.change(d.activeSession, state, at + 40000)
    assert.deepEqual(c.parse(JSON.stringify(c.backup(d))).db, d)
  }
  for (const breakIt of [
    (b) => b.schemaVersion++,
    (b) => b.activities.pop(),
    (b) => b.sessions.push(b.sessions[0]),
    (b) => (b.sessions[0].date = '2026-02-29'),
    (b) => (b.sessions[0].durationSeconds = -1),
    (b) => (b.sessions[0].activityId = 'missing'),
    (b) => (b.activities[0].archivedAt = c.stamp()),
    (b) => (b.activeSession.reviewDraft.values = null),
  ]) {
    const b = structuredClone(c.backup(d))
    breakIt(b)
    assert.throws(() => c.parse(JSON.stringify(b)))
  }
  assert.throws(() => c.parse('{'))
})
test('Recordatorio y validación de duración y fecha', () => {
  const d = sample(),
    week = 7 * 86400000
  assert.ok(!c.reminder(d, at + week - 1))
  assert.ok(c.reminder(d, at + week))
  d.settings.lastBackupConfirmedAt = new Date(at + week).toISOString()
  assert.ok(!c.reminder(d, at + week + 1))
  for (const v of ['-1', '60', '1.2', 'abc', '0']) assert.equal(c.seconds(['', v, '']), 0)
  assert.throws(() => c.save(d, { date: '9999-12-31', values: ['1', '', ''] }, 'manual', 'id'))
})
