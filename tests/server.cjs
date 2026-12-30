const http = require('node:http'),
  fs = require('node:fs'),
  path = require('node:path')
const root = path.resolve(__dirname, '..')
const types = {
  js: 'text/javascript',
  css: 'text/css',
  html: 'text/html',
  png: 'image/png',
  woff: 'font/woff',
  webmanifest: 'application/manifest+json',
}
const server = http.createServer((req, res) => {
  const file = req.url.split('?')[0].replace(/^\/pausa-tiempo\//, '') || 'index.html'
  const mime = types[file.split('.').pop()]
  if (!mime || !/^([\w-]+\/)?[\w-]+\.\w+$/.test(file)) {
    res.writeHead(404)
    res.end()
    return
  }
  fs.readFile(path.join(root, file), (err, data) => {
    res.writeHead(err ? 404 : 200, { 'Content-Type': mime, 'Cache-Control': 'no-store' })
    res.end(
      file === 'sw.js' && server.nextVersion
        ? data.toString().replace(/prefix\s*\+\s*['"]1['"]/, "prefix+'2'")
        : data,
    )
  })
})
module.exports = server
if (require.main === module)
  server.listen(4173, '127.0.0.1', () => console.log('http://127.0.0.1:4173/pausa-tiempo/'))
