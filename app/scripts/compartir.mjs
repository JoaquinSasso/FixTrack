// Genera las imágenes que muestra WhatsApp al mandar un link. Lo importante va al centro: a veces las recorta en cuadrado.
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const marca = JSON.parse(readFileSync('src/marca.json', 'utf8'))
const letra = readFileSync('node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2').toString('base64')
const logo = (hoja, alto) => `<svg width="${alto}" height="${alto}" viewBox="0 0 40 40"><rect x="4" y="3" width="32" height="34" rx="5" fill="${hoja}"/><path d="M11 3v34" stroke="#141d33" stroke-opacity=".25" stroke-width="1.5" stroke-dasharray="2 3"/><path d="M16 21.5l5 5.5 9.5-13" fill="none" stroke="#1a44c8" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
const base = `@font-face{font-family:A;src:url(data:font/woff2;base64,${letra});font-weight:200 800}
  *{box-sizing:border-box;margin:0} body{width:1200px;height:630px;font-family:A;color:#141d33;display:grid;place-items:center;letter-spacing:-.03em}`

const paginas = {
  // Le llega al cliente del taller: la marca va chica, porque el que escribe es el taller.
  'compartir-cliente': `<style>${base} body{background:#edf0f6}
    .hoja{width:560px;height:500px;background:#fff;border-radius:26px;overflow:hidden;display:flex;flex-direction:column}
    .talon{background:#ffd93b;border-bottom:5px dashed rgb(20 29 51/.35);padding:40px 46px 34px;font-size:62px;line-height:1;font-weight:800}
    .resto{flex:1;padding:40px 46px;display:flex;flex-direction:column;justify-content:space-between}
    .pasos{display:flex;gap:12px} .pasos i{flex:1;height:18px;border-radius:9px;background:#d2d8e6} .pasos .si{background:#1a44c8}
    p{font-size:37px;line-height:1.22;font-weight:600;letter-spacing:-.015em}</style>
    <div class="hoja"><div class="talon">Seguí tu<br>reparación</div><div class="resto"><div class="pasos"><i class="si"></i><i class="si"></i><i class="si"></i><i></i><i></i></div><p>Fotos del ingreso, estado y presupuesto</p></div></div>`,
  compartir: `<style>${base} body{background:#ffd93b;align-content:center;gap:44px;text-align:center}
    h1{font-size:88px;line-height:.98;font-weight:800;width:620px} div{display:flex;align-items:center;gap:18px;font-size:44px;font-weight:780;letter-spacing:-.02em}</style>
    <h1>Lo que entra al taller queda anotado.</h1><div>${logo('#fff', 70)}${marca.nombre}</div>`,
}
const b = await chromium.launch({ channel: process.env.NAVEGADOR ?? 'chrome', headless: true })
const p = await b.newPage({ viewport: { width: 1200, height: 630 } })
for (const [nombre, html] of Object.entries(paginas)) {
  await p.setContent(`<!doctype html><meta charset="utf-8">${html}`); await p.evaluate(() => document.fonts.ready)
  await sharp(await p.screenshot()).png({ palette: true, compressionLevel: 9 }).toFile(`public/${nombre}.png`)
}
await b.close()
