import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChevronRight, MessageCircle, Phone, Plus, Search } from 'lucide-react'
import { collection, doc, endAt, getDoc, getDocs, limit, onSnapshot, orderBy, query, startAt, where } from 'firebase/firestore'
import { db } from '../datos/firebase'
import { useTaller } from '../datos/sesion'
import { editarCliente, milis, ordenesDe, refDinero } from '../datos/ordenes'
import { avisar, registrarError } from '../datos/avisador'
import { Campo, Cargando, Encabezado, Hoja, Serie, Vacio } from '../ui/piezas'
import { Tarjeta } from './Inicio'
import { caracteristica, digitos, fecha, limpiarSerie, plata, sinTildes, telefono, tituloEquipo, verSerie, verTelefono } from '../dominio/texto'
import { linkWhatsapp } from '../dominio/mensajes'
import { RUBROS } from '../dominio/rubros'
import type { Cliente, Equipo, Orden } from '../dominio/tipos'

export function Clientes() {
  const { tid, taller } = useTaller()
  const ir = useNavigate()
  const [texto, setTexto] = useState('')
  const [clientes, setClientes] = useState<Cliente[] | null>(null)
  const [equipos, setEquipos] = useState<Equipo[]>([])

  useEffect(() => {
    const cs = collection(db, 'talleres', tid, 'clientes')
    const t = sinTildes(texto)
    let vivo = true
    const traer = async () => {
      const d = digitos(texto); const serie = limpiarSerie(texto)
      const consultas = !t ? [query(cs, orderBy('actualizado', 'desc'), limit(60))] : [
        ...(/[a-z]/.test(t) ? [query(cs, orderBy('buscar'), startAt(t), endAt(t + ''), limit(30))] : []),
        ...(d.length >= 3 ? [query(cs, orderBy('telefono'), startAt('549' + d.replace(/^(549|0)/, '')), endAt('549' + d.replace(/^(549|0)/, '') + ''), limit(30))] : []),
      ]
      const [r, e] = await Promise.all([
        Promise.all(consultas.map((q) => getDocs(q))),
        serie.length >= 3 ? getDocs(query(collection(db, 'talleres', tid, 'equipos'), orderBy('serie'), startAt(serie), endAt(serie + ''), limit(20))) : null,
      ])
      if (!vivo) return
      setClientes([...new Map(r.flatMap((x) => x.docs).map((x) => [x.id, { ...x.data(), id: x.id } as Cliente])).values()])
      setEquipos(e?.docs.map((x) => ({ ...x.data(), id: x.id }) as Equipo) ?? [])
    }
    const espera = setTimeout(() => traer().catch((e) => { registrarError(e, 'clientes'); if (vivo) setClientes([]) }), t ? 250 : 0)
    return () => { vivo = false; clearTimeout(espera) }
  }, [texto, tid])

  return (
    <main className="pagina">
      <Encabezado titulo="Clientes" />
      <div className="buscador"><Search size={20} aria-hidden="true" />
        <input className="entrada" type="search" aria-label="Buscar clientes" placeholder={`Nombre, teléfono o ${taller.rubro === 'mecanica' ? 'patente' : 'IMEI'}`} value={texto} onChange={(e) => setTexto(e.target.value)} /></div>
      {equipos.length > 0 && <ul className="lista">{equipos.map((e) => (
        <li key={e.id}><button className="renglon" onClick={() => ir(`/equipo/${e.id}`)}><span className="crece"><span className="fuerte">{tituloEquipo(e)}</span><br /><span className="suave chico">{e.clienteNombre}</span></span><Serie serie={e.serie} rubro={taller.rubro} corta /><ChevronRight size={20} /></button></li>))}</ul>}
      {!clientes ? <Cargando /> : clientes.length ? (
        <ul className="lista">{clientes.map((c) => (
          <li key={c.id}><button className="renglon" onClick={() => ir(`/clientes/${c.id}`)}><span className="crece"><span className="fuerte">{c.nombre}</span><br /><span className="suave chico num">{c.telefono ? verTelefono(c.telefono) : 'Sin teléfono'}</span></span><ChevronRight size={20} /></button></li>))}</ul>
      ) : !equipos.length && <Vacio><p>{texto ? 'No encontramos a nadie con eso.' : 'Los clientes se guardan solos cuando cargás una orden.'}</p></Vacio>}
    </main>
  )
}

