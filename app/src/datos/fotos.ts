import { useEffect, useState } from 'react'
import { Bytes, arrayUnion, collection, doc, getDoc, getDocFromCache, onSnapshot, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { auth, db } from './firebase'
import { avisar, guardar, registrarError } from './avisador'
import { contar } from './metricas'
import { milis, refPublico, sumarFoto, type Quien } from './ordenes'
import type { Foto, Marca, Orden } from '../dominio/tipos'

const LADO = 1600
const TOPE = 300 * 1024

export interface FotoLista { datos: Uint8Array; ancho: number; alto: number; huella: string; mini: string; portada: string }

function dibujar(img: ImageBitmap | HTMLCanvasElement, lado: number): HTMLCanvasElement {
  const k = Math.min(1, lado / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  const g = c.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  g.drawImage(img, 0, 0, c.width, c.height)
  return c
}
const aJpeg = (c: HTMLCanvasElement, q: number) =>
  new Promise<Blob>((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo comprimir la foto'))), 'image/jpeg', q))

/** Achica la foto a unos 250 KB y calcula su huella, que delata cualquier cambio posterior. */
export async function prepararFoto(origen: Blob): Promise<FotoLista> {
  const img = await createImageBitmap(origen, { imageOrientation: 'from-image' })
  let lado = LADO
  let c = dibujar(img, lado)
  let blob = await aJpeg(c, 0.75)
  for (const q of [0.65, 0.55, 0.45]) { if (blob.size <= TOPE) break; blob = await aJpeg(c, q) }
  while (blob.size > TOPE && lado > 800) { lado -= 300; c = dibujar(img, lado); blob = await aJpeg(c, 0.6) }
  img.close()
  const datos = new Uint8Array(await blob.arrayBuffer())
  const hash = await crypto.subtle.digest('SHA-256', datos)
  return {
    datos, ancho: c.width, alto: c.height,
    huella: [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join(''),
    mini: dibujar(c, 280).toDataURL('image/jpeg', 0.6),
    portada: dibujar(c, 120).toDataURL('image/jpeg', 0.55),
  }
}

const colFotos = (tid: string, oid: string) => collection(db, 'talleres', tid, 'ordenes', oid, 'fotos')
const refArchivo = (tid: string, oid: string, fid: string) => doc(colFotos(tid, oid), fid, 'archivo', 'original')

export function guardarFoto(q: Quien, o: Orden, f: FotoLista, etapa: Foto['etapa'], lugar: string, primera: boolean) {
  const tid = q.taller.id
  const lote = writeBatch(db)
  const ref = doc(colFotos(tid, o.id))
  lote.set(ref, {
    etapa, lugar, nota: '', marcas: [], por: auth.currentUser!.uid, porNombre: q.yo.nombre, en: serverTimestamp(), enTelefono: Date.now(),
    ancho: f.ancho, alto: f.alto, bytes: f.datos.length, huella: f.huella, mini: f.mini, compartida: true,
  })
  lote.set(refArchivo(tid, o.id, ref.id), { datos: Bytes.fromUint8Array(f.datos), compartida: true })
  sumarFoto(lote, tid, o, primera ? f.portada : undefined)
  if (etapa === 'entrega') lote.update(refPublico(o.token), { entrega: arrayUnion({ id: ref.id, lugar }), actualizado: serverTimestamp() })
  contar(tid, { fotos: 1 }, lote)
  guardar(lote.commit(), 'foto', 'No se pudo guardar la foto.', ref)
  return { id: ref.id, etapa, lugar, nota: '', marcas: [] }
}

export const marcarFoto = (tid: string, oid: string, fid: string, marcas: Marca[], nota: string) =>
  guardar(updateDoc(doc(colFotos(tid, oid), fid), { marcas, nota }), 'marcar foto', 'No se pudo guardar la marca.')

export function borrarFoto(tid: string, oid: string, fid: string) {
  const lote = writeBatch(db)
  lote.delete(refArchivo(tid, oid, fid))
  lote.delete(doc(colFotos(tid, oid), fid))
  guardar(lote.commit(), 'borrar foto', 'No se pudo borrar la foto.')
}

const urls = new Map<string, string>()
export async function bytesFoto(tid: string, oid: string, fid: string): Promise<Uint8Array> {
  const ref = refArchivo(tid, oid, fid)
  const d = await getDocFromCache(ref).catch(() => getDoc(ref))
  const b = (d.exists() ? d : await getDoc(ref)).data()?.datos as Bytes | undefined
  if (!b) throw new Error('Falta el archivo de la foto')
  return b.toUint8Array()
}
export async function urlFoto(tid: string, oid: string, fid: string): Promise<string> {
  const ya = urls.get(fid)
  if (ya) return ya
  const u = URL.createObjectURL(new Blob([(await bytesFoto(tid, oid, fid)) as BlobPart], { type: 'image/jpeg' }))
  urls.set(fid, u)
  return u
}

export async function sacarYGuardar(q: Quien, o: Orden, archivo: Blob, etapa: Foto['etapa'], lugar: string, primera: boolean) {
  try { guardarFoto(q, o, await prepararFoto(archivo), etapa, lugar, primera) } catch (e) {
    registrarError(e, 'preparar foto'); avisar('Esa foto no se pudo leer. Sacala de nuevo.', 'error')
  }
}

export function useFotos(tid: string, oid: string): Foto[] | null {
  const [lista, setLista] = useState<Foto[] | null>(null)
  useEffect(() => onSnapshot(colFotos(tid, oid), (s) =>
    setLista(s.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }) as Foto).sort((a, b) => a.enTelefono - b.enTelefono || milis(a.en) - milis(b.en))),
  (e) => { registrarError(e, 'fotos'); setLista([]) }), [tid, oid])
  return lista
}
