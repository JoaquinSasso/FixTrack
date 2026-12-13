import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Camera, ChevronRight, FileText, Link2, Lock, MessageCircle, Mic, MoreVertical, Phone, QrCode, StickyNote, X } from 'lucide-react'
import { useTaller } from '../datos/sesion'
import { useOrden } from '../datos/vivo'
import {
  aceptoEnTaller, anotar, anular, asignar, cambiarEstado, controlLegible, decidirPresupuesto, editar, marcarAvisado, milis, useDinero, useEventos,
} from '../datos/ordenes'
import { sacarYGuardar, useFotos } from '../datos/fotos'
import { avisar, registrarError } from '../datos/avisador'
import { Campo, Cargando, Encabezado, EstadoVer, Hoja, Opciones, Serie, Vacio } from '../ui/piezas'
import { Camara } from '../ui/Camara'
import { CodigoQR } from '../ui/CodigoQR'
import { Miniaturas, VisorFoto } from '../ui/VisorFoto'
import { TextoDictado, sePuedeDictar } from '../ui/Dictado'
import { abierta, avance, siguiente } from '../dominio/estados'
import { AVISOS, linkCliente, linkWhatsapp, mensaje } from '../dominio/mensajes'
import { RUBROS } from '../dominio/rubros'
import { cuando, dia, fecha, fechaLarga, plata, telefono, tituloEquipo, verSerie, verTelefono, caracteristica } from '../dominio/texto'
import { proximoService } from '../dominio/service'
import { Entregar } from './Entregar'
import { Versiones } from './Versiones'
import type { Aviso, Estado, Evento, Foto, Orden } from '../dominio/tipos'

type Panel = 'estado' | 'nota' | 'dictar' | 'responsable' | 'mas' | 'entregar' | 'editar' | 'anular' | 'rechazo' | 'versiones' | 'codigo' | null

export function PantallaOrden({ enPanel }: { enPanel?: boolean }) {
  const { oid = '' } = useParams()
  const o = useOrden(oid)
  if (o === undefined) return <Cargando />
  if (!o) return <main className="pagina"><Encabezado titulo="Orden" volver="/" /><Vacio>No encontramos esta orden. Puede que no haya señal para traerla.</Vacio></main>
  return <Detalle o={o} enPanel={enPanel} />
}

