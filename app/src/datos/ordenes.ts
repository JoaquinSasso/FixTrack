import { useEffect, useState } from 'react'
import {
  Timestamp, arrayUnion, collection, doc, getDocs, increment, limit, onSnapshot, orderBy, query, runTransaction, serverTimestamp,
  updateDoc, where, writeBatch, type WriteBatch,
} from 'firebase/firestore'
import { auth, db } from './firebase'
import { guardar, registrarError } from './avisador'
import { contar } from './metricas'
import { ESTADOS, abierta } from '../dominio/estados'
import { RUBROS } from '../dominio/rubros'
import { AVISOS } from '../dominio/mensajes'
import { codigoCorto, limpiarSerie, secreto, sinTildes, tituloEquipo, verSerie } from '../dominio/texto'
import type {
  Aviso, Dinero, Estado, Evento, Foto, Ingreso, Miembro, Orden, ProximoService, Publico, Respuesta, Taller, TipoEvento, VersionPresupuesto,
} from '../dominio/tipos'

export interface Quien { taller: Taller; yo: Miembro }

export const refOrden = (tid: string, oid: string) => doc(db, 'talleres', tid, 'ordenes', oid)
export const refPublico = (token: string) => doc(db, 'publico', token)
export const comoOrden = (id: string, d: object) => ({ id, ...d }) as Orden
export const milis = (s: Timestamp | null | undefined, si = Date.now()) => s?.toMillis() ?? si

export function evento(lote: WriteBatch, q: Quien, oid: string, tipo: TipoEvento, texto: string, extra: Partial<Evento> = {}, id?: string) {
  const col = collection(db, 'talleres', q.taller.id, 'ordenes', oid, 'eventos')
  const ref = id ? doc(col, id) : doc(col)
  lote.set(ref, {
    tipo, texto, por: auth.currentUser!.uid, porNombre: q.yo.nombre, en: serverTimestamp(), enTelefono: Date.now(), ...extra,
  })
  return ref
}

// ---------- Alta ----------
export interface NuevaOrden {
  telefono: string
  nombre: string
  dni?: string
  equipoId?: string
  tipo: string
  marca: string
  modelo: string
  serie: string
  anio?: string
  km?: string
  fallas: string[]
  detalle: string
  asignadaA: Miembro | null
  prometida?: string
  garantiaDe?: string | null
  segundos: number
}

const idCliente = (n: NuevaOrden) => n.telefono || `sin_${sinTildes(n.nombre).replace(/\W+/g, '_')}_${codigoCorto()}`
/** La patente o el IMEI identifican al equipo: dos técnicos sin señal cargan el mismo. */
export const idEquipo = (serie: string) => `s_${limpiarSerie(serie)}`

export function datosPublicos(q: Quien, o: Orden): Omit<Publico, 'actualizado'> {
  const t = q.taller
  return {
    tid: t.id, oid: o.id, vence: t.plan.tipo === 'demo' ? Timestamp.fromMillis(t.plan.hasta.toMillis() + 30 * 864e5) : null,
    taller: { nombre: t.nombre, telefono: t.telefono, direccion: t.direccion ?? '', rubro: t.rubro },
    numero: o.numero, codigo: o.codigo, equipo: tituloEquipo(o.equipo), serie: verSerie(o.equipo.serie, t.rubro),
    cliente: o.cliente.nombre, fallas: [...o.fallas, o.detalle].filter(Boolean).join(' · '),
    estado: o.estado, pasos: [{ estado: 'recibido', en: Date.now() }],
    ingreso: { selladoEn: null, control: [], notas: '', fotos: [] }, entrega: [], presupuesto: null,
    condiciones: t.condiciones || RUBROS[t.rubro].condiciones,
    ...(o.sinControl ? { sinControl: true } : {}),
  }
}