export function FichaCliente() {
  const { cid = '' } = useParams()
  const { tid, taller, vencido, vePrecios } = useTaller()
  const ir = useNavigate()
  const [c, setC] = useState<Cliente | null | undefined>()
  const [equipos, setEquipos] = useState<Equipo[]>([])
  const [ordenes, setOrdenes] = useState<Orden[] | null>(null)
  const [debe, setDebe] = useState<{ o: Orden; monto: number }[]>([])
  const [editar, setEditar] = useState(false)

  useEffect(() => onSnapshot(doc(db, 'talleres', tid, 'clientes', cid), (d) => setC(d.exists() ? ({ ...d.data(), id: d.id } as Cliente) : null), () => setC(null)), [tid, cid])
  useEffect(() => {
    getDocs(query(collection(db, 'talleres', tid, 'equipos'), where('clienteId', '==', cid), limit(30))).then((q) => setEquipos(q.docs.map((d) => ({ ...d.data(), id: d.id }) as Equipo))).catch(() => {})
    ordenesDe(tid, 'cliente.id', cid).then(async (l) => {
      setOrdenes(l)
      if (!vePrecios) return
      const r = await Promise.all(l.filter((o) => o.estado === 'entregado').map(async (o) => ({ o, monto: ((await getDoc(refDinero(tid, o.id))).data()?.debe as number | undefined) ?? 0 })))
      setDebe(r.filter((x) => x.monto > 0))
    }).catch((e) => { registrarError(e, 'ficha'); setOrdenes([]) })
  }, [tid, cid, vePrecios])

  if (c === undefined) return <Cargando />
  if (!c) return <main className="pagina"><Encabezado titulo="Cliente" volver="/clientes" /><Vacio>No encontramos a este cliente.</Vacio></main>
  return (
    <main className="pagina">
      <Encabezado titulo={c.nombre} volver="/clientes">{!vencido && <button className="boton limpio" onClick={() => setEditar(true)}>Editar</button>}</Encabezado>
      {c.telefono ? <>
        <p className="num suave">{verTelefono(c.telefono)}{c.dni && ` · DNI ${c.dni}`}</p>
        <div className="dos"><a className="boton" href={linkWhatsapp(c.telefono, `Hola ${c.nombre.split(' ')[0]}, te escribimos de ${taller.nombre}. `)} target="_blank" rel="noopener"><MessageCircle size={20} />WhatsApp</a><a className="boton" href={`tel:+${c.telefono}`}><Phone size={20} />Llamar</a></div>
      </> : <p className="suave">Sin teléfono</p>}
      {c.notas && <p className="aviso">{c.notas}</p>}
      {debe.length > 0 && <div className="aviso ambar"><p className="fuerte num">Debe {plata(debe.reduce((a, x) => a + x.monto, 0))}</p>{debe.map(({ o, monto }) => <button key={o.id} className="boton" onClick={() => ir(`/orden/${o.id}`)}>Orden {o.numero ?? o.codigo} · {plata(monto)}</button>)}</div>}
      {equipos.length > 0 && <section className="pila"><h2>{taller.rubro === 'mecanica' ? 'Vehículos' : 'Equipos'}</h2><ul className="lista">{equipos.map((e) => (
        <li key={e.id}><button className="renglon" onClick={() => ir(`/equipo/${e.id}`)}><span className="crece fuerte">{tituloEquipo(e)}</span><Serie serie={e.serie} rubro={taller.rubro} corta /><ChevronRight size={20} /></button></li>))}</ul></section>}
      <section className="pila"><h2>Órdenes</h2>{!ordenes ? <Cargando /> : <ul className="ordenes">{ordenes.map((o) => <li key={o.id}><Tarjeta o={o} abrir={() => ir(`/orden/${o.id}`)} /></li>)}</ul>}</section>
      {!vencido && <div className="pie"><button className="boton talon grande" onClick={() => ir(`/nueva?cliente=${c.id}`)}><Plus />Nueva orden</button></div>}
      {editar && <EditarCliente c={c} cerrar={() => setEditar(false)} />}
    </main>
  )
}

