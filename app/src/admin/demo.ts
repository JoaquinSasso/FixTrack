// Arma un taller de prueba con trabajos de ejemplo para mostrarlo en persona.
import { Bytes, Timestamp, collection, doc, setDoc, writeBatch } from 'firebase/firestore'
import { auth, db } from '../datos/firebase'
import { prepararFoto } from '../datos/fotos'
import { idEquipo, totalItems } from '../datos/ordenes'
import { enDias } from '../datos/equipo'
import { ESTADOS, abierta } from '../dominio/estados'
import { RUBROS } from '../dominio/rubros'
import { codigoCorto, dia, limpiarSerie, secreto, sinTildes, tituloEquipo, verSerie } from '../dominio/texto'
import { DIAS_DEMO, PLANES } from '../marca'
import { ilustrar, type Vista } from './ilustrar'
import type { Aviso, Estado, Item, Rubro } from '../dominio/tipos'

interface Ejemplo {
  cliente: string; tipo: string; marca: string; modelo: string; serie: string; color: string
  fallas: string[]; detalle: string; estado: Estado; horas: number; quien: 0 | 1 | null; aviso?: Aviso; km?: string
  items?: Item[]; notas: [number, string][]; vistas: Vista[]; marca0?: { x: number; y: number; nota: string }; prometidaEn?: number
}
const mano = (precio: number): Item => ({ detalle: 'Mano de obra', cantidad: 1, precio, tipo: 'mano' })
const rep = (detalle: string, precio: number, cantidad = 1): Item => ({ detalle, precio, cantidad, tipo: 'repuesto' })

