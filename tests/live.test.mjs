// Comprueba la web publicada: negociación de Markdown, 404, páginas y archivos para agentes.
// Solo se ejecuta con LIVE_URL, p. ej.: LIVE_URL=https://rpg-sim-craft.vercel.app npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'

const base = process.env.LIVE_URL?.replace(/\/$/, '')
const opts = { skip: !base && 'sin LIVE_URL' }
const get = (path, accept) => fetch(base + path, { headers: accept ? { Accept: accept } : {} })

test('home con Accept: text/markdown → Markdown con Vary: Accept', opts, async () => {
  const r = await get('/', 'text/markdown')
  assert.equal(r.status, 200)
  assert.match(r.headers.get('content-type'), /^text\/markdown/)
  assert.match(r.headers.get('vary'), /\bAccept\b/i)
  assert.match(await r.text(), /^# RPG SimCraft\n/)
})

test('home con Accept: text/html → HTML con Vary: Accept y JSON-LD', opts, async () => {
  const r = await get('/', 'text/html')
  assert.equal(r.status, 200)
  assert.match(r.headers.get('content-type'), /^text\/html/)
  assert.match(r.headers.get('vary'), /\bAccept\b/i)
  const html = await r.text()
  assert.match(html, /<script type="application\/ld\+json">/)
  assert.match(html, /Qué es RPG SimCraft/)
})

test('ruta inexistente → 404, en Markdown si se pide', opts, async () => {
  const md = await get('/no-existe-xyz', 'text/markdown')
  assert.equal(md.status, 404)
  assert.match(md.headers.get('content-type'), /^text\/markdown/)
  assert.match(await md.text(), /llms\.txt/)
  const html = await get('/no-existe-xyz', 'text/html')
  assert.equal(html.status, 404)
  assert.match(await html.text(), /Página no encontrada/)
})

test('pantallas provisionales prerenderizadas (200 con su h1)', opts, async () => {
  for (const [path, title] of [['/juegos', 'Seleccionar juego'], ['/editor', 'Editor de simuladores'], ['/peticion', 'Petición de adición']]) {
    const r = await get(path, 'text/html')
    assert.equal(r.status, 200, path)
    assert.match(await r.text(), new RegExp(`<h1[^>]*>${title}</h1>`), path)
  }
})

test('Acerca de, Contacto y Privacidad publicadas (200 con su h1)', opts, async () => {
  for (const [path, title] of [['/about', 'Acerca de RPG SimCraft'], ['/contact', 'Contacto'], ['/privacy', 'Política de privacidad']]) {
    const r = await get(path, 'text/html')
    assert.equal(r.status, 200, path)
    assert.match(await r.text(), new RegExp(`<h1[^>]*>${title}</h1>`), path)
  }
})

test('llms.txt, robots.txt y sitemap.xml', opts, async () => {
  for (const [path, type, body] of [
    ['/llms.txt', /^text\/plain/, /^# RPG SimCraft/],
    ['/robots.txt', /^text\/plain/, /Sitemap: /],
    ['/sitemap.xml', /xml/, /<urlset/],
    ['/index.md', /^text\/markdown/, /^# RPG SimCraft/],
    ['/og-image.jpg', /^image\/jpeg/, /^\ufffd\ufffd\ufffd/],
  ]) {
    const r = await get(path)
    assert.equal(r.status, 200, path)
    assert.match(r.headers.get('content-type'), type, path)
    assert.match(await r.text(), body, path)
  }
})