function Detalle({ o, enPanel }: { o: Orden; enPanel?: boolean }) {
  const { taller, yo, tid, vencido, manda, vePrecios } = useTaller()
  const q = { taller, yo }
  const ir = useNavigate()
  const r = RUBROS[taller.rubro]
  const fotos = useFotos(tid, o.id)
  const eventos = useEventos(tid, o.id)
  const dinero = useDinero(tid, o.id, vePrecios)
  const pedido = useLocation().state as { codigo?: boolean } | null
  const [panel, setPanel] = useState<Panel>(pedido?.codigo ? 'codigo' : null)
  const [camara, setCamara] = useState(false)
  const [ver, setVer] = useState<string | null>(null)
  const sig = siguiente(o.estado)
  const etapa: Foto['etapa'] = o.estado === 'listo' || o.estado === 'entregado' ? 'entrega' : 'trabajo'
  const sellado = !!o.ingreso.selladoEn
  const cerrar = () => { setPanel(null); if (pedido?.codigo) ir('.', { replace: true, state: null }) }
  const tel = o.cliente.telefono

  const avanzar = () => {
    if (!sig) return
    if (sig.estado === 'entregado') setPanel('entregar')
    else if (o.estado === 'presupuestado') decidirPresupuesto(q, o, true)
    else {
      cambiarEstado(q, o, sig.estado)
      if (!o.asignadaA && sig.estado === 'en_trabajo' && !yo.vendedor) asignar(q, o, yo)
    }
  }
  const abrirWhatsapp = (a: Aviso | null) => {
    open(linkWhatsapp(tel, a ? mensaje(a, o, taller) : `Hola ${o.cliente.nombre.split(' ')[0]}, te escribimos de ${taller.nombre}. `), '_blank', 'noopener')
    if (a) marcarAvisado(q, o, a)
  }
  const puedeEditar = (f: Foto) => !vencido && (f.etapa === 'ingreso' ? !sellado : f.por === yo.uid && Date.now() - milis(f.en) < 36e5)
  const total = dinero?.total || 0

  const acciones = !vencido && (
    <div className="acciones">
      {abierta(o.estado) && <>
        <button className="boton" onClick={() => setCamara(true)}><Camera size={22} />Foto</button>
        {sePuedeDictar && <button className="boton" onClick={() => setPanel('dictar')}><Mic size={22} />Dictar</button>}
        <button className="boton" onClick={() => setPanel('nota')}><StickyNote size={22} />Nota</button>
      </>}
      {sig && <button className="boton lleno grande avanzar" onClick={avanzar}>{sig.boton}</button>}
      {!sig && <button className="boton grande avanzar" onClick={() => ir(`/nueva?equipo=${o.equipo.id}&garantia=${o.id}`)}>Volvió por garantía</button>}
    </div>
  )

  return (
    <main className={`pagina detalle${enPanel ? ' en-panel' : ''}`}>
      <Encabezado titulo={<span className="num">{o.numero ? `Orden ${o.numero}` : `Orden ${o.codigo}`}</span>} volver={enPanel ? undefined : '/'}>
        <button className="icono" onClick={() => setPanel('mas')} aria-label="Más opciones"><MoreVertical /></button>
        {enPanel && <button className="icono" onClick={() => ir('/')} aria-label="Cerrar el detalle"><X /></button>}
      </Encabezado>

      <section className="pila" style={{ gap: 10 }}>
        <div className="fila envuelve" style={{ justifyContent: 'space-between' }}>
          <Link to={`/equipo/${o.equipo.id}`} className="titulo-equipo">{tituloEquipo(o.equipo)}</Link>
          <Serie serie={o.equipo.serie} rubro={taller.rubro} />
        </div>
        <p><Link to={`/clientes/${o.cliente.id}`} className="fuerte" style={{ color: 'inherit' }}>{o.cliente.nombre}</Link>{tel && <span className="suave num"> · {verTelefono(tel)}</span>}</p>
        {tel ? (
          <div className="dos">
            <button className="boton" onClick={() => abrirWhatsapp(null)}><MessageCircle size={20} />WhatsApp</button>
            <a className="boton" href={`tel:+${tel}`}><Phone size={20} />Llamar</a>
          </div>
        ) : <button className="boton" onClick={() => setPanel('editar')} disabled={vencido}>Agregar el teléfono</button>}
      </section>

      {o.aviso && tel && !vencido && (
        <section className="aviso" aria-label="Aviso pendiente">
          <p className="fuerte">{{ recibido: `Mandale a ${o.cliente.nombre.split(' ')[0]} el comprobante${o.fotos ? ' con las fotos' : ''}.`, presupuesto: 'Falta mandarle el presupuesto.', demora: 'Falta avisarle de la demora.', listo: 'Falta avisarle que está listo.', entregado: 'Falta mandarle la constancia.' }[o.aviso]}</p>
          {o.aviso === 'recibido' && !sellado && !o.sinControl && <p className="chico">Antes conviene <Link to={`/orden/${o.id}/ingreso`}>cerrar el ingreso</Link>, así ve cómo entró.</p>}
          <div className="fila envuelve">
            <button className="boton lleno crece" onClick={() => abrirWhatsapp(o.aviso)}><MessageCircle size={20} />{AVISOS[o.aviso].boton}</button>
            <button className="boton limpio" onClick={() => editar(q, o, { aviso: null }, 'Marcó el aviso como hecho', undefined, 'aviso')}>Ya le avisé</button>
          </div>
        </section>
      )}

      <section className="tarjeta" aria-label="Estado">
        <button className="fila estado-actual" onClick={() => setPanel('estado')} disabled={vencido || (o.estado === 'anulado' && !manda)}>
          <EstadoVer estado={o.estado} /><span className="chico suave num crece" style={{ textAlign: 'left' }}>desde {cuando(milis(o.estadoEn))}</span>
          {!vencido && <span className="cambiar">Cambiar</span>}
        </button>
        {o.estado !== 'anulado' && <div className="pasos" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i <= avance(o.estado) ? 'hecho' : ''} />)}</div>}
        {o.motivoAnulada && o.estado === 'anulado' && <p>Motivo: {o.motivoAnulada}</p>}
        <hr className="separa" />
        <button className="fila dato" onClick={() => setPanel('responsable')} disabled={vencido}><span className="suave">Responsable</span><span className="fuerte crece">{o.asignadaNombre || 'Nadie todavía'}</span><ChevronRight size={20} /></button>
        {o.prometida && <div className="fila dato"><span className="suave">Prometido</span><span className={`fuerte crece num${abierta(o.estado) && o.prometida < dia(Date.now()) ? ' atrasado' : ''}`}>{fecha(Date.parse(o.prometida + 'T15:00:00Z'))}</span></div>}
        {vePrecios && abierta(o.estado) && (
          <button className="fila dato" onClick={() => ir(`/orden/${o.id}/presupuesto`)} disabled={vencido && !total}><span className="suave">Presupuesto</span>
            <span className="fuerte crece num">{total ? plata(total) : dinero === undefined ? '' : 'Hacer'}{o.presupuesto.estado !== 'no' && <span className="chico suave"> {{ enviado: 'esperando respuesta', aprobado: 'aprobado', rechazado: 'no aprobado' }[o.presupuesto.estado]}</span>}</span><ChevronRight size={20} /></button>
        )}
        {vePrecios && (o.presupuesto.version > 1 || (o.presupuesto.version === 1 && !abierta(o.estado))) && (
          <button className="fila dato" onClick={() => setPanel('versiones')}><span className="suave">Presupuestos</span><span className="fuerte crece num">{o.presupuesto.version === 1 ? 'Ver el que se mandó' : `Ver las ${o.presupuesto.version} versiones`}</span><ChevronRight size={20} /></button>
        )}
        {o.estado === 'entregado' && o.proximoService && <div className="fila dato"><span className="suave">Próximo service</span><span className="fuerte crece num">{proximoService(o.proximoService)}</span></div>}
        {vePrecios && o.estado === 'entregado' && dinero && <div className="fila dato"><span className="suave">Cobrado</span><span className="fuerte crece num">{plata(dinero.cobrado ?? 0)}{dinero.medio && ` · ${dinero.medio}`}{!!dinero.debe && <span className="atrasado"> · debe {plata(dinero.debe)}</span>}</span></div>}
        {o.presupuesto.estado === 'rechazado' && <p className="aviso ambar">El cliente no aprobó el presupuesto{o.rechazo ? `: «${o.rechazo}»` : '.'}</p>}
        {o.estado === 'presupuestado' && !vencido && <button className="boton limpio" onClick={() => setPanel('rechazo')}>No aprobó</button>}
      </section>

      {(o.fallas.length > 0 || o.detalle || o.garantiaDe) && (
        <section className="tarjeta" style={{ gap: 6 }} aria-label="Qué le pasa">
          {o.garantiaDe && <p><Link to={`/orden/${o.garantiaDe}`} className="fuerte" style={{ color: 'var(--rojo)' }}>Volvió por garantía. Ver la orden anterior</Link></p>}
          {o.fallas.length > 0 && <p className="fuerte">{o.fallas.join(', ')}</p>}
          {o.detalle && <p style={{ whiteSpace: 'pre-line' }}>{o.detalle}</p>}
        </section>
      )}

      {(sellado || !taller.ajustes.sinControl || !!fotos?.some((f) => f.etapa === 'ingreso')) && <section className="tarjeta" aria-label="Ingreso">
        <div className="fila"><h2 className="crece">Cómo entró</h2>{sellado && <span className="chico fila" style={{ gap: 5, color: 'var(--verde)', fontWeight: 650 }}><Lock size={15} />Cerrado</span>}</div>
        {!!fotos?.some((f) => f.etapa === 'ingreso') && <Miniaturas fotos={fotos.filter((f) => f.etapa === 'ingreso')} abrir={setVer} />}
        {sellado ? <>
          <ResumenIngreso o={o} />
          {o.conforme ? <p className={o.conforme.valor === 'conforme' ? 'aviso verde' : 'aviso ambar'}>{o.conforme.valor === 'conforme' ? o.conforme.anotadoPor ? `${o.conforme.nombre || 'El cliente'} lo vio en el taller y estuvo de acuerdo. Lo anotó ${o.conforme.anotadoPor}` : `${o.conforme.nombre || 'El cliente'} dio el conforme` : `${o.conforme.nombre || 'El cliente'} observó: «${o.conforme.texto}»`} <span className="chico num">({cuando(milis(o.conforme.en))})</span></p>
            : <p className="suave chico">El cliente todavía no dio el conforme.</p>}
          {!o.conforme && abierta(o.estado) && !vencido && <button className="boton" onClick={() => setPanel('codigo')}><QrCode size={20} />Está acá: mostrarle el código</button>}
        </> : o.sinControl ? <>
          <p className="suave">Se siguió sin hacer el control de ingreso.</p>
          {abierta(o.estado) && !vencido && !taller.ajustes.sinControl && <button className="boton limpio" style={{ alignSelf: 'flex-start' }} onClick={() => ir(`/orden/${o.id}/ingreso`)}>Hacerlo ahora</button>}
        </> : abierta(o.estado) && !vencido && !taller.ajustes.sinControl && <button className="boton" onClick={() => ir(`/orden/${o.id}/ingreso`)}>Completar y cerrar el ingreso</button>}
      </section>}

      <Historial eventos={eventos} fotos={fotos} abrir={setVer} />

      {enPanel ? <div className="pie">{acciones}</div> : <div className="barra acciones-fijas">{acciones}</div>}

      {camara && <Camara lugares={etapa === 'entrega' ? r.fotosEntrega : ['Trabajo', 'Pieza dañada', 'Repuesto']} cerrar={() => setCamara(false)}
        alSacar={(t) => void sacarYGuardar(q, o, t.archivo, etapa, t.lugar, !o.portada && !fotos?.length)} />}
      {ver && <VisorFoto tid={tid} oid={o.id} fotos={fotos ?? []} inicial={ver} editable={puedeEditar} cerrar={() => setVer(null)} />}
      {panel === 'estado' && <CambiarEstado o={o} cerrar={cerrar} elegir={(e) => {
        cerrar()
        if (e === 'entregado') setPanel('entregar')
        else if (e === 'anulado') setPanel('anular')
        else if (e === 'presupuestado' && vePrecios) ir(`/orden/${o.id}/presupuesto`)
        else cambiarEstado(q, o, e)
      }} />}
      {(panel === 'nota' || panel === 'dictar') && <Nota cerrar={cerrar} guardar={(t, d) => { anotar(q, o, t, d); avisar('Quedó anotado') }} />}
      {panel === 'versiones' && <Versiones o={o} eventos={eventos ?? []} cerrar={cerrar} />}
      {panel === 'codigo' && (
        <Hoja titulo={o.conforme ? 'Listo' : 'Que lo mire en su teléfono'} cerrar={cerrar}>
          {o.conforme ? <>
            <p className={`aviso ${o.conforme.valor === 'conforme' ? 'verde' : 'ambar'}`}>{o.conforme.valor === 'conforme' ? `${o.conforme.nombre || 'El cliente'} dio el conforme.` : `${o.conforme.nombre || 'El cliente'} observó: «${o.conforme.texto}»`}</p>
            <button className="boton lleno grande" onClick={cerrar}>Seguir</button>
          </> : <>
            <p>{o.cliente.nombre.split(' ')[0]} apunta la cámara acá, ve cómo quedó anotado el ingreso y toca «Está todo bien».</p>
            <CodigoQR texto={linkCliente(o.token)} />
            <button className="boton" onClick={() => { aceptoEnTaller(q, o); avisar('Quedó anotado'); cerrar() }}>No tiene el teléfono: lo vio acá y está de acuerdo</button>
            <p className="suave chico">En ese caso queda anotado que lo dijo y quién lo anotó. Vale más cuando lo confirma desde su teléfono.</p>
          </>}
        </Hoja>
      )}
      {panel === 'responsable' && <Responsable o={o} cerrar={cerrar} />}
      {panel === 'entregar' && <Entregar o={o} dinero={dinero ?? null} cerrar={cerrar} />}
      {panel === 'editar' && <EditarDatos o={o} cerrar={cerrar} />}
      {panel === 'anular' && <Motivo titulo="Anular la orden" texto="La orden no se borra: queda guardada como anulada, con el motivo." sugeridos={['El cliente se arrepintió', 'Se cargó dos veces', 'No se puede reparar']} boton="Anular la orden" peligro cerrar={cerrar} hacer={(m) => anular(q, o, m)} />}
      {panel === 'rechazo' && <Motivo titulo="El cliente no aprobó" texto="La orden pasa a lista para retirar, sin reparar." sugeridos={['Le pareció caro', 'Lo va a pensar', 'Prefiere comprar otro']} boton="Guardar" cerrar={cerrar} hacer={(m) => decidirPresupuesto(q, o, false, m)} />}
      {panel === 'mas' && (
        <Hoja titulo={o.numero ? `Orden ${o.numero}` : `Orden ${o.codigo}`} cerrar={cerrar}>
          <ul className="lista">
            <li><button className="renglon" onClick={() => { void compartir(linkCliente(o.token)); cerrar() }}><Link2 />Compartir el link del cliente</button></li>
            <li><a className="renglon" href={linkCliente(o.token)} target="_blank" rel="noopener"><ChevronRight />Ver lo que ve el cliente</a></li>
            <li><button className="renglon" onClick={() => { cerrar(); void descargarActa(o, fotos ?? [], controlLegible(q, o.ingreso), taller) }}><FileText />Descargar el acta en PDF</button></li>
            {!vencido && <li><button className="renglon" onClick={() => setPanel('editar')}><StickyNote />Corregir los datos</button></li>}
            {!vencido && manda && o.estado !== 'anulado' && <li><button className="renglon" style={{ color: 'var(--rojo)' }} onClick={() => setPanel('anular')}><X />Anular la orden</button></li>}
          </ul>
          <p className="chico suave">Creada por {o.creadaPorNombre} el {fechaLarga(milis(o.creadaEn))}. Código {o.codigo}.</p>
        </Hoja>
      )}
    </main>
  )
}

