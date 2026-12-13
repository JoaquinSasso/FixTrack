import type { Estado } from './tipos'

export interface InfoEstado { nombre: string; corto: string; tono: 'gris' | 'azul' | 'ambar' | 'verde' | 'rojo'; cliente: string }

export const ESTADOS: Record<Estado, InfoEstado> = {
  recibido: { nombre: 'Recibido', corto: 'Recibido', tono: 'gris', cliente: 'Lo recibimos y está en el taller.' },
  presupuestado: { nombre: 'Esperando respuesta', corto: 'Presupuestado', tono: 'ambar', cliente: 'El presupuesto está listo. Necesitamos tu respuesta.' },
  aprobado: { nombre: 'Aprobado', corto: 'Aprobado', tono: 'azul', cliente: 'Presupuesto aprobado. Pronto empezamos.' },
  en_trabajo: { nombre: 'En trabajo', corto: 'En trabajo', tono: 'azul', cliente: 'Estamos trabajando.' },
  espera_repuesto: { nombre: 'Esperando repuesto', corto: 'Repuesto', tono: 'ambar', cliente: 'Estamos esperando un repuesto.' },
  listo: { nombre: 'Listo para retirar', corto: 'Listo', tono: 'verde', cliente: 'Ya está listo. Podés pasar a retirarlo.' },
  entregado: { nombre: 'Entregado', corto: 'Entregado', tono: 'gris', cliente: 'Entregado. ¡Gracias!' },
  anulado: { nombre: 'Anulado', corto: 'Anulado', tono: 'rojo', cliente: 'Orden anulada.' },
}

/** Columnas del tablero de PC, en el orden en que avanza el trabajo. */
export const COLUMNAS: Estado[] = ['recibido', 'presupuestado', 'aprobado', 'en_trabajo', 'espera_repuesto', 'listo']

/** El paso que casi siempre sigue. Es el botón grande de la orden. */
export function siguiente(e: Estado): { estado: Estado; boton: string } | null {
  switch (e) {
    case 'recibido': return { estado: 'en_trabajo', boton: 'Empezar a trabajar' }
    case 'presupuestado': return { estado: 'aprobado', boton: 'El cliente aprobó' }
    case 'aprobado': return { estado: 'en_trabajo', boton: 'Empezar a trabajar' }
    case 'en_trabajo': return { estado: 'listo', boton: 'Marcar como listo' }
    case 'espera_repuesto': return { estado: 'en_trabajo', boton: 'Llegó el repuesto' }
    case 'listo': return { estado: 'entregado', boton: 'Entregar' }
    default: return null
  }
}

export const abierta = (e: Estado) => e !== 'entregado' && e !== 'anulado'

const PASOS: Estado[] = ['recibido', 'aprobado', 'en_trabajo', 'listo', 'entregado']
/** Avance de 0 a 4 para la línea de puntos. */
export function avance(e: Estado): number {
  if (e === 'presupuestado') return 0
  if (e === 'espera_repuesto') return 2
  return Math.max(0, PASOS.indexOf(e))
}
