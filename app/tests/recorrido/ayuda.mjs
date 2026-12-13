// Herramientas para probar la app de punta a punta contra los emuladores.
import { chromium } from 'playwright-core'
export const BASE = process.env.BASE ?? 'http://127.0.0.1:5199'
const FS = 'http://127.0.0.1:8180/v1/projects/demo-taller/databases/(default)/documents'
export const fallas = []
let navegador
export async function abrir() {
  navegador = await chromium.launch({ channel: process.env.NAVEGADOR ?? 'chrome', headless: true, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
  return navegador
}
export async function telefono(nombre, { pc = false } = {}) {
  const c = await navegador.newContext({ viewport: pc ? { width: 1440, height: 860 } : { width: 390, height: 844 }, deviceScaleFactor: pc ? 1 : 2, isMobile: !pc, hasTouch: !pc, locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires', permissions: ['camera', 'microphone', 'clipboard-read', 'clipboard-write'], acceptDownloads: true })
  // Los links a WhatsApp no salen de la prueba: se anotan.
  const whatsapps = []
  await c.route(/wa\.me|whatsapp\.com/, (r) => { whatsapps.push(decodeURIComponent(r.request().url())); return r.fulfill({ body: 'whatsapp' }) })
  // Cámara de mentira: un dibujo que se mueve, para ver las fotos en las capturas.
  await c.addInitScript(() => {
    const abrir = async () => {
      const l = document.createElement('canvas'); l.width = 1440; l.height = 1920
      const g = l.getContext('2d'); let n = 0
      setInterval(() => {
        n++; g.fillStyle = '#c9d1e0'; g.fillRect(0, 0, 1440, 1920); g.fillStyle = '#8d97ad'; g.fillRect(0, 1400, 1440, 520)
        g.fillStyle = '#a9302a'; g.beginPath(); g.roundRect(150, 900, 1140, 520, 90); g.fill(); g.beginPath(); g.roundRect(340, 560, 760, 420, 120); g.fill()
        g.fillStyle = '#8fb3d6'; g.beginPath(); g.roundRect(400, 620, 640, 300, 60); g.fill(); g.fillStyle = '#fff3c4'; g.fillRect(200, 1040, 220, 130); g.fillRect(1020, 1040, 220, 130)
        g.fillStyle = '#111'; g.font = '60px sans-serif'; g.fillText('cuadro ' + n, 60, 120)
      }, 60)
      return l.captureStream(15)
    }
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: abrir })
    Object.defineProperty(navigator, 'share', { value: undefined })
  })
  const p = await c.newPage()
  p.on('pageerror', (e) => fallas.push(`${nombre}: ${e.message}`))
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|ERR_CONNECTION|Failed to load resource|Could not reach Cloud Firestore/.test(m.text())) fallas.push(`${nombre} consola: ${m.text().slice(0, 400)}`) })
  p.setDefaultTimeout(15000)
  return Object.assign(p, { whatsapps, contexto: c })
}
let n = 0
export async function foto(p, nombre, completa = false) { await p.waitForTimeout(350); await p.screenshot({ path: `capturas/${String(++n).padStart(2, '0')}-${nombre}.png`, fullPage: completa }) }
export const admin = async (metodo, ruta, campos) => {
  const r = await fetch(`${FS}/${ruta}`, { method: metodo, headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: campos && JSON.stringify({ fields: campos }) })
  return r.json()
}
export const limpiar = async () => {
  await fetch('http://127.0.0.1:8180/emulator/v1/projects/demo-taller/databases/(default)/documents', { method: 'DELETE' })
  await fetch('http://127.0.0.1:9199/emulator/v1/projects/demo-taller/accounts', { method: 'DELETE' })
}
export const tocar = (p, t, o) => p.getByRole('button', { name: t, ...o }).first().click()
export function igual(a, b, que) { if (a !== b) throw new Error(`${que}: esperaba «${b}» y vino «${a}»`) ; console.log('  ok', que) }
export const ok = (que) => console.log('  ok', que)