async function compartir(url: string) {
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ url })
    else { await navigator.clipboard.writeText(url); avisar('Link copiado') }
  } catch { /* la persona cerró el menú */ }
}

async function descargarActa(o: Orden, fotos: Foto[], control: [string, string][], taller: Parameters<typeof mensaje>[2]) {
  avisar('Armando el PDF…')
  try { const m = await import('../documentos/acta-app'); await m.actaDesdeApp(o, fotos, control, taller) } catch (e) {
    registrarError(e, 'acta'); avisar('No se pudo armar el PDF. Probá de nuevo con señal.', 'error')
  }
}

function ResumenIngreso({ o }: { o: Orden }) {
  const { taller, yo } = useTaller()
  const l = controlLegible({ taller, yo }, o.ingreso)
  if (!l.length && !o.ingreso.notas) return null
  return (
    <details className="resumen"><summary>Ver el control</summary>
      <dl>{l.map(([c, v]) => <div key={c}><dt className="suave">{c}</dt><dd className="fuerte">{v}</dd></div>)}</dl>
      {o.ingreso.notas && <p style={{ whiteSpace: 'pre-line' }}>{o.ingreso.notas}</p>}
      {o.ingreso.firma && <img src={o.ingreso.firma} alt={`Firma de ${o.ingreso.firmante}`} style={{ maxWidth: 220 }} />}
    </details>
  )
}

