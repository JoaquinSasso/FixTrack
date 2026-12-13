// Mensajes cortos al pie de la pantalla y registro de errores.
import { type DocumentReference, addDoc, collection, getDocFromServer, serverTimestamp } from 'firebase/firestore'
import { auth, db } from './firebase'
import { VERSION } from '../marca'

export interface Cartel { id: number; texto: string; tono: 'ok' | 'error'; accion?: { texto: string; hacer: () => void } }
let carteles: Cartel[] = []
let sec = 0
const oyentes = new Set<() => void>()
const emitir = () => oyentes.forEach((f) => f())

export const suscribirCarteles = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f) } }
export const leerCarteles = () => carteles
export function cerrarCartel(id: number) { carteles = carteles.filter((c) => c.id !== id); emitir() }
export function avisar(texto: string, tono: Cartel['tono'] = 'ok', accion?: Cartel['accion']) {
  const id = ++sec
  carteles = [...carteles.slice(-1), { id, texto, tono, accion }]
  emitir()
  setTimeout(() => cerrarCartel(id), tono === 'error' ? 8000 : accion ? 6000 : 3000)
}

let tidActual = ''
export const fijarTaller = (tid: string) => { tidActual = tid }
const yaEnviados = new Set<string>()

export function registrarError(e: unknown, donde: string) {
  const mensaje = e instanceof Error ? `${e.name}: ${e.message}` : String(e)
  console.error(`[${donde}]`, e)
  const clave = donde + mensaje
  if (!auth.currentUser || yaEnviados.has(clave) || yaEnviados.size > 20) return
  yaEnviados.add(clave)
  addDoc(collection(db, 'errores'), {
    uid: auth.currentUser.uid, tid: tidActual, mensaje: mensaje.slice(0, 1900), donde: donde.slice(0, 80),
    version: VERSION, equipo: navigator.userAgent.slice(0, 390), en: serverTimestamp(),
  }).catch(() => {})
}

/**
 * Ejecuta una escritura sin esperarla: Firestore ya la guardó en el teléfono y
 * la promesa recién termina cuando llega al servidor. Solo avisa si la rechazan.
 *
 * Si la señal se corta justo antes de la confirmación, el teléfono manda lo
 * mismo otra vez y el servidor rechaza la copia. `testigo` es un documento que
 * solo existe si la primera llegó: en ese caso no se perdió nada.
 */
export function guardar(p: Promise<unknown>, donde: string, siFalla = 'No se pudo guardar el último cambio.', testigo?: DocumentReference) {
  p.catch(async (e) => {
    const permiso = (e as { code?: string }).code === 'permission-denied'
    if (permiso && testigo && await getDocFromServer(testigo).then((d) => d.exists(), () => false)) return
    registrarError(e, donde)
    avisar(permiso ? `${siFalla} Puede que otra persona lo haya cambiado o que el plan esté vencido.` : siFalla, 'error')
  })
}

window.addEventListener('error', (e) => registrarError(e.error ?? e.message, 'ventana'))
window.addEventListener('unhandledrejection', (e) => registrarError(e.reason, 'promesa'))
