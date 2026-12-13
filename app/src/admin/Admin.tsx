import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, Plus } from 'lucide-react'
import { Timestamp, collection, deleteDoc, doc, documentId, getDocs, limit, onSnapshot, orderBy, query, setDoc, updateDoc, where } from 'firebase/firestore'
import { auth, db } from '../datos/firebase'
import { enDias, recordarTaller } from '../datos/equipo'
import { avisar, guardar, registrarError } from '../datos/avisador'
import { milis } from '../datos/ordenes'
import { Campo, Cargando, Confirmar, Encabezado, Hoja, Opciones, Segmentos, Vacio } from '../ui/piezas'
import { CodigoQR } from '../ui/CodigoQR'
import { RUBROS } from '../dominio/rubros'
import { linkWhatsapp } from '../dominio/mensajes'
import { diaClave, fecha, hace, plata, telefono, verTelefono } from '../dominio/texto'
import { MARCA, PLANES } from '../marca'
import { crearDemo, linkDemo, type DatosDemo } from './demo'
import type { Plan, Rubro, Taller } from '../dominio/tipos'

interface Visita { id: string; taller: string; rubro: Rubro; contacto: string; telefono: string; nota: string; estado: EstadoVisita; tid?: string; inv?: string; creada: Timestamp; seguir: string }
type EstadoVisita = 'interesado' | 'demo' | 'prueba' | 'pago' | 'no'
const ESTADOS_V: Record<EstadoVisita, string> = { interesado: 'Interesado', demo: 'Con demo', prueba: 'En prueba', pago: 'Paga', no: 'No le interesó' }
interface ErrorApp { id: string; mensaje: string; donde: string; version: string; equipo: string; en: Timestamp; tid: string }

export function Admin() {
  const ir = useNavigate()
  const [ver, setVer] = useState<'visitas' | 'talleres' | 'errores'>('visitas')
  const [demo, setDemo] = useState(false)
  const [visitas, setVisitas] = useState<Visita[] | null>(null)
  const [talleres, setTalleres] = useState<Taller[] | null>(null)
  useEffect(() => onSnapshot(query(collection(db, 'visitas'), orderBy('creada', 'desc'), limit(300)), (s) => setVisitas(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Visita)), (e) => { registrarError(e, 'visitas'); setVisitas([]) }), [])
  useEffect(() => onSnapshot(query(collection(db, 'talleres'), limit(500)), (s) => setTalleres(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Taller).sort((a, b) => milis(b.creado) - milis(a.creado))), (e) => { registrarError(e, 'talleres'); setTalleres([]) }), [])
  return (
    <main className="pagina" style={{ maxWidth: 760 }}>
      <Encabezado titulo="Panel propio"><button className="boton limpio" onClick={() => ir('/')}>Ir a la app</button></Encabezado>
      <button className="boton talon grande" onClick={() => setDemo(true)}><Plus />Nueva demo</button>
      <Segmentos rotulo="Sección" elegido={ver} alElegir={setVer} valores={[{ valor: 'visitas', texto: 'Visitas' }, { valor: 'talleres', texto: 'Talleres' }, { valor: 'errores', texto: 'Fallas' }]} />
      {ver === 'visitas' && <Visitas l={visitas} />}
      {ver === 'talleres' && <Talleres l={talleres} />}
      {ver === 'errores' && <Errores />}
      {demo && <NuevaDemo cerrar={() => setDemo(false)} />}
    </main>
  )
}