function CambiarEstado({ o, cerrar, elegir }: { o: Orden; cerrar: () => void; elegir: (e: Estado) => void }) {
  const { manda } = useTaller()
  const orden: Estado[] = ['recibido', 'presupuestado', 'aprobado', 'en_trabajo', 'espera_repuesto', 'listo', 'entregado', ...(manda ? ['anulado' as const] : [])]
  return (
    <Hoja titulo="¿En qué está?" cerrar={cerrar}>
      <ul className="lista borde">{orden.map((e) => <li key={e}><button className="renglon" disabled={e === o.estado} onClick={() => elegir(e)}><EstadoVer estado={e} />{e === o.estado && <span className="suave chico">Ahora</span>}</button></li>)}</ul>
    </Hoja>
  )
}

function Nota({ cerrar, guardar }: { cerrar: () => void; guardar: (t: string, dictado: boolean) => void }) {
  const [t, setT] = useState('')
  const [dictado, setDictado] = useState(false)
  return (
    <Hoja titulo="Anotar" cerrar={cerrar}>
      <TextoDictado autoFocus aria-label="Nota" rows={5} valor={t} poner={setT} alDictar={() => setDictado(true)} placeholder={sePuedeDictar ? 'Escribí o tocá el micrófono y contá' : 'Qué hiciste, qué encontraste'} />
      <button className="boton lleno grande" disabled={!t.trim()} onClick={() => { guardar(t, dictado); cerrar() }}>Guardar</button>
    </Hoja>
  )
}

