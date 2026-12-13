// Precios provisorios. Se muestran en la app y en las páginas de venta: se cambian solo acá.
export const PLANES = {
  mecanica: [
    { id: 'taller', nombre: 'Taller', precio: 29900, personas: 3 },
    { id: 'equipo', nombre: 'Equipo', precio: 44900, personas: 8 },
  ],
  celulares: [{ id: 'unico', nombre: 'Único', precio: 19900, personas: 5 }],
} as const

export const DIAS_PRUEBA = 14
export const DIAS_DEMO = 7
