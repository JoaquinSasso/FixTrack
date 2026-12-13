import { EmailAuthProvider, GoogleAuthProvider, linkWithCredential, linkWithPopup, signInAnonymously } from 'firebase/auth'
import { Timestamp, collection, deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { auth, db } from './firebase'
import { guardar } from './avisador'
import { secreto } from '../dominio/texto'
import { RUBROS } from '../dominio/rubros'
import { DIAS_PRUEBA, PLANES } from '../marca'
import type { Miembro, Rol, Rubro, Taller } from '../dominio/tipos'

export const enDias = (n: number) => Timestamp.fromMillis(Date.now() + n * 864e5)
export const recordarTaller = (tid: string, nombre: string) =>
  setDoc(doc(db, 'usuarios', auth.currentUser!.uid), { tid, nombre, actualizado: serverTimestamp() })

export async function crearTaller(d: { nombre: string; rubro: Rubro; telefono: string; direccion: string; persona: string }) {
  const uid = auth.currentUser!.uid
  // Si la vez anterior se cortó justo después de crearlo, el taller ya está.
  const ya = await getDoc(doc(db, 'talleres', uid, 'miembros', uid))
  if (ya.exists()) { await recordarTaller(uid, ya.data().nombre); return }
  const lote = writeBatch(db)
  lote.set(doc(db, 'talleres', uid), {
    nombre: d.nombre.trim(), rubro: d.rubro, telefono: d.telefono, direccion: d.direccion.trim(), duenioUid: uid, creado: serverTimestamp(),
    plan: { tipo: 'prueba', hasta: enDias(DIAS_PRUEBA), personas: PLANES[d.rubro].at(-1)!.personas },
    ajustes: { tecnicoVePrecios: false }, condiciones: RUBROS[d.rubro].condiciones,
  })
  lote.set(doc(db, 'talleres', uid, 'miembros', uid), { nombre: d.persona.trim(), rol: 'duenio', activo: true, visto: serverTimestamp() })
  await lote.commit()
  await recordarTaller(uid, d.persona.trim())
}

// ---------- Invitaciones ----------
export async function invitar(t: Taller, rol: Rol, horas = 24): Promise<string> {
  const id = secreto()
  await setDoc(doc(db, 'talleres', t.id, 'invitaciones', id), {
    rol, taller: t.nombre, vence: Timestamp.fromMillis(Date.now() + horas * 36e5), usadaPor: null,
  })
  return `${location.origin}/app/entrar/${t.id}/${id}`
}

export interface Invitacion { rol: Rol; taller: string; vence: Timestamp; usadaPor: string | null }
export async function leerInvitacion(tid: string, inv: string): Promise<Invitacion | null> {
  if (!auth.currentUser) await signInAnonymously(auth)
  const d = await getDoc(doc(db, 'talleres', tid, 'invitaciones', inv))
  return d.exists() ? (d.data() as Invitacion) : null
}

export async function aceptar(tid: string, inv: string, rol: Rol, nombre: string) {
  const uid = auth.currentUser!.uid
  const ref = doc(db, 'talleres', tid, 'miembros', uid)
  const previo = await getDoc(ref).catch(() => null)
  const lote = writeBatch(db)
  const datos = { nombre: nombre.trim(), rol, activo: true, invitacion: inv, visto: serverTimestamp() }
  if (previo?.exists()) lote.update(ref, datos)
  else lote.set(ref, datos)
  lote.update(doc(db, 'talleres', tid, 'invitaciones', inv), { usadaPor: uid, usadaEn: serverTimestamp() })
  await lote.commit()
  await recordarTaller(tid, nombre.trim())
}
/** La aceptó esta misma persona, pero se cortó antes de terminar: entra igual. Falso si ya no es parte del taller. */
export async function retomarInvitacion(tid: string, i: Invitacion): Promise<boolean> {
  const uid = auth.currentUser?.uid
  if (!uid || i.usadaPor !== uid) return false
  const yo = await getDoc(doc(db, 'talleres', tid, 'miembros', uid))
  if (!yo.data()?.activo) return false
  await recordarTaller(tid, yo.data()!.nombre as string)
  return true
}
export const anularInvitacion = (tid: string, inv: string) => deleteDoc(doc(db, 'talleres', tid, 'invitaciones', inv))

export const cambiarMiembro = (tid: string, m: Miembro, c: Partial<Miembro>) =>
  guardar(updateDoc(doc(db, 'talleres', tid, 'miembros', m.uid), c), 'miembro', 'No se pudo cambiar a esa persona.')

export const guardarTaller = (tid: string, c: Record<string, unknown>) =>
  guardar(updateDoc(doc(db, 'talleres', tid), c), 'taller', 'No se pudieron guardar los datos del taller.')

// ---------- Pasar una entrada sin cuenta a una cuenta propia ----------
export const vincularGoogle = () => linkWithPopup(auth.currentUser!, new GoogleAuthProvider())
export const vincularCorreo = (correo: string, clave: string) =>
  linkWithCredential(auth.currentUser!, EmailAuthProvider.credential(correo, clave))

export const ROLES: Record<Rol, { nombre: string; puede: string }> = {
  duenio: { nombre: 'Dueño', puede: 'Puede hacer todo' },
  encargado: { nombre: 'Encargado', puede: 'Ve precios, anula órdenes y suma técnicos' },
  tecnico: { nombre: 'Técnico', puede: 'Carga y avanza órdenes' },
}
export const refMiembros = (tid: string) => collection(db, 'talleres', tid, 'miembros')