function Responsable({ o, cerrar }: { o: Orden; cerrar: () => void }) {
  const { equipo, yo, taller } = useTaller()
  const elegir = (uid: string | null) => { asignar({ taller, yo }, o, equipo.find((m) => m.uid === uid) ?? null); cerrar() }
  return (
    <Hoja titulo="¿Quién se ocupa?" cerrar={cerrar}>
      {o.asignadaA !== yo.uid && <button className="boton lleno grande" onClick={() => elegir(yo.uid)}>La tomo yo</button>}
      <ul className="lista borde">
        {equipo.filter((m) => m.activo && m.uid !== yo.uid && !m.vendedor).map((m) => <li key={m.uid}><button className="renglon" onClick={() => elegir(m.uid)}>{m.nombre}{o.asignadaA === m.uid && <span className="suave chico">Ahora</span>}</button></li>)}
        {o.asignadaA && <li><button className="renglon suave" onClick={() => elegir(null)}>Nadie por ahora</button></li>}
      </ul>
    </Hoja>
  )
}

function Motivo({ titulo, texto, sugeridos, boton, peligro, hacer, cerrar }: { titulo: string; texto: string; sugeridos: string[]; boton: string; peligro?: boolean; hacer: (m: string) => void; cerrar: () => void }) {
  const [m, setM] = useState('')
  return (
    <Hoja titulo={titulo} cerrar={cerrar}>
      <p>{texto}</p>
      <Opciones rotulo="Motivos comunes" elegido={m} alElegir={setM} valores={sugeridos.map((s) => ({ valor: s, texto: s }))} />
      <Campo rotulo="Motivo"><input className="entrada" maxLength={200} value={m} onChange={(e) => setM(e.target.value)} /></Campo>
      <button className={`boton grande ${peligro ? 'peligro' : 'lleno'}`} disabled={!m.trim()} onClick={() => { hacer(m.trim()); cerrar() }}>{boton}</button>
    </Hoja>
  )
}

