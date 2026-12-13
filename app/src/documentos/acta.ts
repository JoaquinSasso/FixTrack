// Acta en PDF: el documento que el taller muestra si hay un reclamo.
import { jsPDF } from 'jspdf'
import { fechaLarga, verTelefono } from '../dominio/texto'
import { MARCA } from '../marca'
import type { Marca } from '../dominio/tipos'

export interface FotoActa { titulo: string; nota: string; marcas: Marca[]; en: number; por: string; huella: string; ancho: number; alto: number; traer: () => Promise<Uint8Array> }
export interface DatosActa {
  taller: { nombre: string; telefono: string; direccion: string }
  numero: string
  equipo: string
  rotuloSerie: string
  serie: string
  cliente: string
  telefono: string
  fallas: string
  recibida: number
  ingreso: { cerrado: number | null; por: string; control: [string, string][]; notas: string; firma?: string | null; firmante?: string; sinControl?: boolean }
  conforme: string
  entrega: string
  fotos: FotoActa[]
  condiciones: string
}

const M = 16
const ANCHO = 210 - M * 2
const PIE = 297 - 14
/** Las letras del PDF cubren el español, pero no los emojis. */
const limpiar = (s: string) => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^ -~ -ÿ\n–—•…]/g, '').replace(/ {2,}/g, ' ')