export function crearOrden(q: Quien, n: NuevaOrden): Orden {
  const tid = q.taller.id
  const lote = writeBatch(db)
  const ref = doc(collection(db, 'talleres', tid, 'ordenes'))
  const cid = idCliente(n)
  const eid = n.serie ? idEquipo(n.serie) : n.equipoId || doc(collection(db, 'x')).id
  const cliente = { id: cid, nombre: n.nombre.trim(), telefono: n.telefono }
  const equipo = { id: eid, tipo: n.tipo, marca: n.marca.trim(), modelo: n.modelo.trim(), serie: limpiarSerie(n.serie), anio: n.anio ?? '' }
  const datos: Omit<Orden, 'id'> = {
    numero: null, codigo: codigoCorto(), estado: 'recibido', estadoEn: null, abierta: true, cerradaEn: null,
    creadaEn: null, creadaPor: auth.currentUser!.uid, creadaPorNombre: q.yo.nombre,
    asignadaA: n.asignadaA?.uid ?? null, asignadaNombre: n.asignadaA?.nombre ?? '',
    cliente, equipo, fallas: n.fallas, detalle: n.detalle.trim(), prometida: n.prometida || null,
    ingreso: { control: {}, km: n.km ?? '', notas: '', selladoEn: null },
    conforme: null, presupuesto: { estado: 'no', version: 0, en: null }, aviso: 'recibido', token: secreto(),
    garantiaDe: n.garantiaDe ?? null, fotos: 0,
    ...(q.taller.ajustes?.sinControl ? { sinControl: true } : {}),
  }
  lote.set(ref, { ...datos, creadaEn: serverTimestamp(), estadoEn: serverTimestamp() })
  lote.set(doc(db, 'talleres', tid, 'clientes', cid), {
    id: cid, nombre: cliente.nombre, buscar: sinTildes(cliente.nombre), telefono: n.telefono,
    ...(n.dni ? { dni: n.dni } : {}), actualizado: serverTimestamp(),
  }, { merge: true })
  lote.set(doc(db, 'talleres', tid, 'equipos', eid), {
    ...equipo, clienteId: cid, clienteNombre: cliente.nombre, ...(n.km ? { km: Number(n.km) } : {}), actualizado: serverTimestamp(),
  }, { merge: true })
  const orden = comoOrden(ref.id, datos)
  lote.set(refPublico(datos.token), { ...datosPublicos(q, orden), actualizado: serverTimestamp() })
  const testigo = evento(lote, q, ref.id, 'creada', n.garantiaDe ? 'Ingresó por garantía' : 'Recibió el equipo')
  contar(tid, { creadas: 1, segundosAlta: n.segundos, ...(n.garantiaDe ? { garantias: 1 } : {}) }, lote)
  guardar(lote.commit(), 'crear orden', 'No se pudo guardar la orden.', testigo)
  return orden
}

/**
 * El número definitivo sale de un contador en el servidor, así que se asigna
 * cuando hay señal. Mientras tanto la orden se nombra con su código corto.
 */
const numerando = new Set<string>()
export async function numerar(tid: string, o: Orden) {
  if (numerando.has(o.id)) return
  numerando.add(o.id)
  try {
    await runTransaction(db, async (t) => {
      const rc = doc(db, 'talleres', tid, 'contadores', 'ordenes')
      const [c, d] = [await t.get(rc), await t.get(refOrden(tid, o.id))]
      if (!d.exists() || d.data().numero != null) return
      const n = ((c.data()?.ultimo as number | undefined) ?? 0) + 1
      t.set(rc, { ultimo: n })
      t.update(refOrden(tid, o.id), { numero: n })
      t.update(refPublico(o.token), { numero: n })
    })
  } catch (e) {
    const codigo = (e as { code?: string }).code
    if (codigo !== 'unavailable' && codigo !== 'permission-denied' && codigo !== 'aborted' && codigo !== 'failed-precondition') registrarError(e, 'numerar')
  } finally {
    setTimeout(() => numerando.delete(o.id), 5000)
  }
}

// ---------- Cambios ----------
const AVISO_DE: Partial<Record<Estado, Aviso>> = { listo: 'listo', espera_repuesto: 'demora', entregado: 'entregado' }