function EditarDatos({ o, cerrar }: { o: Orden; cerrar: () => void }) {
  const { taller, yo } = useTaller()
  const r = RUBROS[taller.rubro]
  const [d, setD] = useState({ nombre: o.cliente.nombre, telefono: verTelefono(o.cliente.telefono), marca: o.equipo.marca, modelo: o.equipo.modelo, serie: o.equipo.serie, detalle: o.detalle, prometida: o.prometida ?? '' })
  const [mal, setMal] = useState<string | null>(null)
  const poner = (c: Partial<typeof d>) => setD({ ...d, ...c })
  const guardar = () => {
    const t = telefono(d.telefono, caracteristica(taller.telefono)) ?? ''
    if (d.telefono.trim() && !t) { setMal('El teléfono está incompleto.'); return }
    const equipo = { ...o.equipo, marca: d.marca.trim(), modelo: d.modelo.trim(), serie: d.serie.toUpperCase().replace(/[^A-Z0-9]/g, '') }
    const que = [d.nombre.trim() !== o.cliente.nombre && 'el nombre', t !== o.cliente.telefono && 'el teléfono', (equipo.marca !== o.equipo.marca || equipo.modelo !== o.equipo.modelo) && 'el modelo',
      equipo.serie !== o.equipo.serie && r.serie.toLowerCase(), d.detalle.trim() !== o.detalle && 'el detalle', d.prometida !== (o.prometida ?? '') && 'la fecha prometida'].filter(Boolean)
    if (que.length) {
      editar({ taller, yo }, o, {
        'cliente.nombre': d.nombre.trim(), 'cliente.telefono': t, 'equipo.marca': equipo.marca, 'equipo.modelo': equipo.modelo, 'equipo.serie': equipo.serie, detalle: d.detalle.trim(), prometida: d.prometida || null,
      }, `Corrigió ${que.join(', ')}`, { cliente: d.nombre.trim(), equipo: tituloEquipo(equipo), serie: verSerie(equipo.serie, taller.rubro), fallas: [...o.fallas, d.detalle.trim()].filter(Boolean).join(' · ') })
    }
    cerrar()
  }
  return (
    <Hoja titulo="Corregir los datos" cerrar={cerrar}>
      <Campo rotulo="Nombre"><input className="entrada" maxLength={80} value={d.nombre} onChange={(e) => poner({ nombre: e.target.value })} /></Campo>
      <Campo rotulo="Teléfono" mal={mal}><input className="entrada num" type="tel" inputMode="tel" value={d.telefono} onChange={(e) => poner({ telefono: e.target.value })} /></Campo>
      <div className="dos"><Campo rotulo="Marca"><input className="entrada" maxLength={40} value={d.marca} onChange={(e) => poner({ marca: e.target.value })} /></Campo><Campo rotulo="Modelo"><input className="entrada" maxLength={60} value={d.modelo} onChange={(e) => poner({ modelo: e.target.value })} /></Campo></div>
      <Campo rotulo={r.serie}><input className="entrada serie num" maxLength={20} value={d.serie} onChange={(e) => poner({ serie: e.target.value })} /></Campo>
      <Campo rotulo="Qué le pasa"><textarea className="entrada" rows={3} value={d.detalle} onChange={(e) => poner({ detalle: e.target.value })} /></Campo>
      <Campo rotulo="Prometido para"><input className="entrada" type="date" value={d.prometida} onChange={(e) => poner({ prometida: e.target.value })} /></Campo>
      <button className="boton lleno grande" disabled={!d.nombre.trim()} onClick={guardar}>Guardar</button>
    </Hoja>
  )
}