const EJEMPLOS: Record<Rubro, Ejemplo[]> = {
  mecanica: [
    { cliente: 'Ana Romero', tipo: 'Auto', marca: 'Volkswagen', modelo: 'Gol Trend', serie: 'AB123CD', color: '#b9bfca', fallas: ['Frenos', 'Ruido'], detalle: 'Hace ruido al frenar en bajada.', estado: 'en_trabajo', horas: 26, quien: 0, km: '84200', items: [rep('Pastillas delanteras', 62000), rep('Disco de freno', 48000, 2), mano(45000)], notas: [[20, 'Discos delanteros gastados, por debajo de la medida. Hay que cambiar pastillas y discos.'], [3, 'Ya están los discos nuevos. Falta purgar.']], vistas: ['frente', 'lado', 'tablero'], marca0: { x: 0.62, y: 0.56, nota: 'Rayón en la puerta' } },
    { cliente: 'Diego Vega', tipo: 'Camioneta', marca: 'Toyota', modelo: 'Hilux', serie: 'AC456EF', color: '#3a4254', fallas: ['Service'], detalle: 'Service de 60 mil.', estado: 'listo', horas: 50, quien: 1, aviso: 'listo', km: '60150', items: [rep('Kit de filtros', 74000), rep('Aceite 5W30', 11000, 7), mano(52000)], notas: [[6, 'Service completo. Se rotaron las cubiertas.']], vistas: ['frente', 'tablero'] },
    { cliente: 'Lucía Gómez', tipo: 'Auto', marca: 'Chevrolet', modelo: 'Corsa', serie: 'KLM789', color: '#a9302a', fallas: ['No arranca', 'Electricidad'], detalle: 'Quedó parado en la cochera, lo trajo la grúa.', estado: 'espera_repuesto', horas: 74, quien: 0, items: [rep('Burro de arranque', 138000), mano(40000)], notas: [[70, 'Batería bien. El burro de arranque no gira.'], [30, 'Pedí el burro de arranque. Llega el jueves.']], vistas: ['frente', 'atras', 'lado'], marca0: { x: 0.3, y: 0.6, nota: 'Golpe viejo en el guardabarros' } },
    { cliente: 'Marcelo Ruiz', tipo: 'Auto', marca: 'Fiat', modelo: 'Cronos', serie: 'AE210KL', color: '#e8eaee', fallas: ['Tren delantero'], detalle: 'Se va para la derecha.', estado: 'presupuestado', horas: 20, quien: 1, items: [rep('Extremo de dirección', 31000, 2), rep('Bujes de parrilla', 26000, 2), mano(58000)], notas: [[18, 'Juego en los dos extremos y bujes cortados.']], vistas: ['frente', 'lado'] },
    { cliente: 'Carla Peralta', tipo: 'Moto', marca: 'Honda', modelo: 'Wave 110', serie: 'A045QWE', color: '#1a44c8', fallas: ['Pierde líquido'], detalle: 'Mancha de aceite abajo del motor.', estado: 'recibido', horas: 2, quien: null, aviso: 'recibido', notas: [], vistas: ['lado'] },
    { cliente: 'Raúl Sosa', tipo: 'Auto', marca: 'Renault', modelo: 'Kangoo', serie: 'PQR456', color: '#d7d2c4', fallas: ['Embrague'], detalle: 'Patina en subida.', estado: 'aprobado', horas: 44, quien: 0, items: [rep('Kit de embrague', 245000), mano(160000)], notas: [[40, 'Embrague gastado. Conviene cambiar el kit completo.']], vistas: ['frente', 'atras'] },
    { cliente: 'Ana Romero', tipo: 'Auto', marca: 'Volkswagen', modelo: 'Gol Trend', serie: 'AB123CD', color: '#b9bfca', fallas: ['Service'], detalle: 'Aceite y filtros.', estado: 'entregado', horas: 24 * 160, quien: 1, km: '74100', items: [rep('Aceite y filtros', 68000), mano(25000)], notas: [], vistas: ['frente'] },
  ],
  celulares: [
    { cliente: 'Ana Romero', tipo: 'Celular', marca: 'Samsung', modelo: 'Galaxy A54', serie: '356938035643809', color: '#3a4254', fallas: ['Pantalla'], detalle: 'Se cayó. La imagen anda, el vidrio está roto.', estado: 'en_trabajo', horas: 5, quien: 0, items: [rep('Módulo de pantalla', 118000), mano(32000)], notas: [[4, 'El marco está un poco doblado. Lo enderezo antes de pegar el módulo.']], vistas: ['pantalla_rota', 'dorso'], marca0: { x: 0.6, y: 0.3, nota: 'Vidrio astillado' } },
    { cliente: 'Diego Vega', tipo: 'Notebook', marca: 'Lenovo', modelo: 'IdeaPad 3', serie: 'PF2X9K1L', color: '#6a7490', fallas: ['Lento', 'Limpieza'], detalle: 'Tarda mucho en prender.', estado: 'listo', horas: 30, quien: 1, aviso: 'listo', items: [rep('Disco SSD 480 GB', 64000), mano(38000)], notas: [[20, 'Disco mecánico con sectores dañados. Se clonó a un SSD sin perder datos.'], [2, 'Ahora prende en 12 segundos.']], vistas: ['notebook'] },
    { cliente: 'Lucía Gómez', tipo: 'Celular', marca: 'Motorola', modelo: 'Moto G84', serie: '352099001761481', color: '#1a44c8', fallas: ['No carga'], detalle: 'Hay que mover el cable para que cargue.', estado: 'espera_repuesto', horas: 52, quien: 0, items: [rep('Pin de carga', 18000), mano(28000)], notas: [[48, 'Pin de carga flojo. Pedí el flex completo.']], vistas: ['frente_cel', 'dorso'] },
    { cliente: 'Marcelo Ruiz', tipo: 'Celular', marca: 'Apple', modelo: 'iPhone 13', serie: '353080110274563', color: '#1b2233', fallas: ['Batería'], detalle: 'Se apaga con 30 %.', estado: 'presupuestado', horas: 18, quien: 1, items: [rep('Batería', 89000), mano(35000)], notas: [[17, 'Batería al 71 % de su capacidad.']], vistas: ['frente_cel', 'dorso'] },
    { cliente: 'Carla Peralta', tipo: 'Celular', marca: 'Xiaomi', modelo: 'Redmi Note 12', serie: '869731054382917', color: '#0f6b38', fallas: ['Se mojó'], detalle: 'Se cayó al agua ayer a la noche.', estado: 'recibido', horas: 1, quien: null, aviso: 'recibido', notas: [], vistas: ['frente_cel'] },
    { cliente: 'Raúl Sosa', tipo: 'Consola', marca: 'Sony', modelo: 'PlayStation 4', serie: 'CUH2215B', color: '#1b2233', fallas: ['Limpieza'], detalle: 'Hace mucho ruido y se apaga.', estado: 'aprobado', horas: 40, quien: 0, items: [mano(42000)], notas: [[38, 'Limpieza completa y cambio de pasta térmica.']], vistas: ['consola'] },
    { cliente: 'Ana Romero', tipo: 'Celular', marca: 'Samsung', modelo: 'Galaxy A54', serie: '356938035643809', color: '#3a4254', fallas: ['Software'], detalle: 'Se reiniciaba solo.', estado: 'entregado', horas: 24 * 120, quien: 1, items: [mano(22000)], notas: [], vistas: ['frente_cel'] },
  ],
}
const CAMINO: Estado[] = ['recibido', 'presupuestado', 'aprobado', 'en_trabajo', 'listo', 'entregado']
const LUGAR: Record<Vista, string> = { frente: 'Frente', atras: 'Atrás', lado: 'Lado derecho', tablero: 'Tablero', frente_cel: 'Frente', pantalla_rota: 'Frente', dorso: 'Dorso', notebook: 'Frente', consola: 'Frente' }