export function ponerEstado(lote: WriteBatch, q: Quien, o: Orden, estado: Estado, extra: Record<string, unknown> = {}, publico: Record<string, unknown> = {}) {
  const sigue = abierta(estado)
  lote.update(refOrden(q.taller.id, o.id), {
    estado, estadoEn: serverTimestamp(), abierta: sigue, cerradaEn: sigue ? null : serverTimestamp(),
    aviso: AVISO_DE[estado] ?? (estado === o.estado ? o.aviso : null), ...extra,
  })
  lote.update(refPublico(o.token), {
    estado, pasos: arrayUnion({ estado, en: Date.now() }), actualizado: serverTimestamp(), ...publico,
  })
}

export function cambiarEstado(q: Quien, o: Orden, estado: Estado, texto?: string) {
  const lote = writeBatch(db)
  ponerEstado(lote, q, o, estado)
  const testigo = evento(lote, q, o.id, 'estado', texto ?? ESTADOS[estado].nombre)
  guardar(lote.commit(), 'cambiar estado', undefined, testigo)
}

export function anular(q: Quien, o: Orden, motivo: string) {
  const lote = writeBatch(db)
  ponerEstado(lote, q, o, 'anulado', { motivoAnulada: motivo })
  const testigo = evento(lote, q, o.id, 'estado', `Anuló la orden: ${motivo}`)
  contar(q.taller.id, { anuladas: 1 }, lote)
  guardar(lote.commit(), 'anular', undefined, testigo)
}

export function anotar(q: Quien, o: Orden, texto: string, dictado = false) {
  const lote = writeBatch(db)
  const testigo = evento(lote, q, o.id, 'nota', texto.trim().slice(0, 4000))
  contar(q.taller.id, { notas: 1, ...(dictado ? { dictados: 1 } : {}) }, lote)
  guardar(lote.commit(), 'nota', 'No se pudo guardar la nota.', testigo)
}

/** Cambia solo los campos indicados: dos personas pueden editar cosas distintas a la vez. */
export function editar(q: Quien, o: Orden, cambios: Record<string, unknown>, texto: string, publico?: Record<string, unknown>, tipo: TipoEvento = 'dato') {
  const lote = writeBatch(db)
  lote.update(refOrden(q.taller.id, o.id), cambios)
  if (publico) lote.update(refPublico(o.token), { ...publico, actualizado: serverTimestamp() })
  const testigo = evento(lote, q, o.id, tipo, texto)
  guardar(lote.commit(), 'editar orden', undefined, testigo)
}

export function asignar(q: Quien, o: Orden, m: Miembro | null) {
  editar(q, o, { asignadaA: m?.uid ?? null, asignadaNombre: m?.nombre ?? '' },
    !m ? 'Quedó sin responsable' : m.uid === q.yo.uid ? 'Tomó la orden' : `Se la pasó a ${m.nombre}`, undefined, 'asignacion')
}

export function marcarAvisado(q: Quien, o: Orden, aviso: Aviso) {
  const lote = writeBatch(db)
  if (o.aviso === aviso) lote.update(refOrden(q.taller.id, o.id), { aviso: null })
  const testigo = evento(lote, q, o.id, 'aviso', `Avisó al cliente por WhatsApp: ${AVISOS[aviso].nombre.toLowerCase()}`)
  contar(q.taller.id, { avisos: 1 }, lote)
  guardar(lote.commit(), 'aviso', undefined, testigo)
}

// ---------- Ingreso ----------
export function controlLegible(q: Quien, ingreso: Ingreso): [string, string][] {
  const r: [string, string][] = []
  if (ingreso.km) r.push(['Kilómetros', Number(ingreso.km).toLocaleString('es-AR')])
  if (ingreso.combustible != null) r.push(['Combustible', ['Reserva', '1/4', '1/2', '3/4', 'Lleno'][ingreso.combustible]])
  for (const c of RUBROS[q.taller.rubro].control) {
    const v = ingreso.control[c.id]
    if (v === true) r.push([c.texto, 'Sí'])
    else if (v === false) r.push([c.texto, 'No'])
    else if (typeof v === 'string' && v.trim()) r.push([c.texto, v.trim()])
  }
  return r
}