type Entrada = { id: string; en: number; quien: string; texto: string; fotos: Foto[]; tipo: string }
function Historial({ eventos, fotos, abrir }: { eventos: Evento[] | null; fotos: Foto[] | null; abrir: (id: string) => void }) {
  const lista = useMemo(() => {
    const l: Entrada[] = (eventos ?? []).map((e) => ({ id: e.id, en: milis(e.en), quien: e.porNombre, texto: e.texto, fotos: [], tipo: e.tipo }))
    // Las fotos seguidas de una misma persona van juntas.
    let g: Entrada | null = null
    for (const f of fotos ?? []) {
      const en = milis(f.en)
      if (g && g.quien === f.porNombre && g.tipo === f.etapa && en - g.en < 10 * 60000) { g.fotos.push(f); g.texto = `Sacó ${g.fotos.length} fotos`; continue }
      g = { id: f.id, en, quien: f.porNombre, texto: 'Sacó una foto', fotos: [f], tipo: f.etapa }
      l.push(g)
    }
    return l.sort((a, b) => b.en - a.en)
  }, [eventos, fotos])
  if (!eventos) return null
  return (
    <section className="pila" aria-labelledby="historial">
      <h2 id="historial">Historial</h2>
      <ol className="historial">
        {lista.map((e) => (
          <li key={e.id} className={`t-${e.tipo}`}>
            <p className="chico suave num"><span className="fuerte" style={{ color: 'var(--tinta)' }}>{e.quien}</span> · {cuando(e.en)}</p>
            <p style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{e.texto}</p>
            {e.fotos.length > 0 && e.tipo !== 'ingreso' && <Miniaturas fotos={e.fotos} abrir={abrir} />}
          </li>
        ))}
      </ol>
    </section>
  )
}