function NuevaDemo({ cerrar }: { cerrar: () => void }) {
  const ir = useNavigate()
  const [d, setD] = useState<DatosDemo>({ nombre: '', rubro: 'mecanica', telefono: '', direccion: '', vendedor: localStorage.getItem('vendedor') ?? auth.currentUser?.displayName?.split(' ')[0] ?? '', contacto: '', nota: '' })
  const [paso, setPaso] = useState<string | null>(null)
  const [mal, setMal] = useState<string | null>(null)
  const [lista, setLista] = useState<{ tid: string; link: string } | null>(null)
  const poner = (c: Partial<DatosDemo>) => setD({ ...d, ...c })
  const crear = async (e: FormEvent) => {
    e.preventDefault()
    const t = telefono(d.telefono)
    if (!t) { setMal('Escribilo con la característica.'); return }
    setMal(null); setPaso('Empezando…'); localStorage.setItem('vendedor', d.vendedor)
    try { setLista(await crearDemo({ ...d, telefono: t }, setPaso)) } catch (err) { registrarError(err, 'crear demo'); setMal('No se pudo armar. Revisá la señal y probá de nuevo.') }
    setPaso(null)
  }
  const entrar = async () => { await recordarTaller(lista!.tid, d.vendedor); ir('/') }
  if (lista) {
    return (
      <Hoja titulo={`La demo de ${d.nombre}`} cerrar={cerrar}>
        <CodigoQR texto={lista.link} />
        <p style={{ textAlign: 'center' }}>Que el dueño lo escanee con su teléfono. Entra sin crear cuenta y la tiene 7 días.</p>
        <button className="boton lleno grande" onClick={() => void entrar()}>Entrar yo también</button>
        <a className="boton" target="_blank" rel="noopener" href={linkWhatsapp(telefono(d.telefono)!, `Hola${d.contacto ? ` ${d.contacto}` : ''}, acá tenés la prueba de ${MARCA} para ${d.nombre}: ${lista.link}`)}>Mandársela por WhatsApp</a>
      </Hoja>
    )
  }
  return (
    <Hoja titulo="Nueva demo" cerrar={paso ? () => {} : cerrar}>
      <form className="pila" onSubmit={crear}>
        <Segmentos rotulo="Rubro" elegido={d.rubro} alElegir={(rubro) => poner({ rubro })} valores={[{ valor: 'mecanica', texto: 'Mecánico' }, { valor: 'celulares', texto: 'Celulares' }]} />
        <Campo rotulo="Nombre del taller"><input className="entrada" required maxLength={80} autoFocus value={d.nombre} onChange={(e) => poner({ nombre: e.target.value })} /></Campo>
        <Campo rotulo="WhatsApp del dueño" mal={mal} ayuda="Los clientes de ejemplo usan este número: así los avisos le llegan a él."><input className="entrada num" required type="tel" inputMode="tel" value={d.telefono} onChange={(e) => poner({ telefono: e.target.value })} /></Campo>
        <div className="dos"><Campo rotulo="Con quién hablo"><input className="entrada" maxLength={60} value={d.contacto} onChange={(e) => poner({ contacto: e.target.value })} /></Campo><Campo rotulo="Mi nombre"><input className="entrada" required maxLength={60} value={d.vendedor} onChange={(e) => poner({ vendedor: e.target.value })} /></Campo></div>
        <button className="boton lleno grande" disabled={!!paso}>{paso ?? 'Armar la demo'}</button>
      </form>
    </Hoja>
  )
}

function Visitas({ l }: { l: Visita[] | null }) {
  const [filtro, setFiltro] = useState<EstadoVisita | 'seguir'>('seguir')
  const [abierta, setAbierta] = useState<Visita | 'nueva' | null>(null)
  if (!l) return <Cargando />
  const hoy = new Date().toISOString().slice(0, 10)
  const ver = l.filter((v) => (filtro === 'seguir' ? v.estado !== 'no' && v.estado !== 'pago' && v.seguir <= hoy : v.estado === filtro))
  return (
    <>
      <div className="filtros"><button className="opcion" aria-pressed={filtro === 'seguir'} onClick={() => setFiltro('seguir')}>Para hoy</button>
        {(Object.keys(ESTADOS_V) as EstadoVisita[]).map((e) => <button key={e} className="opcion num" aria-pressed={filtro === e} onClick={() => setFiltro(e)}>{ESTADOS_V[e]} {l.filter((v) => v.estado === e).length}</button>)}</div>
      {ver.length ? <ul className="lista">{ver.map((v) => <li key={v.id}><button className="renglon" onClick={() => setAbierta(v)}><span className="crece"><span className="fuerte">{v.taller}</span><br /><span className="suave chico">{[v.contacto, ESTADOS_V[v.estado], v.seguir && `seguir el ${fecha(Date.parse(v.seguir + 'T15:00:00Z'))}`].filter(Boolean).join(' · ')}</span></span><ChevronRight size={20} /></button></li>)}</ul>
        : <Vacio><p>{filtro === 'seguir' ? 'Nadie para contactar hoy.' : 'No hay talleres acá.'}</p></Vacio>}
      <button className="boton" onClick={() => setAbierta('nueva')}><Plus size={20} />Anotar una visita</button>
      {abierta && <FichaVisita v={abierta === 'nueva' ? null : abierta} cerrar={() => setAbierta(null)} />}
    </>
  )
}

