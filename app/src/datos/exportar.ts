import { type QueryDocumentSnapshot, type QuerySnapshot, collection, documentId, getDoc, getDocs, limit, orderBy, query, startAfter } from 'firebase/firestore'
import { db } from './firebase'
import { comoOrden, milis, refDinero } from './ordenes'
import { ESTADOS } from '../dominio/estados'
import { RUBROS } from '../dominio/rubros'
import { fechaLarga, verSerie, verTelefono } from '../dominio/texto'
import type { Dinero, Orden, Taller } from '../dominio/tipos'

/** Una celda que empieza con = + - @ se ejecuta como fórmula en Excel: se neutraliza. */
export function celda(v: unknown): string {
  let s = String(v ?? '')
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+$/.test(s)) s = `'${s}`
  return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

export async function exportar(t: Taller) {
  const col = collection(db, 'talleres', t.id, 'ordenes')
  const ordenes: Orden[] = []
  let ultimo: QueryDocumentSnapshot | null = null
  for (;;) {
    const q: QuerySnapshot = await getDocs(query(col, orderBy(documentId()), ...(ultimo ? [startAfter(ultimo)] : []), limit(300)))
    ordenes.push(...q.docs.map((d) => comoOrden(d.id, d.data())))
    if (q.size < 300) break
    ultimo = q.docs.at(-1)!
  }
  ordenes.sort((a, b) => milis(a.creadaEn) - milis(b.creadaEn))
  const dinero = new Map<string, Dinero>()
  for (let i = 0; i < ordenes.length; i += 40) {
    await Promise.all(ordenes.slice(i, i + 40).map(async (o) => { const d = await getDoc(refDinero(t.id, o.id)); if (d.exists()) dinero.set(o.id, d.data() as Dinero) }))
  }
  const filas = [
    ['Número', 'Ingreso', 'Estado', 'Cliente', 'Teléfono', 'Tipo', 'Marca', 'Modelo', RUBROS[t.rubro].serie, 'Falla', 'Responsable', 'Presupuesto', 'Cobrado', 'Medio', 'Debe', 'Garantía (días)', 'Cierre'],
    ...ordenes.map((o) => {
      const d = dinero.get(o.id)
      return [o.numero ?? o.codigo, fechaLarga(milis(o.creadaEn)), ESTADOS[o.estado].nombre, o.cliente.nombre, verTelefono(o.cliente.telefono), o.equipo.tipo, o.equipo.marca, o.equipo.modelo, verSerie(o.equipo.serie, t.rubro),
        [...o.fallas, o.detalle].filter(Boolean).join(', '), o.asignadaNombre, d?.total ?? '', d?.cobrado ?? '', d?.medio ?? '', d?.debe ?? '', o.garantiaDias ?? '', o.cerradaEn ? fechaLarga(milis(o.cerradaEn)) : '']
    }),
  ]
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['﻿' + filas.map((f) => f.map(celda).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  a.download = `ordenes-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
