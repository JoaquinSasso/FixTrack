import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Camera, History, X } from 'lucide-react'
import { collection, doc, getDoc, getDocFromCache, getDocs, limit, query, where, type DocumentReference } from 'firebase/firestore'
import { db } from '../datos/firebase'
import { useTaller } from '../datos/sesion'
import { useOrdenes } from '../datos/vivo'
import { crearOrden, idEquipo, milis, ordenesDe, sellarIngreso } from '../datos/ordenes'
import { guardarFoto, prepararFoto, type FotoLista } from '../datos/fotos'
import { avisar, registrarError } from '../datos/avisador'
import { Campo, Encabezado, Opciones } from '../ui/piezas'
import { TextoDictado } from '../ui/Dictado'
import { Camara } from '../ui/Camara'
import { RUBROS } from '../dominio/rubros'
import { ESTADOS } from '../dominio/estados'
import { caracteristica, dia, fecha, limpiarSerie, sinTildes, telefono, tituloEquipo, verSerie, verTelefono } from '../dominio/texto'
import type { Cliente, Equipo, Orden } from '../dominio/tipos'

interface Borrador {
  telefono: string; nombre: string; dni: string; serie: string; tipo: string; marca: string; modelo: string; anio: string; km: string
  fallas: string[]; detalle: string; asignadaA: string; prometida: string; equipoId: string
}
const VACIO: Borrador = { telefono: '', nombre: '', dni: '', serie: '', tipo: '', marca: '', modelo: '', anio: '', km: '', fallas: [], detalle: '', asignadaA: '', prometida: '', equipoId: '' }
const CLAVE = 'borrador-orden'
const leerBorrador = (): Borrador => { try { return { ...VACIO, ...JSON.parse(sessionStorage.getItem(CLAVE) ?? '{}') } } catch { return VACIO } }

async function rapido<T>(r: DocumentReference): Promise<T | null> {
  const d = await getDocFromCache(r).catch(() => (navigator.onLine ? getDoc(r) : null))
  return d?.exists() ? (d.data() as T) : null
}