function FichaVisita({ v, cerrar }: { v: Visita | null; cerrar: () => void }) {
  const [d, setD] = useState({ taller: v?.taller ?? '', rubro: v?.rubro ?? ('mecanica' as Rubro), contacto: v?.contacto ?? '', telefono: v ? verTelefono(v.telefono) : '', nota: v?.nota ?? '', estado: v?.estado ?? ('interesado' as EstadoVisita), seguir: v?.seguir ?? new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10) })
  const [qr, setQr] = useState(false)
  const poner = (c: Partial<typeof d>) => setD({ ...d, ...c })
  const tel = telefono(d.telefono)
  const salvar = () => {
    const datos = { ...d, telefono: tel ?? '' }
    guardar(v ? updateDoc(doc(db, 'visitas', v.id), datos) : setDoc(doc(collection(db, 'visitas')), { ...datos, creada: Timestamp.now() }), 'visita')
    avisar('Guardado'); cerrar()
  }
  return (
    <Hoja titulo={v ? v.taller : 'Anotar una visita'} cerrar={cerrar}>
      {!v && <Segmentos rotulo="Rubro" elegido={d.rubro} alElegir={(rubro) => poner({ rubro })} valores={[{ valor: 'mecanica', texto: 'Mecánico' }, { valor: 'celulares', texto: 'Celulares' }]} />}
      <div className="dos"><Campo rotulo="Taller"><input className="entrada" value={d.taller} onChange={(e) => poner({ taller: e.target.value })} /></Campo><Campo rotulo="Contacto"><input className="entrada" value={d.contacto} onChange={(e) => poner({ contacto: e.target.value })} /></Campo></div>
      <Campo rotulo="Teléfono"><input className="entrada num" type="tel" value={d.telefono} onChange={(e) => poner({ telefono: e.target.value })} /></Campo>
      <Opciones rotulo="Cómo va" elegido={d.estado} alElegir={(estado) => poner({ estado })} valores={(Object.keys(ESTADOS_V) as EstadoVisita[]).map((e) => ({ valor: e, texto: ESTADOS_V[e] }))} />
      <Campo rotulo="Volver a contactar"><input className="entrada" type="date" value={d.seguir} onChange={(e) => poner({ seguir: e.target.value })} /></Campo>
      <Campo rotulo="Qué dijo"><textarea className="entrada" rows={3} value={d.nota} onChange={(e) => poner({ nota: e.target.value })} /></Campo>
      {tel && <a className="boton" target="_blank" rel="noopener" href={linkWhatsapp(tel, `Hola${d.contacto ? ` ${d.contacto}` : ''}, ¿cómo va la prueba de ${MARCA}?`)}>Escribirle por WhatsApp</a>}
      {v?.tid && v.inv && <button className="boton" onClick={() => setQr(!qr)}>{qr ? 'Ocultar el código' : 'Ver el código de la demo'}</button>}
      {qr && <CodigoQR texto={linkDemo(v!.tid!, v!.inv!)} />}
      <button className="boton lleno grande" disabled={!d.taller.trim()} onClick={salvar}>Guardar</button>
    </Hoja>
  )
}

function Talleres({ l }: { l: Taller[] | null }) {
  const [abierto, setAbierto] = useState<Taller | null>(null)
  if (!l) return <Cargando />
  if (!l.length) return <Vacio><p>Todavía no hay talleres.</p></Vacio>
  const t = l.find((x) => x.id === abierto?.id)
  return (
    <>
      <ul className="lista">{l.map((x) => {
        const dias = Math.ceil((x.plan.hasta.toMillis() - Date.now()) / 864e5)
        return <li key={x.id}><button className="renglon" onClick={() => setAbierto(x)}><span className="crece"><span className="fuerte">{x.nombre}</span><br /><span className="suave chico num">{RUBROS[x.rubro].nombre} · {{ demo: 'Demo', prueba: 'Prueba', pago: `Plan ${x.plan.nombre ?? ''}` }[x.plan.tipo]} · {dias > 0 ? `vence en ${dias} días` : `venció hace ${-dias} días`}</span></span><ChevronRight size={20} /></button></li>
      })}</ul>
      {t && <FichaTaller t={t} cerrar={() => setAbierto(null)} />}
    </>
  )
}

