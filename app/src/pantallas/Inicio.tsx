import { useDeferredValue, useEffect, useMemo, useState, type DragEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { MessageCircle, Plus, Search, Wrench } from 'lucide-react'
import { useTaller } from '../datos/sesion'
import { useOrdenes } from '../datos/vivo'
import { cambiarEstado, cerradas, decidirPresupuesto, milis } from '../datos/ordenes'
import { Cargando, EstadoVer, Serie, Vacio, useEsPC } from '../ui/piezas'
import { COLUMNAS, ESTADOS } from '../dominio/estados'
import { digitos, hace, limpiarSerie, sinTildes, tituloEquipo } from '../dominio/texto'
import { PantallaOrden } from './Orden'
import type { Estado, Orden } from '../dominio/tipos'

type Filtro = 'mias' | 'todas' | 'listas' | 'avisar' | 'cerradas'

export function coincide(o: Orden, texto: string): boolean {
  const t = sinTildes(texto)
  if (!t) return true
  const serie = limpiarSerie(texto).toLowerCase()
  const d = digitos(texto)
  if (serie.length >= 2 && limpiarSerie(o.equipo.serie).toLowerCase().includes(serie)) return true
  if (d.length >= 1 && d.length === t.length && String(o.numero ?? '') === d) return true
  if (d.length >= 3 && o.cliente.telefono.includes(d)) return true
  const todo = sinTildes(`${o.cliente.nombre} ${tituloEquipo(o.equipo)} ${o.codigo} ${o.fallas.join(' ')}`)
  return t.split(/\s+/).every((p) => todo.includes(p))
}

export function Inicio() {
  const pc = useEsPC()
  const { oid } = useParams()
  if (!pc) return oid ? <PantallaOrden key={oid} /> : <ListaMovil />
  return <Tablero abierta={oid} />
}

function useCerradas(activo: boolean) {
  const { tid } = useTaller()
  const [lista, setLista] = useState<Orden[] | null>(null)
  useEffect(() => { if (activo) cerradas(tid).then(setLista).catch(() => setLista([])) }, [activo, tid])
  return lista
}

function Buscador({ valor, poner }: { valor: string; poner: (v: string) => void }) {
  const { taller } = useTaller()
  return (
    <div className="buscador crece">
      <Search size={20} aria-hidden="true" />
      <input className="entrada" type="search" enterKeyHint="search" aria-label="Buscar órdenes" autoCapitalize="off" autoCorrect="off"
        placeholder={taller.rubro === 'mecanica' ? 'Patente, nombre o teléfono' : 'Nombre, teléfono o equipo'} value={valor} onChange={(e) => poner(e.target.value)} />
    </div>
  )
}

function ListaMovil() {
  const { taller, yo, vencido } = useTaller()
  const { ordenes } = useOrdenes()
  const ir = useNavigate()
  const [q, setQ] = useSearchParams()
  const texto = q.get('q') ?? ''
  const buscado = useDeferredValue(texto)
  const hayMias = ordenes?.some((o) => o.asignadaA === yo.uid)
  const filtro = (q.get('ver') as Filtro | null) ?? (hayMias && yo.rol === 'tecnico' ? 'mias' : 'todas')
  const poner = (c: Record<string, string>) => setQ((p) => { for (const [k, v] of Object.entries(c)) if (v) p.set(k, v); else p.delete(k); return p }, { replace: true })
  const viejas = useCerradas(filtro === 'cerradas' || buscado.length >= 3)

  const lista = useMemo(() => {
    if (!ordenes) return null
    if (buscado.trim()) return [...ordenes, ...(viejas ?? [])].filter((o) => coincide(o, buscado))
    if (filtro === 'cerradas') return viejas
    return ordenes.filter((o) => filtro === 'todas' || (filtro === 'mias' && o.asignadaA === yo.uid) || (filtro === 'listas' && o.estado === 'listo') || (filtro === 'avisar' && o.aviso))
  }, [ordenes, viejas, buscado, filtro, yo.uid])
  const n = (f: (o: Orden) => boolean) => ordenes?.filter(f).length ?? 0
  const porAvisar = n((o) => !!o.aviso)
  const filtros: [Filtro, string][] = [
    ['mias', `Mías ${n((o) => o.asignadaA === yo.uid)}`], ['todas', `Todas ${ordenes?.length ?? ''}`], ['listas', `Listas ${n((o) => o.estado === 'listo')}`],
    ...(porAvisar ? [['avisar', `Por avisar ${porAvisar}`] as [Filtro, string]] : []), ['cerradas', 'Entregadas'],
  ]

  return (
    <main className="pagina" style={{ gap: 12, paddingBottom: 'calc(160px + var(--abajo))' }}>
      <header className="encabezado" style={{ position: 'static', minHeight: 52 }}><h1 className="corta">{taller.nombre}</h1></header>
      <Buscador valor={texto} poner={(v) => poner({ q: v })} />
      {!buscado.trim() && (
        <div className="filtros" role="group" aria-label="Qué órdenes ver">
          {filtros.map(([v, t]) => <button key={v} className="opcion num" aria-pressed={filtro === v} onClick={() => poner({ ver: v })}>{t}</button>)}
        </div>
      )}
      {!lista ? <Cargando /> : lista.length ? (
        <ul className="ordenes">{lista.map((o) => <li key={o.id}><Tarjeta o={o} abrir={() => ir(`/orden/${o.id}`)} /></li>)}</ul>
      ) : <SinOrdenes filtro={filtro} buscando={!!buscado.trim()} hay={!!ordenes?.length} />}
      <div className="flotante"><button className="boton talon grande" disabled={vencido} onClick={() => ir('/nueva')}><Plus />Nueva orden</button></div>
    </main>
  )
}

function SinOrdenes({ filtro, buscando, hay }: { filtro: Filtro; buscando: boolean; hay: boolean }) {
  if (buscando) return <Vacio><p>No encontramos nada con eso. Probá con menos letras.</p></Vacio>
  if (!hay && filtro !== 'cerradas') return <Vacio><Wrench size={36} /><p><strong>Todavía no hay trabajos en el taller.</strong><br />Tocá «Nueva orden» cuando llegue el primero.</p></Vacio>
  return <Vacio><p>{filtro === 'mias' ? 'No tenés órdenes a tu nombre.' : filtro === 'listas' ? 'No hay nada listo para retirar.' : 'No hay órdenes acá.'}</p></Vacio>
}

export function Tarjeta({ o, abrir, compacta, activa, arrastrar }: { o: Orden; abrir: () => void; compacta?: boolean; activa?: boolean; arrastrar?: (e: DragEvent) => void }) {
  const { taller } = useTaller()
  const falla = [...o.fallas, o.fallas.length ? '' : o.detalle].filter(Boolean).join(', ')
  return (
    <button className={`orden${compacta ? ' compacta' : ''}`} onClick={abrir} aria-current={activa || undefined} draggable={!!arrastrar} onDragStart={arrastrar}>
      {o.portada ? <img src={o.portada} alt="" width="64" height="64" /> : !compacta && <span className="sin-foto"><Wrench size={24} /></span>}
      <span className="orden-cuerpo">
        <span className="fila" style={{ justifyContent: 'space-between' }}>
          <span className="orden-titulo corta">{tituloEquipo(o.equipo)}</span>
          <Serie serie={o.equipo.serie} rubro={taller.rubro} corta />
        </span>
        <span className="corta suave">{[falla, o.cliente.nombre].filter(Boolean).join(' · ')}</span>
        <span className="fila" style={{ justifyContent: 'space-between' }}>
          {compacta ? <span className="chico suave corta">{o.asignadaNombre || 'Sin responsable'}</span> : <EstadoVer estado={o.estado} />}
          <span className="chico suave num">{o.aviso ? <span className="por-avisar"><MessageCircle size={15} aria-hidden="true" />{compacta ? 'Avisar' : `Falta avisar`}</span> : hace(milis(o.estadoEn))}</span>
        </span>
        {!compacta && o.garantiaDe && <span className="chico fuerte" style={{ color: 'var(--rojo)' }}>Volvió por garantía</span>}
      </span>
    </button>
  )
}

// ---------- PC ----------
function Tablero({ abierta }: { abierta?: string }) {
  const { taller, yo, vencido, equipo } = useTaller()
  const { ordenes } = useOrdenes()
  const ir = useNavigate()
  const [texto, setTexto] = useState('')
  const buscado = useDeferredValue(texto)
  const [quien, setQuien] = useState('')
  const [sobre, setSobre] = useState<Estado | null>(null)
  const viejas = useCerradas(buscado.length >= 3)
  const visibles = useMemo(() => (ordenes ?? []).filter((o) => coincide(o, buscado) && (!quien || o.asignadaA === quien)), [ordenes, buscado, quien])
  const antes = buscado.length >= 3 ? (viejas ?? []).filter((o) => coincide(o, buscado)) : []
  const abrir = (o: Orden) => ir(`/orden/${o.id}`)

  const soltar = (e: DragEvent, estado: Estado) => {
    e.preventDefault(); setSobre(null)
    const o = ordenes?.find((x) => x.id === e.dataTransfer.getData('text/plain'))
    if (!o || o.estado === estado || vencido) return
    // El presupuesto tiene su propia pantalla: hay que cargar los precios.
    if (estado === 'presupuestado') { ir(`/orden/${o.id}/presupuesto`); return }
    if (estado === 'aprobado' && o.presupuesto.estado === 'enviado') { decidirPresupuesto({ taller, yo }, o, true); return }
    cambiarEstado({ taller, yo }, o, estado)
  }

  if (!ordenes) return <Cargando />
  return (
    <div className={`tablero${abierta ? ' con-panel' : ''}`}>
      <div className="tablero-arriba">
        <Buscador valor={texto} poner={setTexto} />
        <select className="entrada" style={{ width: 220 }} aria-label="Responsable" value={quien} onChange={(e) => setQuien(e.target.value)}>
          <option value="">Todo el equipo</option>
          {equipo.filter((m) => m.activo).map((m) => <option key={m.uid} value={m.uid}>{m.uid === yo.uid ? 'Mis órdenes' : m.nombre}</option>)}
        </select>
      </div>
      {antes.length > 0 && <section className="pila junta" aria-label="Órdenes cerradas"><h2>Entregadas antes</h2><div className="antes">{antes.slice(0, 12).map((o) => <Tarjeta key={o.id} o={o} abrir={() => abrir(o)} />)}</div></section>}
      <div className="caja-columnas"><div className="columnas">
        {COLUMNAS.map((c) => {
          const suyas = visibles.filter((o) => o.estado === c)
          return (
            <section key={c} className={`columna${sobre === c ? ' sobre' : ''}`} aria-label={ESTADOS[c].nombre}
              onDragOver={(e) => { e.preventDefault(); setSobre(c) }} onDragLeave={() => setSobre((s) => (s === c ? null : s))} onDrop={(e) => soltar(e, c)}>
              <h2><span className={`estado ${ESTADOS[c].tono}`}>{ESTADOS[c].corto}</span><span className="suave num">{suyas.length}</span></h2>
              {suyas.map((o) => <Tarjeta key={o.id} o={o} compacta activa={o.id === abierta} abrir={() => abrir(o)} arrastrar={vencido ? undefined : (e) => e.dataTransfer.setData('text/plain', o.id)} />)}
            </section>
          )
        })}
      </div></div>
      {!ordenes.length && <SinOrdenes filtro="todas" buscando={false} hay={false} />}
      {abierta && <aside className="panel" aria-label="Detalle de la orden"><PantallaOrden key={abierta} enPanel /></aside>}
    </div>
  )
}
