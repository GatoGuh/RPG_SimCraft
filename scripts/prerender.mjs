// Mete el HTML de la home (src/entry-server.jsx) en dist/index.html. Se ejecuta en `npm run build`
// después de las dos compilaciones (cliente y servidor); al cargar, React lo hidrata (main.jsx).
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'

const path = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url))
const { render } = await import(pathToFileURL(path('dist-ssr/entry-server.js')).href)

const file = path('dist/index.html')
const html = readFileSync(file, 'utf8')
const marker = '<div id="root"></div>'
if (!html.includes(marker)) throw new Error('No se encuentra el <div id="root"> en dist/index.html')
writeFileSync(file, html.replace(marker, `<div id="root">${render('/')}</div>`))
rmSync(path('dist-ssr'), { recursive: true, force: true })
console.log('Home prerenderizada en dist/index.html')
