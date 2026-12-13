// Nombre provisorio. Todo lo que muestra la marca sale de acá y de marca.json:
// cambiarlo en ese archivo la cambia en la app, los links, los PDF y las páginas.
import datos from './marca.json'

export const MARCA = datos.nombre
export const SOPORTE_TEL = datos.soporte
export const CORREO = datos.correo
export const VERSION = __VERSION__

export { DIAS_DEMO, DIAS_PRUEBA, PLANES } from './planes'