export interface DatosDemo { nombre: string; rubro: Rubro; telefono: string; direccion: string; vendedor: string; contacto: string; nota: string }

export async function crearDemo(d: DatosDemo, avance: (t: string) => void): Promise<{ tid: string; link: string }> {
  const uid = auth.currentUser!.uid
  const tid = doc(collection(db, 'talleres')).id
  const hasta = enDias(DIAS_DEMO)
  const inv = secreto()
  const tecnicos = [{ uid: `ej1_${tid}`, nombre: 'Juan' }, { uid: `ej2_${tid}`, nombre: 'Marcos' }]
  const lista = EJEMPLOS[d.rubro]
  const ahora = Date.now()
  const antes = (h: number) => Timestamp.fromMillis(ahora - h * 36e5)

  avance('Creando el taller…')
  const base = writeBatch(db)
  base.set(doc(db, 'talleres', tid), {
    nombre: d.nombre.trim(), rubro: d.rubro, telefono: d.telefono, direccion: d.direccion.trim(), duenioUid: uid, creado: Timestamp.now(),
    plan: { tipo: 'demo', hasta, personas: PLANES[d.rubro].at(-1)!.personas }, ajustes: { tecnicoVePrecios: false }, condiciones: RUBROS[d.rubro].condiciones,
  })
  base.set(doc(db, 'talleres', tid, 'miembros', uid), { nombre: d.vendedor, rol: 'encargado', activo: true, vendedor: true, visto: Timestamp.now() })
  tecnicos.forEach((t) => base.set(doc(db, 'talleres', tid, 'miembros', t.uid), { nombre: t.nombre, rol: 'tecnico', activo: true, ejemplo: true }))
  base.set(doc(db, 'talleres', tid, 'invitaciones', inv), { rol: 'duenio', taller: d.nombre.trim(), vence: hasta, usadaPor: null })
  base.set(doc(db, 'talleres', tid, 'contadores', 'ordenes'), { ultimo: lista.length })
  await base.commit()

  // Las más viejas llevan los números más bajos.
  const enOrden = [...lista].sort((a, b) => b.horas - a.horas)
  for (const [n, e] of enOrden.entries()) {
    avance(`Cargando ejemplos: ${n + 1} de ${enOrden.length}`)
    const lote = writeBatch(db)
    const ref = doc(collection(db, 'talleres', tid, 'ordenes'))
    const cid = `ej_${sinTildes(e.cliente).replace(/\W/g, '')}`
    const eid = idEquipo(e.serie)
    const equipo = { id: eid, tipo: e.tipo, marca: e.marca, modelo: e.modelo, serie: limpiarSerie(e.serie), anio: '' }
    const token = secreto()
    const quien = e.quien === null ? null : tecnicos[e.quien]
    const cerrado = e.estado !== 'recibido'
    const total = totalItems(e.items ?? [])
    const camino = e.estado === 'espera_repuesto' ? [...CAMINO.slice(0, 4), e.estado] : CAMINO.slice(0, CAMINO.indexOf(e.estado) + 1)
    const dura = e.estado === 'entregado' ? 30 : e.horas
    const paso = (i: number) => e.horas - (dura * i) / camino.length
    const control: Record<string, boolean> = d.rubro === 'mecanica' ? { auxilio: true, gato: true, papeles: false, golpes: !!e.marca0 } : { enciende: true, tactil: true, cuenta: true }
    const fotos: { id: string; lugar: string; nota: string; marcas: { x: number; y: number }[] }[] = []
    let portada = ''

    for (const [i, v] of e.vistas.entries()) {
      const f = await prepararFoto(await ilustrar(v, e.color, d.rubro === 'mecanica' ? verSerie(e.serie, d.rubro) : '', e.tipo))
      const rf = doc(collection(ref, 'fotos'))
      const conMarca = e.marca0 && (v === 'lado' || v === 'pantalla_rota')
      const meta = { etapa: 'ingreso', lugar: LUGAR[v], nota: conMarca ? e.marca0!.nota : '', marcas: conMarca ? [{ x: e.marca0!.x, y: e.marca0!.y }] : [] }
      lote.set(rf, { ...meta, por: uid, porNombre: quien?.nombre ?? d.vendedor, en: antes(e.horas - 0.02 * i), enTelefono: ahora - e.horas * 36e5 + i * 1000, ancho: f.ancho, alto: f.alto, bytes: f.datos.length, huella: f.huella, mini: f.mini, compartida: true, ejemplo: true })
      lote.set(doc(rf, 'archivo', 'original'), { datos: Bytes.fromUint8Array(f.datos), compartida: true, ejemplo: true })
      fotos.push({ id: rf.id, lugar: meta.lugar, nota: meta.nota, marcas: meta.marcas })
      if (!i) portada = f.portada
    }
    const ingreso = { control: cerrado ? control : {}, km: e.km ?? '', ...(d.rubro === 'mecanica' && cerrado ? { combustible: 2 } : {}), notas: '', selladoEn: cerrado ? antes(e.horas - 0.2) : null, ...(cerrado ? { selladoPor: quien?.nombre ?? d.vendedor } : {}) }
    const presupuesto = { estado: e.estado === 'presupuestado' ? 'enviado' : total && camino.includes('aprobado') ? 'aprobado' : 'no', version: total ? 1 : 0, en: total ? antes(paso(1)) : null }
    lote.set(ref, {
      numero: n + 1, codigo: codigoCorto(), estado: e.estado, estadoEn: antes(paso(camino.length - 1)), abierta: abierta(e.estado), cerradaEn: abierta(e.estado) ? null : antes(paso(camino.length - 1)),
      creadaEn: antes(e.horas), creadaPor: uid, creadaPorNombre: quien?.nombre ?? d.vendedor, asignadaA: quien?.uid ?? null, asignadaNombre: quien?.nombre ?? '',
      cliente: { id: cid, nombre: e.cliente, telefono: d.telefono }, equipo, fallas: e.fallas, detalle: e.detalle, prometida: null, ingreso,
      conforme: cerrado ? { valor: 'conforme', nombre: e.cliente, texto: '', en: antes(e.horas - 0.5) } : null, presupuesto, aviso: e.aviso ?? null, token, garantiaDe: null,
      fotos: fotos.length, portada, ejemplo: true, ...(e.estado === 'entregado' ? { garantiaDias: 90 } : {}),
    })
    if (total) lote.set(doc(ref, 'dinero', 'actual'), { items: e.items, total, nota: '', ...(e.estado === 'entregado' ? { cobrado: total, medio: 'Efectivo', debe: 0 } : {}), ejemplo: true })
    if (total) lote.set(doc(ref, 'dinero', 'v1'), { items: e.items, total, nota: '', en: antes(paso(1)), por: quien?.nombre ?? d.vendedor, ejemplo: true })
    lote.set(doc(db, 'talleres', tid, 'clientes', cid), { id: cid, nombre: e.cliente, buscar: sinTildes(e.cliente), telefono: d.telefono, actualizado: antes(e.horas), ejemplo: true })
    lote.set(doc(db, 'talleres', tid, 'equipos', eid), { ...equipo, clienteId: cid, clienteNombre: e.cliente, ...(e.km ? { km: Number(e.km) } : {}), actualizado: antes(e.horas), ejemplo: true })
    lote.set(doc(db, 'publico', token), {
      tid, oid: ref.id, vence: enDias(DIAS_DEMO + 30), taller: { nombre: d.nombre.trim(), telefono: d.telefono, direccion: d.direccion.trim(), rubro: d.rubro }, numero: n + 1, codigo: '', equipo: tituloEquipo(equipo), serie: verSerie(e.serie, d.rubro),
      cliente: e.cliente, fallas: [...e.fallas, e.detalle].join(' · '), estado: e.estado, pasos: camino.map((s, i) => ({ estado: s, en: ahora - paso(i) * 36e5 })),
      ingreso: { selladoEn: ingreso.selladoEn, control: cerrado ? RUBROS[d.rubro].control.filter((c) => c.id in control).map((c) => ({ c: c.texto, v: control[c.id] ? 'Sí' : 'No' })) : [], notas: '', fotos: cerrado ? fotos : [] },
      conforme: cerrado, entrega: [], presupuesto: total && presupuesto.estado !== 'no' ? { version: 1, estado: presupuesto.estado, items: e.items, total, nota: '', enviado: ahora - paso(1) * 36e5 } : null,
      ...(e.estado === 'entregado' ? { garantia: '90 días de garantía' } : {}), condiciones: RUBROS[d.rubro].condiciones, actualizado: Timestamp.now(), ejemplo: true,
    })
    const ev = (h: number, tipo: string, texto: string, porNombre = quien?.nombre ?? d.vendedor) => lote.set(doc(collection(ref, 'eventos')), { tipo, texto, por: uid, porNombre, en: antes(h), enTelefono: ahora - h * 36e5, ejemplo: true })
    ev(e.horas, 'creada', 'Recibió el equipo')
    if (cerrado) { ev(e.horas - 0.2, 'sello', 'Cerró el ingreso'); ev(e.horas - 0.5, 'cliente', 'Dio conforme al ingreso desde su teléfono', `${e.cliente} (cliente)`) }
    camino.slice(1).forEach((s, i) => (s === 'aprobado' ? ev(paso(i + 1), 'cliente', 'Aprobó el presupuesto desde su teléfono', `${e.cliente} (cliente)`) : ev(paso(i + 1), s === 'presupuestado' ? 'presupuesto' : 'estado', s === 'presupuestado' ? 'Hizo el presupuesto' : ESTADOS[s].nombre)))
    e.notas.forEach(([h, t]) => ev(h, 'nota', t))
    await lote.commit()
  }
  if (d.rubro === 'mecanica') {
    // Un vehículo que no está en el taller y ya le toca el service, para mostrar esa lista.
    const lote = writeBatch(db); const cid = 'ej_normapaz'
    lote.set(doc(db, 'talleres', tid, 'clientes', cid), { id: cid, nombre: 'Norma Paz', buscar: 'norma paz', telefono: d.telefono, actualizado: antes(24 * 190), ejemplo: true })
    lote.set(doc(db, 'talleres', tid, 'equipos', idEquipo('AD318MN')), { id: idEquipo('AD318MN'), tipo: 'Auto', marca: 'Peugeot', modelo: '208', serie: 'AD318MN', anio: '', clienteId: cid, clienteNombre: 'Norma Paz', km: 41200, proximoService: { fecha: dia(ahora - 4 * 864e5), km: '46200' }, actualizado: antes(24 * 190), ejemplo: true })
    await lote.commit()
  }
  await setDoc(doc(db, 'visitas', tid), { taller: d.nombre.trim(), rubro: d.rubro, contacto: d.contacto.trim(), telefono: d.telefono, nota: d.nota.trim(), estado: 'demo', tid, inv, creada: Timestamp.now(), seguir: dia(ahora + 3 * 864e5) })
  return { tid, link: linkDemo(tid, inv) }
}
export const linkDemo = (tid: string, inv: string) => `${location.origin}/app/entrar/${tid}/${inv}`
