import type { Timestamp } from 'firebase/firestore'

export type Rubro = 'mecanica' | 'celulares'
export type Rol = 'duenio' | 'encargado' | 'tecnico'
export type Estado =
  | 'recibido' | 'presupuestado' | 'aprobado' | 'en_trabajo' | 'espera_repuesto' | 'listo' | 'entregado' | 'anulado'
/** Un sello de tiempo del servidor: es null hasta que la escritura llega. */
export type Sello = Timestamp | null

export interface Plan { tipo: 'demo' | 'prueba' | 'pago'; hasta: Timestamp; personas: number; nombre?: string }

export interface Taller {
  id: string
  nombre: string
  rubro: Rubro
  telefono: string
  direccion: string
  duenioUid: string
  creado: Sello
  plan: Plan
  ajustes: {
    tecnicoVePrecios: boolean
    /** El taller decidió no usar el control de ingreso. */
    sinControl?: boolean
  }
  condiciones?: string
  mensajes?: Partial<Record<Aviso, string>>
}

export interface Miembro { uid: string; nombre: string; rol: Rol; activo: boolean; visto?: Sello; vendedor?: boolean }

export interface ClienteRef { id: string; nombre: string; telefono: string }
export interface Cliente extends ClienteRef { dni?: string; notas?: string; actualizado?: Sello; ejemplo?: boolean }

export interface EquipoRef {
  id: string
  tipo: string
  marca: string
  modelo: string
  /** Patente en mecánica; IMEI o número de serie en celulares. */
  serie: string
  anio?: string
}
export interface ProximoService {
  /** AAAA-MM-DD, aproximada. */
  fecha?: string
  /** "94200" son los kilómetros a los que toca; "+10000", los que faltan desde la entrega. */
  km?: string
  /** Día en que se le ofreció por WhatsApp. */
  ofrecido?: string
}
export interface Equipo extends EquipoRef { clienteId: string; clienteNombre: string; km?: number; proximoService?: ProximoService | null; actualizado?: Sello; ejemplo?: boolean }

export interface Ingreso {
  /** Respuestas del control: true, false o un texto corto. */
  control: Record<string, boolean | string>
  km?: string
  combustible?: number
  objetos?: string
  notas: string
  firma?: string | null
  firmante?: string
  selladoEn: Sello
  selladoPor?: string
}

export type Aviso = 'recibido' | 'presupuesto' | 'demora' | 'listo' | 'entregado'

export interface Orden {
  id: string
  numero: number | null
  codigo: string
  estado: Estado
  estadoEn: Sello
  abierta: boolean
  cerradaEn: Sello
  creadaEn: Sello
  creadaPor: string
  creadaPorNombre: string
  asignadaA: string | null
  asignadaNombre: string
  cliente: ClienteRef
  equipo: EquipoRef
  fallas: string[]
  detalle: string
  prometida?: string | null
  ingreso: Ingreso
  /** Se siguió sin hacer el control, a propósito. Con fotos, el ingreso queda cerrado igual. */
  sinControl?: boolean
  /** `anotadoPor`: lo dijo en el mostrador y lo anotó alguien del taller; no salió de su teléfono. */
  conforme?: { valor: 'conforme' | 'observado'; nombre: string; texto: string; en: Sello; anotadoPor?: string } | null
  presupuesto: { estado: 'no' | 'enviado' | 'aprobado' | 'rechazado'; version: number; en: Sello }
  aviso: Aviso | null
  token: string
  garantiaDe?: string | null
  garantiaDias?: number
  proximoService?: ProximoService | null
  motivoAnulada?: string
  rechazo?: string
  fotos: number
  /** Miniatura de la primera foto, para reconocer la orden en la lista. */
  portada?: string
  ejemplo?: boolean
}

export interface Item { detalle: string; cantidad: number; precio: number; tipo: 'repuesto' | 'mano' }
export interface Dinero {
  items: Item[]
  total: number
  nota: string
  costo?: number
  senia?: number
  cobrado?: number
  medio?: string
  debe?: number
}
/** Lo que se le mandó al cliente cada vez. No se modifica. */
export interface VersionPresupuesto extends Dinero { version: number; en: Sello; por: string }

export type TipoEvento =
  | 'creada' | 'estado' | 'nota' | 'foto' | 'sello' | 'presupuesto' | 'cliente' | 'asignacion' | 'aviso' | 'dato' | 'cobro'
export interface Evento {
  id: string
  tipo: TipoEvento
  texto: string
  por: string
  porNombre: string
  en: Sello
  enTelefono: number
  foto?: string
  /** En las respuestas a un presupuesto: a cuál versión y qué dijo. */
  version?: number
  aprobo?: boolean
  ejemplo?: boolean
}

export interface Marca { x: number; y: number }
export interface Foto {
  id: string
  etapa: 'ingreso' | 'trabajo' | 'entrega'
  lugar: string
  nota: string
  marcas: Marca[]
  por: string
  porNombre: string
  en: Sello
  enTelefono: number
  ancho: number
  alto: number
  bytes: number
  huella: string
  mini: string
  compartida: boolean
  ejemplo?: boolean
}

export interface Publico {
  tid: string
  oid: string
  vence: Timestamp | null
  taller: { nombre: string; telefono: string; direccion: string; rubro: Rubro }
  numero: number | null
  codigo: string
  equipo: string
  serie: string
  cliente: string
  fallas: string
  estado: Estado
  pasos: { estado: Estado; en: number }[]
  conforme?: boolean
  sinControl?: boolean
  ingreso: { selladoEn: Sello; control: { c: string; v: string }[]; notas: string; fotos: { id: string; lugar: string; nota: string; marcas: Marca[] }[] }
  entrega: { id: string; lugar: string }[]
  presupuesto: { version: number; estado: 'no' | 'enviado' | 'aprobado' | 'rechazado'; items: Item[]; total: number; nota: string; enviado: number } | null
  garantia?: string
  condiciones?: string
  actualizado: Sello
  ejemplo?: boolean
}

export interface Respuesta {
  id: string
  token: string
  oid: string
  tipo: 'ingreso' | 'presupuesto'
  valor: 'conforme' | 'observado' | 'aprobado' | 'rechazado'
  version?: number
  total?: number
  nombre: string
  texto: string
  en: Sello
  aplicadaEn: Sello
}