export function NuevaOrden() {
  const { taller, yo, equipo, tid, vencido } = useTaller()
  const { ordenes } = useOrdenes()
  const ir = useNavigate()
  const [q] = useSearchParams()
  const r = RUBROS[taller.rubro]
  const area = caracteristica(taller.telefono)
  const [b, setB] = useState<Borrador>(() => (q.size ? VACIO : leerBorrador()))
  const [fotos, setFotos] = useState<{ lugar: string; f: FotoLista }[]>([])
  const [preparando, setPreparando] = useState(0)
  const [camara, setCamara] = useState(false)
  const [mas, setMas] = useState(false)
  const [mal, setMal] = useState<{ telefono?: string; nombre?: string; que?: string }>({})
  const [cliente, setCliente] = useState<Cliente | null>(null)
  const [conocido, setConocido] = useState<{ equipo: Equipo; ordenes: Orden[] } | null>(null)
  const [suyos, setSuyos] = useState<Equipo[]>([])
  const [garantia, setGarantia] = useState<string | null>(null)
  const inicio = useRef(Date.now())
  const poner = (c: Partial<Borrador>) => setB((x) => ({ ...x, ...c }))
  const serie = limpiarSerie(b.serie)
  const tel = telefono(b.telefono, area)

  useEffect(() => { sessionStorage.setItem(CLAVE, JSON.stringify(b)) }, [b])
  useEffect(() => { if (vencido) ir('/', { replace: true }) }, [vencido, ir])

  // Llegar con el cliente o el vehículo ya elegido desde su ficha.
  useEffect(() => {
    const eid = q.get('equipo'); const cid = q.get('cliente')
    void (async () => {
      const e = eid ? await rapido<Equipo>(doc(db, 'talleres', tid, 'equipos', eid)) : null
      const c = e?.clienteId || cid ? await rapido<Cliente>(doc(db, 'talleres', tid, 'clientes', e?.clienteId ?? cid!)) : null
      if (e || c) poner({ ...(c ? { telefono: verTelefono(c.telefono), nombre: c.nombre } : {}), ...(e ? { serie: e.serie, tipo: e.tipo, marca: e.marca, modelo: e.modelo, anio: e.anio ?? '', equipoId: eid! } : {}) })
      if (q.get('garantia')) setGarantia(q.get('garantia'))
    })().catch((e) => registrarError(e, 'precarga'))
  }, [q, tid])

  // El teléfono reconoce al cliente y trae lo que ya dejó antes.
  useEffect(() => {
    setCliente(null); setSuyos([])
    if (!tel) return
    let vivo = true
    void (async () => {
      const c = await rapido<Cliente>(doc(db, 'talleres', tid, 'clientes', tel))
      if (!vivo || !c) return
      setCliente({ ...c, id: tel })
      setB((x) => (x.nombre ? x : { ...x, nombre: c.nombre, dni: c.dni ?? '' }))
      const l = await getDocs(query(collection(db, 'talleres', tid, 'equipos'), where('clienteId', '==', tel), limit(6)))
      if (vivo) setSuyos(l.docs.map((d) => ({ ...d.data(), id: d.id }) as Equipo))
    })().catch(() => {})
    return () => { vivo = false }
  }, [tel, tid])

  // La patente o el IMEI trae el historial.
  useEffect(() => {
    setConocido(null)
    if (serie.length < 6) return
    let vivo = true
    const t = setTimeout(async () => {
      try {
        const e = await rapido<Equipo>(doc(db, 'talleres', tid, 'equipos', idEquipo(serie)))
        if (!vivo || !e) return
        const l = await ordenesDe(tid, 'equipo.id', idEquipo(serie)).catch(() => [])
        if (!vivo) return
        setConocido({ equipo: e, ordenes: l })
        setB((x) => ({ ...x, tipo: x.tipo || e.tipo, marca: x.marca || e.marca, modelo: x.modelo || e.modelo, anio: x.anio || (e.anio ?? '') }))
        if (e.clienteId) {
          const c = await rapido<Cliente>(doc(db, 'talleres', tid, 'clientes', e.clienteId))
          if (vivo && c) setB((x) => (x.telefono ? x : { ...x, telefono: verTelefono(c.telefono), nombre: x.nombre || c.nombre }))
        }
      } catch (e) { registrarError(e, 'buscar equipo') }
    }, 300)
    return () => { vivo = false; clearTimeout(t) }
  }, [serie, tid])

  const yaAdentro = serie.length >= 5 ? ordenes?.find((o) => o.equipo.serie === serie) : undefined
  const entregadas = conocido?.ordenes.filter((o) => o.estado === 'entregado') ?? []
  const marcas = useMemo(() => {
    const m = sinTildes(b.marca)
    return m && !r.marcas.some((x) => sinTildes(x) === m) ? r.marcas.filter((x) => sinTildes(x).startsWith(m)).slice(0, 4) : []
  }, [b.marca, r])

  const sacar = async (lugar: string, archivo: Blob) => {
    setPreparando((n) => n + 1)
    try { const f = await prepararFoto(archivo); setFotos((l) => [...l, { lugar, f }]) } catch (e) {
      registrarError(e, 'preparar foto'); avisar('Esa foto no se pudo leer. Sacala de nuevo.', 'error')
    } finally { setPreparando((n) => n - 1) }
  }

  const guardar = (e: FormEvent) => {
    e.preventDefault()
    const m: typeof mal = {}
    if (b.telefono.trim() && !tel) m.telefono = 'El teléfono está incompleto. Revisalo o dejalo vacío.'
    if (!b.nombre.trim()) m.nombre = 'Falta el nombre.'
    if (!b.marca.trim() && !b.modelo.trim() && !serie) m.que = `Anotá la marca o ${taller.rubro === 'mecanica' ? 'la patente' : 'el modelo'}.`
    setMal(m)
    if (Object.keys(m).length) {
      requestAnimationFrame(() => document.querySelector('.mal')?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
      return
    }
    const o = crearOrden({ taller, yo }, {
      ...b, telefono: tel ?? '', serie, asignadaA: equipo.find((x) => x.uid === b.asignadaA) ?? null, garantiaDe: garantia,
      segundos: Math.min(1800, Math.round((Date.now() - inicio.current) / 1000)),
    })
    const guardadas = fotos.map((x, i) => guardarFoto({ taller, yo }, o, x.f, 'ingreso', x.lugar, i === 0))
    // Sin control no hay nada que completar: las fotos quedan fijas y el cliente ya las ve.
    if (o.sinControl && guardadas.length) sellarIngreso({ taller, yo }, o, o.ingreso, guardadas, true)
    sessionStorage.removeItem(CLAVE)
    ir(`/orden/${o.id}`, { replace: true })
    if (!o.sinControl) ir(`/orden/${o.id}/ingreso?nueva=1`)
  }

  const campoSerie = (
    <Campo rotulo={r.serie}>
      <input className="entrada serie num" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} maxLength={20} inputMode={taller.rubro === 'celulares' ? 'numeric' : 'text'}
        placeholder={r.ejemploSerie} value={b.serie} onChange={(e) => poner({ serie: e.target.value })} onBlur={() => poner({ serie: verSerie(b.serie, taller.rubro) })} />
    </Campo>
  )

  return (
    <main className="pagina">
      <Encabezado titulo="Nueva orden" volver="/">
        {(b.nombre || b.serie || b.telefono) && <button className="boton limpio" type="button" onClick={() => { setB(VACIO); setFotos([]); setGarantia(null) }}>Vaciar</button>}
      </Encabezado>
      <form className="pila" style={{ gap: 22 }} onSubmit={guardar} noValidate>
        <section className="pila" aria-label="Cliente">
          <Campo rotulo="Teléfono del cliente" mal={mal.telefono} ayuda={cliente ? `Ya es cliente: ${cliente.nombre}` : undefined}>
            <input className="entrada num" type="tel" inputMode="tel" autoComplete="off" autoFocus={!q.size} placeholder={`${area} …`} value={b.telefono} onChange={(e) => poner({ telefono: e.target.value })} />
          </Campo>
          <Campo rotulo="Nombre" mal={mal.nombre}>
            <input className="entrada" autoComplete="off" autoCapitalize="words" maxLength={80} value={b.nombre} onChange={(e) => poner({ nombre: e.target.value })} />
          </Campo>
          {suyos.length > 0 && !serie && !b.modelo && (
            <div className="pila junta"><span className="rotulo">Ya trajo</span>
              <div className="opciones">{suyos.map((e) => <button type="button" key={e.id} className="opcion" onClick={() => poner({ serie: e.serie, tipo: e.tipo, marca: e.marca, modelo: e.modelo, anio: e.anio ?? '', equipoId: e.id })}>{tituloEquipo(e)}{e.serie && ` · ${verSerie(e.serie, taller.rubro)}`}</button>)}</div>
            </div>
          )}
        </section>

        <section className="pila" aria-label={r.equipo}>
          {taller.rubro === 'mecanica' && campoSerie}
          {yaAdentro && <div className="aviso ambar"><p>{tituloEquipo(yaAdentro.equipo)} ya tiene una orden abierta ({ESTADOS[yaAdentro.estado].nombre.toLowerCase()}).</p><button type="button" className="boton" onClick={() => ir(`/orden/${yaAdentro.id}`)}>Ver esa orden</button></div>}
          {entregadas.length > 0 && !yaAdentro && (
            <div className="aviso azul">
              <p><History size={18} style={{ verticalAlign: '-3px' }} /> Ya vino {entregadas.length === 1 ? 'una vez' : `${entregadas.length} veces`}. La última, el {fecha(milis(entregadas[0].creadaEn))}: {[...entregadas[0].fallas, entregadas[0].detalle].filter(Boolean).join(', ') || 'sin detalle'}.</p>
              <label className="fila" style={{ minHeight: 40 }}><input type="checkbox" className="tilde" checked={garantia === entregadas[0].id} onChange={(e) => setGarantia(e.target.checked ? entregadas[0].id : null)} />Vuelve por garantía</label>
            </div>
          )}
          {taller.rubro === 'celulares' && <Opciones rotulo="Tipo" elegido={b.tipo} alElegir={(t) => poner({ tipo: b.tipo === t ? '' : t })} valores={r.tipos.map((t) => ({ valor: t, texto: t }))} />}
          <div className="dos">
            <Campo rotulo="Marca" mal={mal.que}><input className="entrada" autoComplete="off" autoCapitalize="words" maxLength={40} value={b.marca} onChange={(e) => poner({ marca: e.target.value })} /></Campo>
            <Campo rotulo="Modelo"><input className="entrada" autoComplete="off" maxLength={60} placeholder={r.ejemploModelo} value={b.modelo} onChange={(e) => poner({ modelo: e.target.value })} /></Campo>
          </div>
          {marcas.length > 0 && <div className="opciones">{marcas.map((m) => <button type="button" key={m} className="opcion" onClick={() => poner({ marca: m })}>{m}</button>)}</div>}
        </section>

        <section className="pila" aria-labelledby="que-pasa">
          <h2 id="que-pasa">¿Qué le pasa?</h2>
          <Opciones rotulo="Fallas comunes" elegido={b.fallas} alElegir={(f) => poner({ fallas: b.fallas.includes(f) ? b.fallas.filter((x) => x !== f) : [...b.fallas, f] })} valores={r.fallas.map((f) => ({ valor: f, texto: f }))} />
          <TextoDictado aria-label="Detalle" placeholder="Contá el detalle o dictalo" rows={3} valor={b.detalle} poner={(t) => poner({ detalle: t })} />
        </section>

        <section className="pila" aria-labelledby="fotos-ingreso">
          <div><h2 id="fotos-ingreso">Fotos de cómo entró</h2><p className="suave chico">Sirven si después hay un reclamo.</p></div>
          <div className="grilla-fotos">
            {fotos.map((x, i) => (
              <div key={`${x.f.huella}${i}`} className="miniatura"><img src={x.f.mini} alt={x.lugar} /><span>{x.lugar}</span>
                <button type="button" aria-label={`Quitar foto: ${x.lugar}`} onClick={() => setFotos((l) => l.filter((_, j) => j !== i))}><X size={18} /></button></div>
            ))}
            <button type="button" className="sumar-foto" onClick={() => setCamara(true)}><Camera size={28} />{preparando ? 'Guardando…' : fotos.length ? 'Más fotos' : 'Sacar fotos'}</button>
          </div>
        </section>

        {mas ? (
          <section className="pila" aria-label="Más datos">
            {equipo.length > 1 && <Campo rotulo="Responsable"><select className="entrada" value={b.asignadaA} onChange={(e) => poner({ asignadaA: e.target.value })}><option value="">Lo decidimos después</option>{equipo.filter((m) => m.activo && !m.vendedor).map((m) => <option key={m.uid} value={m.uid}>{m.uid === yo.uid ? `${m.nombre} (yo)` : m.nombre}</option>)}</select></Campo>}
            {taller.rubro === 'celulares' && campoSerie}
            <Campo rotulo="Prometido para"><input className="entrada" type="date" min={dia(Date.now())} value={b.prometida} onChange={(e) => poner({ prometida: e.target.value })} /></Campo>
            <div className="dos">
              {r.kilometros && <Campo rotulo="Kilómetros"><input className="entrada num" inputMode="numeric" maxLength={7} value={b.km} onChange={(e) => poner({ km: e.target.value.replace(/\D/g, '') })} /></Campo>}
              {r.kilometros && <Campo rotulo="Año"><input className="entrada num" inputMode="numeric" maxLength={4} value={b.anio} onChange={(e) => poner({ anio: e.target.value.replace(/\D/g, '') })} /></Campo>}
            </div>
            <Campo rotulo="DNI (opcional)"><input className="entrada num" inputMode="numeric" maxLength={11} autoComplete="off" value={b.dni} onChange={(e) => poner({ dni: e.target.value.replace(/\D/g, '') })} /></Campo>
          </section>
        ) : <button type="button" className="boton limpio" style={{ alignSelf: 'flex-start' }} onClick={() => setMas(true)}>Agregar {r.kilometros ? 'responsable, kilómetros, fecha o DNI' : 'responsable, IMEI, fecha o DNI'}</button>}

        <div className="pie"><button className="boton lleno grande" disabled={preparando > 0}>Guardar orden</button></div>
      </form>
      {camara && <Camara lugares={r.fotos} hechas={fotos.map((f) => f.lugar)} cerrar={() => setCamara(false)} alSacar={(t) => void sacar(t.lugar, t.archivo)} />}
    </main>
  )

}