type FotoSellada = Pick<Foto, 'id' | 'etapa' | 'lugar' | 'nota' | 'marcas'>
export function sellarIngreso(q: Quien, o: Orden, ingreso: Ingreso, fotos: FotoSellada[], sinControl = false) {
  const lote = writeBatch(db)
  const final = { ...ingreso, selladoEn: serverTimestamp(), selladoPor: q.yo.nombre }
  lote.update(refOrden(q.taller.id, o.id), {
    ingreso: final, sinControl,
  })
  lote.update(refPublico(o.token), {
    ingreso: {
      selladoEn: serverTimestamp(), control: controlLegible(q, ingreso).map(([c, v]) => ({ c, v })), notas: ingreso.notas,
      fotos: fotos.filter((f) => f.etapa === 'ingreso').map((f) => ({ id: f.id, lugar: f.lugar, nota: f.nota, marcas: f.marcas })),
    },
    sinControl, actualizado: serverTimestamp(),
  })
  const testigo = evento(lote, q, o.id, 'sello', sinControl ? 'Dejó fijas las fotos del ingreso, sin hacer el control' : 'Cerró el ingreso')
  guardar(lote.commit(), 'sellar ingreso', 'No se pudo cerrar el ingreso.', testigo)
}

/** Sin fotos, el control se puede hacer más tarde. Con fotos, quedan fijas para que sirvan de respaldo. */
export function saltearControl(q: Quien, o: Orden, ingreso: Ingreso, fotos: Foto[]) {
  if (fotos.some((f) => f.etapa === 'ingreso')) { sellarIngreso(q, o, ingreso, fotos, true); return }
  const lote = writeBatch(db)
  lote.update(refOrden(q.taller.id, o.id), { sinControl: true, ingreso: { ...ingreso, selladoEn: null } })
  lote.update(refPublico(o.token), { sinControl: true, actualizado: serverTimestamp() })
  const testigo = evento(lote, q, o.id, 'sello', 'Siguió sin hacer el control de ingreso')
  guardar(lote.commit(), 'saltear control', undefined, testigo)
}

/** El cliente lo dijo en el mostrador. No toca su link: desde ahí puede confirmarlo o hacer una observación. */
export function aceptoEnTaller(q: Quien, o: Orden) {
  const lote = writeBatch(db)
  lote.update(refOrden(q.taller.id, o.id), { conforme: { valor: 'conforme', nombre: o.cliente.nombre, texto: '', en: serverTimestamp(), anotadoPor: q.yo.nombre } })
  const testigo = evento(lote, q, o.id, 'sello', `Anotó que ${o.cliente.nombre} vio el ingreso en el taller y estuvo de acuerdo`)
  guardar(lote.commit(), 'conforme en el taller', undefined, testigo)
}

// ---------- Presupuesto y cobro ----------
export const refDinero = (tid: string, oid: string, id = 'actual') => doc(db, 'talleres', tid, 'ordenes', oid, 'dinero', id)
export const totalItems = (items: Dinero['items']) => items.reduce((a, i) => a + i.cantidad * i.precio, 0)

export function guardarDinero(q: Quien, o: Orden, d: Partial<Dinero>) {
  const lote = writeBatch(db)
  lote.set(refDinero(q.taller.id, o.id), d, { merge: true })
  guardar(lote.commit(), 'dinero', 'No se pudo guardar el presupuesto.')
}