function EditarCliente({ c, cerrar }: { c: Cliente; cerrar: () => void }) {
  const { tid, taller } = useTaller()
  const [nombre, setNombre] = useState(c.nombre)
  const [tel, setTel] = useState(verTelefono(c.telefono))
  const [notas, setNotas] = useState(c.notas ?? '')
  const [mal, setMal] = useState<string | null>(null)
  const guardar = () => {
    const t = telefono(tel, caracteristica(taller.telefono)) ?? ''
    if (tel.trim() && !t) { setMal('El teléfono está incompleto.'); return }
    editarCliente(tid, c.id, { nombre: nombre.trim(), buscar: sinTildes(nombre), telefono: t, notas: notas.trim() })
    avisar('Guardado'); cerrar()
  }
  return (
    <Hoja titulo="Editar cliente" cerrar={cerrar}>
      <Campo rotulo="Nombre"><input className="entrada" maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} /></Campo>
      <Campo rotulo="Teléfono" mal={mal}><input className="entrada num" type="tel" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} /></Campo>
      <Campo rotulo="Notas internas" ayuda="El cliente no las ve."><textarea className="entrada" rows={3} maxLength={500} value={notas} onChange={(e) => setNotas(e.target.value)} /></Campo>
      <button className="boton lleno grande" disabled={!nombre.trim()} onClick={guardar}>Guardar</button>
    </Hoja>
  )
}

export function FichaEquipo() {
  const { eid = '' } = useParams()
  const { tid, taller, vencido } = useTaller()
  const ir = useNavigate()
  const [e, setE] = useState<(Equipo & { proximoService?: { fecha?: string; km?: string } }) | null | undefined>()
  const [ordenes, setOrdenes] = useState<Orden[] | null>(null)
  useEffect(() => {
    getDoc(doc(db, 'talleres', tid, 'equipos', eid)).then((d) => setE(d.exists() ? ({ ...d.data(), id: d.id } as Equipo) : null)).catch(() => setE(null))
    ordenesDe(tid, 'equipo.id', eid).then(setOrdenes).catch(() => setOrdenes([]))
  }, [tid, eid])
  if (e === undefined) return <Cargando />
  if (!e) return <main className="pagina"><Encabezado titulo={RUBROS[taller.rubro].equipo} volver="/clientes" /><Vacio>No encontramos esta ficha.</Vacio></main>
  const s = e.proximoService
  return (
    <main className="pagina">
      <Encabezado titulo={tituloEquipo(e)} volver="/clientes" />
      <div className="fila envuelve" style={{ justifyContent: 'space-between' }}><Serie serie={e.serie} rubro={taller.rubro} /><span className="suave num">{[e.tipo, e.anio, e.km ? `${e.km.toLocaleString('es-AR')} km` : ''].filter(Boolean).join(' · ')}</span></div>
      <button className="boton" style={{ justifyContent: 'space-between' }} onClick={() => ir(`/clientes/${e.clienteId}`)}>{e.clienteNombre}<ChevronRight size={20} /></button>
      {s && <p className="aviso azul">Próximo service{s.km && `: ${s.km.startsWith('+') ? `en ${Number(s.km.slice(1)).toLocaleString('es-AR')}` : `a los ${Number(s.km).toLocaleString('es-AR')}`} km`}{s.fecha && `, alrededor del ${fecha(Date.parse(s.fecha + 'T15:00:00Z'))} de ${s.fecha.slice(0, 4)}`}.</p>}
      <section className="pila"><h2>Historial</h2>{!ordenes ? <Cargando /> : <ul className="ordenes">{ordenes.map((o) => <li key={o.id} className="pila junta"><span className="chico suave num">{fecha(milis(o.creadaEn))} de {new Date(milis(o.creadaEn)).getFullYear()}</span><Tarjeta o={o} abrir={() => ir(`/orden/${o.id}`)} /></li>)}</ul>}</section>
      {!vencido && <div className="pie"><button className="boton talon grande" onClick={() => ir(`/nueva?equipo=${e.id}`)}><Plus />Nueva orden</button></div>}
      <span className="solo-lector">{verSerie(e.serie, taller.rubro)}</span>
    </main>
  )
}
