// Nombre provisorio. Todo lo que muestra la marca sale de acá y de marca.json:
// cambiarlo en ese archivo la cambia en la app, los links, los PDF y las páginas.
import datos from './marca.json'

export const MARCA = datos.nombre
export const SOPORTE_TEL = datos.soporte
export const CORREO = datos.correo
export const VERSION = __VERSION__

export const PLANES = {
  mecanica: [
    { id: 'taller', nombre: 'Taller', precio: 29900, personas: 3 },
    { id: 'equipo', nombre: 'Equipo', precio: 44900, personas: 8 },
  ],
  celulares: [{ id: 'unico', nombre: 'Único', precio: 19900, personas: 5 }],
} as const

export const DIAS_PRUEBA = 14
export const DIAS_DEMO = 7
