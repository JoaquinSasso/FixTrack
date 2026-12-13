// Herramientas para probar la app de punta a punta contra los emuladores.
import { chromium } from 'playwright-core'
export const BASE = process.env.BASE ?? 'http://127.0.0.1:5299'
// Puertos de `npm run pruebas`. Para la versión compilada: PUERTO_DATOS=8180 PUERTO_CUENTAS=9199 (borra lo cargado ahí).
const DATOS = `http://127.0.0.1:${process.env.PUERTO_DATOS ?? 8280}`, CUENTAS = `http://127.0.0.1:${process.env.PUERTO_CUENTAS ?? 9299}`
const FS = `${DATOS}/v1/projects/demo-taller/databases/(default)/documents`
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
  await fetch(`${DATOS}/emulator/v1/projects/demo-taller/databases/(default)/documents`, { method: 'DELETE' })
  await fetch(`${CUENTAS}/emulator/v1/projects/demo-taller/accounts`, { method: 'DELETE' })
}
export const tocar = (p, t, o) => p.getByRole('button', { name: t, ...o }).first().click()
export function igual(a, b, que) { if (a !== b) throw new Error(`${que}: esperaba «${b}» y vino «${a}»`) ; console.log('  ok', que) }
export const ok = (que) => console.log('  ok', que)

// ---------- Pasos que se repiten ----------
export async function crearTaller(p, { correo, nombre, persona, rubro }) {
  await p.goto(`${BASE}/app/?nueva`)
  await p.getByLabel('Correo').fill(correo); await p.getByLabel('Contraseña').fill('prueba-1234'); await tocar(p, 'Crear cuenta', { exact: true })
  if (rubro) await tocar(p, rubro)
  await p.getByLabel('Nombre del taller').fill(nombre); await p.getByLabel('Tu nombre').fill(persona); await p.getByLabel('Teléfono del taller').fill('264 528-8667')
  await tocar(p, 'Empezar a usarlo'); await p.getByText('Todavía no hay trabajos').waitFor()
}
export async function cargarOrden(p, { tel, nombre, patente, marca = 'Fiat', modelo = 'Cronos', fotos = 0 }) {
  await tocar(p, 'Nueva orden')
  await p.getByLabel('Teléfono del cliente').fill(tel); await p.getByLabel('Nombre').fill(nombre)
  if (patente) await p.getByLabel('Patente').fill(patente)
  await p.getByLabel('Marca').fill(marca); await p.getByLabel('Modelo').fill(modelo)
  if (fotos) {
    await tocar(p, 'Sacar fotos'); await p.waitForTimeout(700)
    for (let i = 0; i < fotos; i++) { await p.getByRole('button', { name: /^Sacar foto:/ }).click(); await p.waitForTimeout(250) }
    await tocar(p, /^Listo/); await p.locator('.grilla-fotos img').nth(fotos - 1).waitFor()
  }
  await tocar(p, 'Guardar orden'); await p.getByRole('heading', { name: 'Cómo entró' }).waitFor()
}
export async function invitar(p, rol) {
  await p.goto(`${BASE}/app/mas/equipo`); await tocar(p, 'Sumar a alguien')
  if (rol) await tocar(p, rol, { exact: true })
  await tocar(p, 'Mostrar el código')
  const href = await p.getByRole('link', { name: 'Mandarlo por WhatsApp' }).getAttribute('href')
  await tocar(p, 'Cerrar', { exact: true })
  return decodeURIComponent(href).match(/https?:\/\/\S+\/entrar\/\S+/)[0]
}
export async function entrarInvitado(p, link, nombre) {
  await p.goto(link); await p.getByLabel('¿Cómo te llamás?').fill(nombre); await tocar(p, 'Entrar', { exact: true })
}
/** Todos los documentos de una colección, con sus campos ya convertidos. */
export async function leer(ruta) {
  const v = (x) => ('nullValue' in x ? null : 'integerValue' in x ? Number(x.integerValue) : 'mapValue' in x ? campos(x.mapValue.fields ?? {}) : 'arrayValue' in x ? (x.arrayValue.values ?? []).map(v) : Object.values(x)[0])
  const campos = (f) => Object.fromEntries(Object.entries(f).map(([k, x]) => [k, v(x)]))
  const r = await admin('GET', `${ruta}?pageSize=300`)
  return (r.documents ?? []).map((d) => ({ id: d.name.split('/').at(-1), ...campos(d.fields ?? {}) }))
}
export async function hasta(f, que, ms = 15000) {
  const fin = Date.now() + ms; let r
  do { r = await f(); if (r) return r; await new Promise((s) => setTimeout(s, 200)) } while (Date.now() < fin)
  throw new Error(`No llegó: ${que}`)
}
/** Corre los pasos; si algo falla, deja una captura de cada pantalla abierta. */
export async function correr(nombre, pasos) {
  await limpiar(); const b = await abrir()
  try { await pasos() } catch (e) {
    console.error('FALLÓ:', e.message.split('\n').slice(0, 6).join('\n')); process.exitCode = 1
    for (const [i, c] of b.contexts().entries()) for (const [j, x] of c.pages().entries()) await x.screenshot({ path: `capturas/falla-${nombre}-${i}-${j}.png` }).catch(() => {})
  }
  if (fallas.length) process.exitCode = 1
  console.log(fallas.length ? `ERRORES:\n${[...new Set(fallas)].join('\n')}` : 'sin errores en la consola')
  await b.close()
}
/** Espera a que en el teléfono no quede nada del taller: ni a cuál entrar, ni los documentos guardados. */
export async function limpio(p) {
  await hasta(() => p.evaluate(async () => {
    if (Object.keys(localStorage).some((k) => k.startsWith('taller-actual') || k.startsWith('visto:'))) return false
    const espera = (r) => new Promise((si, no) => { r.onsuccess = () => si(r.result); r.onerror = () => no(r.error) })
    for (const { name } of await indexedDB.databases()) {
      if (!name.startsWith('firestore')) continue
      const base = await espera(indexedDB.open(name))
      try {
        for (const s of base.objectStoreNames) if (/^(remoteDocuments|mutations|documentOverlays)/.test(s) && await espera(base.transaction(s).objectStore(s).count())) return false
      } finally { base.close() }
    }
    return true
  }).catch(() => false), 'que se borre todo del teléfono')
}
/** Sigue sin el control de ingreso, aceptando la advertencia. */
export async function saltear(p) { await tocar(p, 'Saltear el control'); await tocar(p, 'Seguir sin el control'); await p.getByText('Historial').waitFor() }
