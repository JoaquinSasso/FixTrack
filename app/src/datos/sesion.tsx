import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { collection, doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore'
import { auth, db } from './firebase'
import { fijarTaller, registrarError } from './avisador'
import { contar } from './metricas'
import type { Miembro, Taller } from '../dominio/tipos'

interface Sesion {
  cargando: boolean
  usuario: User | null
  admin: boolean
  tid: string | null
  taller: Taller | null
  yo: Miembro | null
  equipo: Miembro[]
  /** Dado de baja, o demo vencida: no puede ver nada. */
  sinAcceso: 'baja' | 'demo_vencida' | null
  vencido: boolean
  manda: boolean
  vePrecios: boolean
}
const Contexto = createContext<Sesion | null>(null)
export const useSesion = () => useContext(Contexto)!
/** Para pantallas que solo existen dentro de un taller. */
export function useTaller() {
  const s = useSesion()
  return { ...s, taller: s.taller!, yo: s.yo!, tid: s.tid! }
}

const CLAVE = 'taller-actual'

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<User | null | undefined>(undefined)
  const [tid, setTid] = useState<string | null | undefined>(undefined)
  const [taller, setTaller] = useState<Taller | null | undefined>(undefined)
  const [yo, setYo] = useState<Miembro | null | undefined>(undefined)
  const [equipo, setEquipo] = useState<Miembro[]>([])
  const [admin, setAdmin] = useState(false)
  const [ahora, setAhora] = useState(Date.now())

  useEffect(() => onAuthStateChanged(auth, (u) => {
    setUsuario(u)
    if (!u) { setTid(null); setTaller(null); setYo(null); setEquipo([]); setAdmin(false) }
    else setTid((t) => t ?? undefined)
  }), [])
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 60000); return () => clearInterval(t) }, [])

  // A qué taller entrar.
  useEffect(() => {
    if (!usuario) return
    const guardado = localStorage.getItem(`${CLAVE}:${usuario.uid}`)
    if (guardado) setTid(guardado)
    const cortar = [
      onSnapshot(doc(db, 'usuarios', usuario.uid), (d) => {
        const t = (d.data()?.tid as string | undefined) ?? null
        if (!t && d.metadata.fromCache && (guardado || navigator.onLine)) return
        if (t) localStorage.setItem(`${CLAVE}:${usuario.uid}`, t)
        setTid(t)
      }, (e) => { registrarError(e, 'usuario'); setTid((t) => t ?? null) }),
      onSnapshot(doc(db, 'administradores', usuario.uid), (d) => setAdmin(d.exists()), () => setAdmin(false)),
    ]
    return () => cortar.forEach((f) => f())
  }, [usuario])

  useEffect(() => {
    if (!usuario || !tid) { if (tid === null) { setTaller(null); setYo(null) } return }
    setTaller(undefined); setYo(undefined)
    fijarTaller(tid)
    const ignorar = (e: Error) => { if ((e as { code?: string }).code !== 'permission-denied') registrarError(e, 'taller') }
    const cortar = [
      onSnapshot(doc(db, 'talleres', tid, 'miembros', usuario.uid), (d) => {
        if (!d.exists() && d.metadata.fromCache) return
        setYo(d.exists() ? ({ uid: d.id, ...d.data() } as Miembro) : null)
      }, (e) => { ignorar(e); setYo(null) }),
      onSnapshot(doc(db, 'talleres', tid), (d) => {
        if (!d.exists() && d.metadata.fromCache) return
        setTaller(d.exists() ? ({ id: d.id, ...d.data() } as Taller) : null)
      }, (e) => { ignorar(e); setTaller(null) }),
    ]
    return () => cortar.forEach((f) => f())
  }, [usuario, tid])

  const activo = yo?.activo === true
  const hasta = taller?.plan.hasta.toMillis() ?? 0
  const vencido = !!taller && hasta < ahora
  const sinAcceso = yo && !yo.activo ? 'baja' : taller?.plan.tipo === 'demo' && vencido ? 'demo_vencida' : null

  useEffect(() => {
    if (!tid || !activo || sinAcceso) { setEquipo([]); return }
    return onSnapshot(collection(db, 'talleres', tid, 'miembros'),
      (q) => setEquipo(q.docs.map((d) => ({ uid: d.id, ...d.data() }) as Miembro).sort((a, b) => a.nombre.localeCompare(b.nombre))),
      () => setEquipo([]))
  }, [tid, activo, sinAcceso])

  // Una vez por día: última visita y apertura.
  useEffect(() => {
    if (!tid || !usuario || !activo || vencido) return
    const clave = `visto:${tid}:${new Date().toDateString()}`
    if (localStorage.getItem(clave)) return
    localStorage.setItem(clave, '1')
    updateDoc(doc(db, 'talleres', tid, 'miembros', usuario.uid), { visto: serverTimestamp() }).catch(() => {})
    contar(tid, { aperturas: 1 })
  }, [tid, usuario, activo, vencido])

  const valor = useMemo<Sesion>(() => {
    const manda = yo?.rol === 'duenio' || yo?.rol === 'encargado'
    return {
      cargando: usuario === undefined || (!!usuario && (tid === undefined || (!!tid && (taller === undefined || yo === undefined)))),
      usuario: usuario ?? null, admin, tid: tid ?? null, taller: taller ?? null, yo: yo ?? null, equipo,
      sinAcceso, vencido, manda, vePrecios: manda || !!taller?.ajustes?.tecnicoVePrecios,
    }
  }, [usuario, admin, tid, taller, yo, equipo, sinAcceso, vencido])
  return <Contexto value={valor}>{children}</Contexto>
}
