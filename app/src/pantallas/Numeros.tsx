import { useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { collection, documentId, getDocs, orderBy, query, where } from 'firebase/firestore'
import { db } from '../datos/firebase'
import { useTaller } from '../datos/sesion'
import { useOrdenes } from '../datos/vivo'
import { cerradas, milis } from '../datos/ordenes'
import { registrarError } from '../datos/avisador'
import { Cargando, Encabezado, Segmentos, Vacio } from '../ui/piezas'
import { diaClave } from '../dominio/texto'
import type { Orden } from '../dominio/tipos'

type Dia = Partial<Record<'creadas' | 'entregadas' | 'anuladas' | 'presupuestos' | 'aprobados' | 'rechazados' | 'garantias' | 'avisos', number>>

export function Numeros() {
  const { tid, manda } = useTaller()
  const { ordenes } = useOrdenes()
  const [rango, setRango] = useState(30)
  const [dias, setDias] = useState<Dia[] | null>(null)
  const [viejas, setViejas] = useState<Orden[]>([])
  const desde = Date.now() - rango * 864e5
  useEffect(() => {
    setDias(null)
    const clave = diaClave(Date.now() - rango * 864e5)
    Promise.all([getDocs(query(collection(db, 'talleres', tid, 'dias'), where(documentId(), '>=', clave), orderBy(documentId()))), cerradas(tid, rango > 30 ? 400 : 200)])
      .then(([d, c]) => { setDias(d.docs.map((x) => x.data() as Dia)); setViejas(c) })
      .catch((e) => { registrarError(e, 'números'); setDias([]) })
  }, [tid, rango])

  const r = useMemo(() => {
    const suma = (k: keyof Dia) => (dias ?? []).reduce((a, d) => a + (d[k] ?? 0), 0)
    const entregadas = viejas.filter((o) => o.estado === 'entregado' && milis(o.cerradaEn) >= desde)
    const demora = entregadas.map((o) => (milis(o.cerradaEn) - milis(o.creadaEn)) / 864e5)
    const contar = (l: string[]) => [...l.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1])
    const nuevas = [...(ordenes ?? []), ...viejas].filter((o) => milis(o.creadaEn) >= desde)
    const resp = suma('aprobados') + suma('rechazados')
    return {
      creadas: suma('creadas'), entregadas: suma('entregadas'), garantias: suma('garantias'), aprobados: resp ? Math.round((suma('aprobados') / resp) * 100) : null,
      demora: demora.length ? demora.reduce((a, b) => a + b, 0) / demora.length : null,
      fallas: contar(nuevas.flatMap((o) => o.fallas)).slice(0, 6), personas: contar(entregadas.map((o) => o.asignadaNombre || 'Sin responsable')).slice(0, 8),
      viejas: (ordenes ?? []).filter((o) => o.estado === 'listo' && Date.now() - milis(o.estadoEn) > 7 * 864e5).length,
    }
  }, [dias, viejas, ordenes, desde])

  if (!manda) return <Navigate to="/mas" replace />
  return (
    <main className="pagina">
      <Encabezado titulo="Números" volver="/mas" />
      <Segmentos rotulo="Período" elegido={rango} alElegir={setRango} valores={[{ valor: 7, texto: '7 días' }, { valor: 30, texto: '30 días' }, { valor: 90, texto: '90 días' }]} />
      {!dias ? <Cargando /> : !r.creadas && !r.entregadas ? <Vacio><p>Todavía no hay movimiento en este período.</p></Vacio> : <>
        <dl className="cifras">
          <Cifra t="Entraron" v={r.creadas} /><Cifra t="Se entregaron" v={r.entregadas} />
          <Cifra t="Días en el taller" v={r.demora === null ? 'Sin datos' : r.demora < 1 ? 'Menos de 1' : r.demora.toLocaleString('es-AR', { maximumFractionDigits: 1 })} />
          <Cifra t="Presupuestos aprobados" v={r.aprobados === null ? 'Sin datos' : `${r.aprobados}%`} />
          <Cifra t="Volvieron por garantía" v={r.garantias} /><Cifra t="Listas hace más de 7 días" v={r.viejas} />
        </dl>
        <Barras titulo="Lo que más entra" l={r.fallas} /><Barras titulo="Entregadas por cada uno" l={r.personas} />
      </>}
    </main>
  )
}
const Cifra = ({ t, v }: { t: string; v: string | number }) => <div><dt>{t}</dt><dd className="num">{v}</dd></div>
function Barras({ titulo, l }: { titulo: string; l: [string, number][] }) {
  if (!l.length) return null
  const max = l[0][1]
  return <section className="tarjeta"><h2>{titulo}</h2><ul className="barras">{l.map(([n, v]) => <li key={n}><span className="corta">{n}</span><span className="num fuerte">{v}</span><i style={{ width: `${(v / max) * 100}%` }} /></li>)}</ul></section>
}