export function enviarPresupuesto(q: Quien, o: Orden, d: Dinero) {
  const version = o.presupuesto.version + 1
  const lote = writeBatch(db)
  lote.set(refDinero(q.taller.id, o.id), d, { merge: true })
  lote.set(refDinero(q.taller.id, o.id, `v${version}`), { ...d, en: serverTimestamp(), por: q.yo.nombre })
  ponerEstado(lote, q, o, 'presupuestado',
    { presupuesto: { estado: 'enviado', version, en: serverTimestamp() }, aviso: 'presupuesto' },
    { presupuesto: { version, estado: 'enviado', items: d.items, total: d.total, nota: d.nota, enviado: Date.now() } })
  const testigo = evento(lote, q, o.id, 'presupuesto', version === 1 ? 'Hizo el presupuesto' : `Cambió el presupuesto (versión ${version})`)
  contar(q.taller.id, { presupuestos: 1 }, lote)
  guardar(lote.commit(), 'presupuesto', 'No se pudo enviar el presupuesto.', testigo)
}

/** Cuando el cliente contesta en persona o por teléfono. */
export function decidirPresupuesto(q: Quien, o: Orden, aprobado: boolean, motivo = '') {
  const lote = writeBatch(db)
  const estado = aprobado ? 'aprobado' : 'rechazado'
  ponerEstado(lote, q, o, aprobado ? 'aprobado' : 'listo',
    { 'presupuesto.estado': estado, ...(aprobado ? {} : { rechazo: motivo, aviso: null }) },
    o.presupuesto.version ? { 'presupuesto.estado': estado } : {})
  const testigo = evento(lote, q, o.id, 'presupuesto', aprobado ? 'Anotó que el cliente aprobó' : `Anotó que el cliente no aprobó${motivo ? `: ${motivo}` : ''}`,
    { version: o.presupuesto.version, aprobo: aprobado })
  contar(q.taller.id, aprobado ? { aprobados: 1 } : { rechazados: 1 }, lote)
  guardar(lote.commit(), 'decidir presupuesto', undefined, testigo)
}

export interface Entrega { cobrado?: number; medio?: string; debe?: number; garantiaDias: number; proximoService?: ProximoService | null }
export function entregar(q: Quien, o: Orden, e: Entrega, vePrecios: boolean) {
  const lote = writeBatch(db)
  const garantia = e.garantiaDias ? `${e.garantiaDias} días de garantía` : 'Sin garantía'
  ponerEstado(lote, q, o, 'entregado', { garantiaDias: e.garantiaDias, proximoService: e.proximoService ?? null }, { garantia })
  if (vePrecios) {
    lote.set(refDinero(q.taller.id, o.id), { cobrado: e.cobrado ?? 0, medio: e.medio ?? '', debe: e.debe ?? 0, cobradoEn: serverTimestamp() }, { merge: true })
  }
  // Si vino por el service, el aviso anterior ya se cumplió aunque no se anote el que sigue.
  if (e.proximoService || o.fallas.includes('Service')) lote.set(doc(db, 'talleres', q.taller.id, 'equipos', o.equipo.id), { proximoService: e.proximoService ?? null }, { merge: true })
  const testigo = evento(lote, q, o.id, 'estado', `Entregó. ${garantia}`)
  contar(q.taller.id, { entregadas: 1 }, lote)
  guardar(lote.commit(), 'entregar', 'No se pudo registrar la entrega.', testigo)
}

// ---------- Respuestas que el cliente dio desde su link ----------
export function aplicarRespuesta(q: Quien, o: Orden, r: Respuesta) {
  const lote = writeBatch(db)
  lote.update(doc(db, 'talleres', q.taller.id, 'respuestas', r.id), { aplicadaEn: serverTimestamp(), aplicadaPor: auth.currentUser!.uid })
  const quien = { porNombre: `${r.nombre || o.cliente.nombre} (cliente)` }
  const id = `cliente_${r.tipo}_${r.version ?? 0}` // si dos teléfonos la aplican a la vez, entra una sola
  if (r.tipo === 'ingreso') {
    lote.update(refOrden(q.taller.id, o.id), { conforme: { valor: r.valor, nombre: r.nombre, texto: r.texto, en: r.en } })
    lote.update(refPublico(o.token), { conforme: true })
    evento(lote, q, o.id, 'cliente', r.valor === 'conforme' ? 'Dio conforme al ingreso desde su teléfono' : `Hizo una observación sobre el ingreso: ${r.texto}`, quien, id)
    contar(q.taller.id, { conformes: 1 }, lote)
  } else {
    const si = r.valor === 'aprobado'
    const cambios = { 'presupuesto.estado': r.valor, ...(si ? {} : { rechazo: r.texto }) }
    const pub = { 'presupuesto.estado': r.valor }
    if (o.estado === 'presupuestado' && r.version === o.presupuesto.version) ponerEstado(lote, q, o, si ? 'aprobado' : 'presupuestado', cambios, pub)
    else lote.update(refOrden(q.taller.id, o.id), r.version === o.presupuesto.version ? cambios : { estado: o.estado })
    evento(lote, q, o.id, 'cliente', si ? 'Aprobó el presupuesto desde su teléfono' : `No aprobó el presupuesto${r.texto ? `: ${r.texto}` : ''}`, { ...quien, version: r.version, aprobo: si }, id)
    contar(q.taller.id, si ? { aprobados: 1 } : { rechazados: 1 }, lote)
  }
  return lote.commit()
}

