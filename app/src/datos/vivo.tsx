// Las órdenes abiertas del taller, siempre al día. Un solo oyente para toda la app.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { collection, getDoc, onSnapshot, query, where } from 'firebase/firestore'
import { auth, db } from './firebase'
import { registrarError } from './avisador'
import { useTaller } from './sesion'
import { aplicarRespuesta, comoOrden, milis, numerar, refOrden } from './ordenes'
import type { Orden, Respuesta } from '../dominio/tipos'

interface Vivo { ordenes: Orden[] | null; pendientes: number }
const Contexto = createContext<Vivo>({ ordenes: null, pendientes: 0 })
export const useOrdenes = () => useContext(Contexto)

export function ProveedorVivo({ children }: { children: ReactNode }) {
  const { tid, taller, yo, vencido } = useTaller()
  const [ordenes, setOrdenes] = useState<Orden[] | null>(null)
  const [pendientes, setPendientes] = useState(0)
  const q = useRef({ taller, yo }); q.current = { taller, yo }
  const ref = useRef(ordenes); ref.current = ordenes

  useEffect(() => {
    setOrdenes(null)
    let primera = true
    return onSnapshot(query(collection(db, 'talleres', tid, 'ordenes'), where('abierta', '==', true)), { includeMetadataChanges: true }, (s) => {
      if (s.empty && s.metadata.fromCache && navigator.onLine) return
      setPendientes(s.docs.filter((d) => d.metadata.hasPendingWrites).length)
      if (primera || s.docChanges().length) {
        primera = false
        setOrdenes(s.docs.map((d) => comoOrden(d.id, d.data({ serverTimestamps: 'estimate' })))
          .sort((a, b) => milis(b.creadaEn) - milis(a.creadaEn)))
      }
    }, (e) => { registrarError(e, 'órdenes'); setOrdenes([]) })
  }, [tid])

  // Órdenes que todavía esperan su número.
  useEffect(() => {
    if (vencido) return
    let sinNumero: Orden[] = []
    const barrer = () => {
      if (!navigator.onLine) return
      for (const o of sinNumero) if (o.creadaPor === auth.currentUser?.uid || Date.now() - milis(o.creadaEn) > 60000) void numerar(tid, o)
    }
    const cortar = onSnapshot(query(collection(db, 'talleres', tid, 'ordenes'), where('numero', '==', null)), { includeMetadataChanges: true }, (s) => {
      sinNumero = s.docs.filter((d) => !d.metadata.hasPendingWrites).map((d) => comoOrden(d.id, d.data()))
      barrer()
    }, () => {})
    const t = setInterval(barrer, 15000)
    addEventListener('online', barrer)
    return () => { cortar(); clearInterval(t); removeEventListener('online', barrer) }
  }, [tid, vencido])

  // Respuestas que dejaron los clientes: el primer teléfono que las ve las anota.
  useEffect(() => {
    if (vencido) return
    const yendo = new Set<string>()
    return onSnapshot(query(collection(db, 'talleres', tid, 'respuestas'), where('aplicadaEn', '==', null)), (s) => {
      for (const d of s.docs) {
        if (yendo.has(d.id) || d.metadata.hasPendingWrites) continue
        yendo.add(d.id)
        const r = { id: d.id, ...d.data() } as Respuesta
        void (async () => {
          try {
            const o = ref.current?.find((x) => x.id === r.oid) ?? (await getDoc(refOrden(tid, r.oid)).then((x) => (x.exists() ? comoOrden(x.id, x.data()) : null)))
            if (o) await aplicarRespuesta(q.current, o, r)
          } catch (e) {
            // Si otro teléfono la anotó antes, el servidor rechaza esta copia.
            if ((e as { code?: string }).code !== 'permission-denied') registrarError(e, 'respuesta')
          }
        })()
      }
    }, () => {})
  }, [tid, vencido])

  const valor = useMemo(() => ({ ordenes, pendientes }), [ordenes, pendientes])
  return <Contexto value={valor}>{children}</Contexto>
}

/** Una orden puntual, esté abierta o cerrada. undefined mientras carga, null si no existe. */
export function useOrden(oid: string): Orden | null | undefined {
  const { tid } = useTaller()
  const { ordenes } = useOrdenes()
  const deLista = ordenes?.find((o) => o.id === oid)
  const [suelta, setSuelta] = useState<{ oid: string; o: Orden | null } | undefined>()
  const hayLista = !!deLista
  useEffect(() => {
    if (hayLista) return
    return onSnapshot(refOrden(tid, oid), { includeMetadataChanges: true }, (d) => {
      if (!d.exists() && d.metadata.fromCache && navigator.onLine) return
      setSuelta({ oid, o: d.exists() ? comoOrden(d.id, d.data({ serverTimestamps: 'estimate' })) : null })
    }, (e) => { registrarError(e, 'orden'); setSuelta({ oid, o: null }) })
  }, [tid, oid, hayLista])
  return deLista ?? (suelta?.oid === oid ? suelta.o : undefined)
}
