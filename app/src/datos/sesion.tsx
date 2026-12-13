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
// Con esto Firestore avisa también cuando el servidor confirma que algo no existe.
// Sin eso, un «no hay» guardado en el teléfono dejaba la app cargando para siempre.
const CONFIRMAR = { includeMetadataChanges: true }
const ignorar = (e: Error) => { if ((e as { code?: string }).code !== 'permission-denied') registrarError(e, 'taller') }

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<User | null | undefined>(undefined)
  const [tid, setTid] = useState<string | null | undefined>(undefined)
  // Cada dato guarda de quién y de qué taller salió. Si cambia el taller o la
  // cuenta, lo anterior deja de valer en ese mismo instante.
  const [deTaller, setTaller] = useState<{ clave: string; v: Taller | null }>()
  const [deYo, setYo] = useState<{ clave: string; v: Miembro | null }>()
  const [equipo, setEquipo] = useState<Miembro[]>([])
  const [admin, setAdmin] = useState(false)
  const [ahora, setAhora] = useState(Date.now())
  const uid = usuario?.uid
  const clave = uid && tid ? `${uid}/${tid}` : null
  const taller = !clave ? null : deTaller?.clave === clave ? deTaller.v : undefined
  const yo = !clave ? null : deYo?.clave === clave ? deYo.v : undefined
  const deBaja = yo?.activo === false

  useEffect(() => onAuthStateChanged(auth, (u) => {
    setUsuario(u)
    if (!u) { setTid(null); setEquipo([]); setAdmin(false) }
    else setTid((t) => t ?? undefined)
  }), [])
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 60000); return () => clearInterval(t) }, [])

  // A qué taller entrar.
  useEffect(() => {
    if (!usuario) return
    const guardado = localStorage.getItem(`${CLAVE}:${usuario.uid}`)
    setTid(guardado ?? undefined)
    const cortar = [
      onSnapshot(doc(db, 'usuarios', usuario.uid), CONFIRMAR, (d) => {
        const t = (d.data()?.tid as string | undefined) ?? null
        if (!t && d.metadata.fromCache && (guardado || navigator.onLine)) return
        if (t) localStorage.setItem(`${CLAVE}:${usuario.uid}`, t)
        // Nadie borra este dato: si ya se sabe el taller, que falte no lo cambia.
        setTid((antes) => t ?? antes ?? null)
      }, (e) => { registrarError(e, 'usuario'); setTid((t) => t ?? null) }),
      onSnapshot(doc(db, 'administradores', usuario.uid), (d) => setAdmin(d.exists()), () => setAdmin(false)),
    ]
    return () => cortar.forEach((f) => f())
  }, [usuario])

  useEffect(() => {
    if (!uid || !tid) return
    const clave = `${uid}/${tid}`
    fijarTaller(tid)
    return onSnapshot(doc(db, 'talleres', tid, 'miembros', uid), CONFIRMAR, (d) => {
      if (!d.exists() && d.metadata.fromCache) return
      const v = d.exists() ? ({ uid: d.id, ...d.data() } as Miembro) : null
      // Volver después de una baja vale recién cuando lo confirma el servidor:
      // antes de eso todavía no deja leer el taller.
      setYo((antes) => (v?.activo && d.metadata.hasPendingWrites && antes?.clave === clave && !antes.v?.activo ? antes : { clave, v }))
    }, (e) => { ignorar(e); setYo({ clave, v: null }) })
  }, [uid, tid])

  // De baja no se puede leer el taller. Si lo vuelven a sumar, se lee de nuevo.
  useEffect(() => {
    setTaller(undefined)
    if (!uid || !tid || deBaja) return
    const clave = `${uid}/${tid}`
    return onSnapshot(doc(db, 'talleres', tid), CONFIRMAR, (d) => {
      if (!d.exists() && d.metadata.fromCache) return
      setTaller({ clave, v: d.exists() ? ({ id: d.id, ...d.data() } as Taller) : null })
    }, (e) => { ignorar(e); setTaller({ clave, v: null }) })
  }, [uid, tid, deBaja])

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
      cargando: usuario === undefined || (!!usuario && (tid === undefined || (!!tid && (yo === undefined || (taller === undefined && !deBaja))))),
      usuario: usuario ?? null, admin, tid: tid ?? null, taller: taller ?? null, yo: yo ?? null, equipo,
      sinAcceso, vencido, manda, vePrecios: manda || !!taller?.ajustes?.tecnicoVePrecios,
    }
  }, [usuario, admin, tid, taller, yo, deBaja, equipo, sinAcceso, vencido])
  return <Contexto value={valor}>{children}</Contexto>
}