// ---------- Consultas sueltas ----------
const col = (tid: string) => collection(db, 'talleres', tid, 'ordenes')
export const cerradas = async (tid: string, n = 60) =>
  (await getDocs(query(col(tid), where('abierta', '==', false), orderBy('cerradaEn', 'desc'), limit(n)))).docs.map((d) => comoOrden(d.id, d.data()))
export const ordenesDe = async (tid: string, campo: 'equipo.id' | 'cliente.id', id: string) =>
  (await getDocs(query(col(tid), where(campo, '==', id), orderBy('creadaEn', 'desc'), limit(40)))).docs.map((d) => comoOrden(d.id, d.data()))

export const sumarFoto = (lote: WriteBatch, tid: string, o: Orden, portada?: string) =>
  lote.update(refOrden(tid, o.id), { fotos: increment(1), ...(portada ? { portada } : {}) })
export const ponerService = (tid: string, eid: string, proximoService: ProximoService | null) =>
  guardar(updateDoc(doc(db, 'talleres', tid, 'equipos', eid), { proximoService }), 'service')
export const editarCliente = (tid: string, id: string, c: Record<string, unknown>) =>
  guardar(updateDoc(doc(db, 'talleres', tid, 'clientes', id), c), 'cliente')

export function useEventos(tid: string, oid: string): Evento[] | null {
  const [lista, setLista] = useState<Evento[] | null>(null)
  useEffect(() => onSnapshot(collection(db, 'talleres', tid, 'ordenes', oid, 'eventos'), (s) =>
    setLista(s.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }) as Evento).sort((a, b) => milis(b.en) - milis(a.en) || b.enTelefono - a.enTelefono)),
  (e) => { registrarError(e, 'historial'); setLista([]) }), [tid, oid])
  return lista
}

/** null si todavía no hay nada cargado o si esta persona no puede ver precios. */
export function useDinero(tid: string, oid: string, puede: boolean): Dinero | null | undefined {
  const [d, setD] = useState<Dinero | null | undefined>()
  useEffect(() => {
    if (!puede) { setD(null); return }
    return onSnapshot(refDinero(tid, oid), (x) => setD(x.exists() ? (x.data() as Dinero) : null), () => setD(null))
  }, [tid, oid, puede])
  return d
}

/** Los presupuestos que se le mandaron al cliente, del último al primero. */
export function useVersiones(tid: string, oid: string): VersionPresupuesto[] | null {
  const [l, setL] = useState<VersionPresupuesto[] | null>(null)
  useEffect(() => onSnapshot(collection(db, 'talleres', tid, 'ordenes', oid, 'dinero'), (s) =>
    setL(s.docs.filter((d) => /^v\d+$/.test(d.id)).map((d) => ({ ...d.data({ serverTimestamps: 'estimate' }), version: Number(d.id.slice(1)) }) as VersionPresupuesto).sort((a, b) => b.version - a.version)),
  (e) => { registrarError(e, 'versiones'); setL([]) }), [tid, oid])
  return l
}
