const assert = require('node:assert/strict'),
  pw = require('playwright'),
  server = require('./server.cjs')
const base = 'http://127.0.0.1:4189/pausa-tiempo/'
async function run(type) {
  const browser = await pw[type].launch(type === 'chromium' ? { channel: 'chrome' } : {})
  try {
    const context = await browser.newContext({ ...pw.devices['iPhone 13'], reducedMotion: 'reduce' })
    const errors = [],
      external = []
    context.on('request', (r) => {
      if (/^http/.test(r.url) && !r.url.startsWith(base)) external.push(r.url)
    })
    context.on('page', (p) => p.on('pageerror', (e) => errors.push(String(e))))
    await context.addInitScript(() => {
      const original = Date.now
      Date.now = () => original() + Number(sessionStorage.delta || 0)
    })
    const p = await context.newPage()
    p.setDefaultTimeout(4500)
    const act = (k) => p.locator('[data-do="' + k + '"]'),
      click = (k) => act(k).click(),
      visible = (s) => p.waitForSelector(s),
      fill = (id, v) => p.fill('#' + id, v)
    const db = () =>
      p.evaluate(async () => {
        const { transact } = await import('./db.js')
        return (await transact()).data
      })
    const snap = async (name) => {
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name)
      if (process.env.SHOTS)
        await p.screenshot({
          path: process.env.SHOTS + '/' + type + '-' + name + '.png',
          fullPage: true,
        })
    }
    await p.goto(base)
    await visible('.cards')
    assert.equal(await p.locator('.cards>div').count(), 8)
    assert.equal((await db()).sessions.length, 0)
    await snap('home')
    await click('settings')
    await p.getByText('Lista para usar sin conexión').waitFor()
    await snap('settings')
    if (type === 'chromium') await context.setOffline(true)
    else {
      server.close()
      server.closeAllConnections()
    }
    await p.reload()
    await visible('.cards')
    console.log(type, 'offline')
    await click('manual')
    await click('choose:yoga')
    await click('quick:25')
    await fill('note', 'á & <b>prueba</b>')
    await snap('manual')
    await click('save')
    await visible('.cards')
    await click('history')
    await snap('history')
    await click('list:1')
    const id = (await db()).sessions[0].id
    await click('edit:' + id)
    await fill('date', '2025-01-11')
    await fill('v1', '15')
    await click('choose:work')
    await click('save')
    await visible('.calendar, .entry')
    assert.equal((await db()).sessions[0].durationSeconds, 900)
    await p.selectOption('#filter', 'yoga')
    assert.equal(await p.locator('.entry').count(), 0)
    await p.selectOption('#filter', 'work')
    await visible('.entry')
    await click('stats')
    await click('period:1')
    await snap('stats')
    await click('prev')
    await click('period:2')
    await click('today')
    await click('home')
    await click('start')
    await click('choose:reading')
    await click('mode:1')
    await click('quick:5')
    await snap('setup')
    await fill('custom', '1')
    await click('begin')
    await visible('.watch')
    await p.evaluate(() => (sessionStorage.delta = 365000))
    await p.reload()
    await p.getByText('Tiempo completado').waitFor()
    await snap('watch')
    await click('toggle')
    await p.getByText('Reanudar').waitFor()
    await snap('paused')
    const pause = (await db()).activeSession.accumulatedMs
    await p.evaluate(() => (sessionStorage.delta = 900000))
    await p.reload()
    await p.getByText('Reanudar').waitFor()
    assert.equal((await db()).activeSession.accumulatedMs, pause)
    await click('toggle')
    await p.getByText('Pausar').waitFor()
    await click('settings')
    await click('activity:reading')
    assert.equal(await act('archive').count(), 0)
    await click('home')
    await click('manual')
    await click('choose:cycling')
    await click('quick:10')
    await click('save')
    await visible('.cards')
    await click('resume')
    await click('finish')
    await visible('#note')
    await fill('note', 'Euskera · ñ')
    await fill('v1', '7')
    await p.waitForTimeout(200)
    await p.reload()
    await visible('#note')
    assert.equal(await p.inputValue('#note'), 'Euskera · ñ')
    await snap('review')
    const backup = await p.evaluate(async () => {
      const { transact } = await import('./db.js')
      const { backup } = await import('./core.js')
      return backup((await transact()).data)
    })
    await act('save').evaluate((b) => {
      b.click()
      b.click()
    })
    await visible('.cards')
    assert.equal((await db()).sessions.length, 3)
    await p.locator('.share').click()
    assert.ok(!(await p.inputValue('dialog textarea')).includes('Euskera · ñ'))
    await p.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (text) => {
            window.copied = text
          },
        },
      }),
    )
    await click('copy')
    assert.ok((await p.evaluate(() => window.copied)).includes('Total registrado'))
    await click('settings')
    await click('new')
    await fill('name', 'Música')
    await click('icon:8')
    await click('color:10')
    await click('store')
    await visible('.manage')
    await click('up:8')
    const music = (await db()).activities[7]
    assert.equal(music.name, 'Música')
    await click('activity:' + music.id)
    await fill('name', 'Piano')
    await click('store')
    await visible('.manage')
    assert.equal((await db()).activities[7].name, 'Piano')
    await click('activity:work')
    await click('archive')
    await visible('.manage')
    await click('home')
    await click('manual')
    assert.equal(await act('choose:work').count(), 0)
    await click('history')
    await click('list:1')
    await click('edit:' + id)
    await click('remove')
    await click('deleteYes')
    await visible('.entry')
    await click('settings')
    await click('activity:work')
    await click('archive')
    await visible('.manage')
    await p.evaluate(() => {
      const create = URL.createObjectURL
      URL.createObjectURL = (f) => {
        window.generated = f
        return create(f)
      }
    })
    await click('export')
    const exported = await p.evaluate(async () => JSON.parse(await window.generated.text()))
    assert.equal(exported.sessions.length, 2)
    assert.equal(exported.settings.lastBackupConfirmedAt, null)
    await p.locator('dialog a').evaluate((a) => {
      a.addEventListener('click', (e) => e.preventDefault())
      a.click()
    })
    await click('confirmed')
    await p.locator('dialog').waitFor({ state: 'hidden' })
    assert.ok((await db()).settings.lastBackupConfirmedAt)
    const upload = async (data) =>
      p.setInputFiles('#file', {
        name: 'test.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(data)),
      })
    await upload({ ...backup, schemaVersion: 9 })
    await p.getByText(/Copia dañada/).waitFor()
    await upload(backup)
    await click('close')
    assert.equal((await db()).sessions.length, 2)
    const before = await db()
    await upload(backup)
    await p.evaluate(() => {
      const original = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (...a) {
        IDBObjectStore.prototype.put = original
        this.transaction.abort()
      }
    })
    await click('restore')
    await p.getByText(/No se pudo completar/).waitFor()
    assert.deepEqual(await db(), before)
    for (let i = 0; i < 2; i++) {
      await upload(backup)
      await click('restore')
      await visible('.cards')
      assert.deepEqual((await db()).activeSession, backup.activeSession)
      assert.deepEqual((await db()).sessions, backup.sessions)
      await click('settings')
    }
    console.log(type, 'restore')
    await click('resume')
    await click('discard')
    await click('discardYes')
    await visible('.cards')
    await click('start')
    await click('choose:strength')
    await act('begin').evaluate((b) => {
      b.click()
      b.click()
    })
    await visible('.watch')
    assert.equal((await db()).activeSession.mode, 'stopwatch')
    await p.evaluate(() => {
      const original = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (...a) {
        IDBObjectStore.prototype.put = original
        this.transaction.abort()
      }
    })
    await click('finish')
    await visible('#toast')
    assert.equal((await db()).activeSession.state, 'running')
    await click('finish')
    await visible('#note')
    await p.setViewportSize({ width: 320, height: 568 })
    await snap('small')
    await p.setViewportSize({ width: 844, height: 390 })
    await snap('landscape')
    await p.setViewportSize({ width: 390, height: 844 })
    await p.addStyleTag({ content: 'html{font-size:21px!important}' })
    await snap('large')
    assert.deepEqual(errors, [])
    assert.deepEqual(external, [])
    console.log(type, 'OK')
  } finally {
    await browser.close()
  }
}
server.listen(4189, '127.0.0.1', async () => {
  for (const t of ['chromium', 'webkit'])
    await run(t).catch((e) => {
      console.error(t, e)
      process.exitCode = 1
    })
  server.close()
})