function FichaTaller({ t, cerrar }: { t: Taller; cerrar: () => void }) {
  const ir = useNavigate()
  const [uso, setUso] = useState<{ creadas: number; avisos: number; fotos: number; dias: number; personas: number } | null>(null)
  const [borrar, setBorrar] = useState(false)
  useEffect(() => {
    getDocs(query(collection(db, 'talleres', t.id, 'dias'), where(documentId(), '>=', diaClave(Date.now() - 14 * 864e5)))).then((q) => {
      const l = q.docs.map((d) => d.data())
      const s = (k: string) => l.reduce((a, d) => a + ((d[k] as number | undefined) ?? 0), 0)
      setUso({ creadas: s('creadas'), avisos: s('avisos'), fotos: s('fotos'), dias: l.filter((d) => d.creadas || d.notas || d.entregadas).length, personas: new Set(l.flatMap((d) => Object.keys((d.personas as object | undefined) ?? {}))).size })
    }).catch((e) => registrarError(e, 'uso'))
  }, [t.id])
  const poner = (plan: Partial<Plan>, texto: string) => { guardar(updateDoc(doc(db, 'talleres', t.id), { plan: { ...t.plan, ...plan } }), 'plan', 'No se pudo cambiar el plan.'); avisar(texto) }
  const sumar = (meses: number) => { const d = new Date(Math.max(Date.now(), t.plan.hasta.toMillis())); d.setMonth(d.getMonth() + meses); return Timestamp.fromDate(d) }
  return (
    <Hoja titulo={t.nombre} cerrar={cerrar}>
      <p className="num">{verTelefono(t.telefono)}{t.direccion && ` · ${t.direccion}`}<br /><span className="suave">Creado el {fecha(milis(t.creado))}. Vence el {fecha(t.plan.hasta.toMillis())}. Hasta {t.plan.personas} personas.</span></p>
      {uso && <dl className="cifras"><div><dt>Órdenes, 14 días</dt><dd className="num">{uso.creadas}</dd></div><div><dt>Días con uso</dt><dd className="num">{uso.dias}</dd></div><div><dt>Personas activas</dt><dd className="num">{uso.personas}</dd></div><div><dt>Fotos</dt><dd className="num">{uso.fotos}</dd></div></dl>}
      <h2>Registrar un pago</h2>
      {PLANES[t.rubro].map((p) => <div key={p.id} className="fila envuelve"><span className="crece">{p.nombre} <span className="suave num">{plata(p.precio)}</span></span>
        <button className="boton" onClick={() => poner({ tipo: 'pago', nombre: p.nombre, personas: p.personas, hasta: sumar(1) }, 'Pagó 1 mes')}>1 mes</button>
        <button className="boton" onClick={() => poner({ tipo: 'pago', nombre: p.nombre, personas: p.personas, hasta: sumar(12) }, 'Pagó 1 año')}>1 año</button></div>)}
      <div className="fila envuelve">
        <button className="boton" onClick={() => poner({ hasta: Timestamp.fromMillis(Math.max(Date.now(), t.plan.hasta.toMillis()) + 7 * 864e5) }, 'Sumaste 7 días')}>Sumar 7 días</button>
        {t.telefono && <a className="boton" target="_blank" rel="noopener" href={linkWhatsapp(t.telefono, `Hola, te escribo de ${MARCA}. `)}>WhatsApp</a>}
        {t.plan.tipo === 'demo' && <button className="boton" onClick={() => void recordarTaller(t.id, '').then(() => ir('/'))}>Entrar a la demo</button>}
        {t.plan.tipo === 'demo' && t.plan.hasta.toMillis() > Date.now() && <button className="boton peligro" onClick={() => setBorrar(true)}>Cerrar la demo</button>}
      </div>
      {borrar && <Confirmar titulo="¿Cerrar esta demo?" texto="El taller deja de poder abrirla. La podés reactivar sumándole días." boton="Cerrarla" peligro cerrar={() => setBorrar(false)} hacer={() => poner({ hasta: enDias(0) }, 'Demo cerrada')} />}
    </Hoja>
  )
}

function Errores() {
  const [l, setL] = useState<ErrorApp[] | null>(null)
  useEffect(() => onSnapshot(query(collection(db, 'errores'), orderBy('en', 'desc'), limit(60)), (s) => setL(s.docs.map((d) => ({ id: d.id, ...d.data() }) as ErrorApp)), () => setL([])), [])
  if (!l) return <Cargando />
  if (!l.length) return <Vacio><p>No hubo fallas.</p></Vacio>
  return <ul className="lista">{l.map((e) => <li key={e.id} className="renglon"><span className="crece"><span className="fuerte">{e.donde}</span> <span className="suave chico">{hace(milis(e.en))} · {e.version}</span><br /><span className="chico" style={{ overflowWrap: 'anywhere' }}>{e.mensaje}</span></span><button className="boton limpio" onClick={() => void deleteDoc(doc(db, 'errores', e.id))}>Resuelta</button></li>)}</ul>
}