export async function armarActa(d: DatosActa): Promise<jsPDF> {
  const p = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  let y = M
  const letra = (t: number, n = false, gris = false) => { p.setFont('helvetica', n ? 'bold' : 'normal'); p.setFontSize(t); if (gris) p.setTextColor(85, 93, 115); else p.setTextColor(20, 29, 51) }
  const lugar = (alto: number) => { if (y + alto > PIE - 4) { p.addPage(); y = M } }
  const parrafo = (s: string, t = 10, n = false, gris = false) => {
    letra(t, n, gris)
    for (const l of p.splitTextToSize(limpiar(s), ANCHO) as string[]) { lugar(t * 0.42); letra(t, n, gris); p.text(l, M, y + t * 0.3); y += t * 0.44 }
  }
  const titulo = (s: string) => { lugar(16); y += 5; letra(12, true); p.text(limpiar(s), M, y + 4); y += 6; p.setDrawColor(190, 197, 214); p.setLineWidth(0.3); p.line(M, y, M + ANCHO, y); y += 3.5 }
  const dato = (c: string, v: string, x: number, ancho: number) => {
    letra(8.5, false, true); p.text(limpiar(c), x, y + 3)
    letra(10.5, true); const l = p.splitTextToSize(limpiar(v || '-'), ancho) as string[]; p.text(l, x, y + 7.8)
    return 7.8 + l.length * 4.6
  }

  letra(16, true); p.text(limpiar(d.taller.nombre), M, y + 5)
  letra(9, false, true); p.text(limpiar([d.taller.direccion, verTelefono(d.taller.telefono)].filter(Boolean).join(' · ')), M, y + 10.5)
  letra(14, true); p.text(`Orden ${d.numero}`, M + ANCHO, y + 5, { align: 'right' })
  letra(9, false, true); p.text(fechaLarga(d.recibida), M + ANCHO, y + 10.5, { align: 'right' })
  y += 15; p.setFillColor(255, 217, 59); p.rect(M, y, ANCHO, 1.4, 'F'); y += 5

  const mitad = ANCHO / 2
  y += Math.max(dato('Cliente', d.cliente, M, mitad - 6), dato('Teléfono', verTelefono(d.telefono), M + mitad, mitad - 6)) + 1
  y += Math.max(dato('Equipo', d.equipo, M, mitad - 6), dato(d.rotuloSerie, d.serie, M + mitad, mitad - 6)) + 1
  y += dato('Qué se pidió', d.fallas, M, ANCHO) + 1

  titulo('Estado al ingresar')
  if (d.ingreso.cerrado) parrafo(`Cerrado por ${d.ingreso.por || d.taller.nombre} el ${fechaLarga(d.ingreso.cerrado)}. Desde ese momento no se puede modificar.`, 9.5, false, true)
  else parrafo(d.ingreso.sinControl ? 'Se recibió sin hacer el control de ingreso.' : 'El ingreso todavía no se cerró.', 9.5, false, true)
  y += 2
  for (let i = 0; i < d.ingreso.control.length; i += 2) {
    lugar(13)
    const [a, b] = [d.ingreso.control[i], d.ingreso.control[i + 1]]
    y += Math.max(dato(a[0], a[1], M, mitad - 6), b ? dato(b[0], b[1], M + mitad, mitad - 6) : 0)
  }
  if (d.ingreso.notas) { y += 2; parrafo(`Observaciones: ${d.ingreso.notas}`) }
  if (d.conforme) { y += 2; parrafo(d.conforme, 10.5, true) }
  if (d.ingreso.firma) {
    lugar(34); p.addImage(d.ingreso.firma, 'PNG', M, y, 66, 24); y += 25
    p.line(M, y, M + 66, y); letra(9, false, true); p.text(limpiar(d.ingreso.firmante ?? ''), M, y + 4); y += 6
  }
  if (d.entrega) { titulo('Entrega'); parrafo(d.entrega) }

  if (d.fotos.length) {
    titulo(`Fotos (${d.fotos.length})`)
    const w = (ANCHO - 6) / 2
    for (let i = 0; i < d.fotos.length; i += 2) {
      const par = d.fotos.slice(i, i + 2)
      const medidas = par.map((f) => { const h = Math.min(92, (w * f.alto) / f.ancho); return { h, w: (h * f.ancho) / f.alto } })
      const alto = Math.max(...medidas.map((m) => m.h))
      lugar(alto + 18)
      for (let j = 0; j < par.length; j++) {
        const f = par[j]; const m = medidas[j]; const x = M + j * (w + 6)
        try {
          p.addImage(await f.traer(), 'JPEG', x, y, m.w, m.h, undefined, 'NONE')
          f.marcas.forEach((k, n) => {
            const [cx, cy] = [x + k.x * m.w, y + k.y * m.h]
            p.setDrawColor(212, 58, 49); p.setLineWidth(0.8); p.circle(cx, cy, 3.4); p.setFillColor(212, 58, 49); p.circle(cx + 3.2, cy - 3.2, 1.9, 'F')
            p.setFont('helvetica', 'bold'); p.setFontSize(7); p.setTextColor(255, 255, 255); p.text(String(n + 1), cx + 3.2, cy - 2.4, { align: 'center' })
          })
        } catch { p.setDrawColor(190, 197, 214); p.rect(x, y, m.w, m.h); letra(9, false, true); p.text('No se pudo traer la foto', x + 4, y + 8) }
        letra(9, true); p.text((p.splitTextToSize(limpiar(f.titulo + (f.nota ? `: ${f.nota}` : '')), w) as string[]).slice(0, 2), x, y + alto + 4)
        letra(7.5, false, true); p.text(limpiar(`${fechaLarga(f.en)} · ${f.por}`), x, y + alto + 12)
        if (f.huella) p.text(`Huella ${f.huella.slice(0, 32)}`, x, y + alto + 15)
      }
      y += alto + 19
    }
  }
  if (d.condiciones) { titulo('Condiciones'); parrafo(d.condiciones, 8.5, false, true) }
  y += 3
  if (d.fotos.some((f) => f.huella)) parrafo('La fecha y la hora de cada foto las pone el servidor al recibirla. La huella identifica el archivo: si la foto cambia, la huella no coincide.', 8, false, true)

  const n = p.getNumberOfPages()
  for (let i = 1; i <= n; i++) { p.setPage(i); letra(8, false, true); p.text(limpiar(`${d.taller.nombre} · Orden ${d.numero}`), M, PIE + 5); p.text(`Hecho con ${MARCA} · ${i} de ${n}`, M + ANCHO, PIE + 5, { align: 'right' }) }
  p.setProperties({ title: `Orden ${d.numero} - ${d.taller.nombre}`, creator: MARCA })
  return p
}
