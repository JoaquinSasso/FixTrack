import type { EquipoRef, Rubro } from './tipos'

export const sinTildes = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
export const digitos = (s: string) => s.replace(/\D/g, '')

/**
 * Lleva un teléfono argentino al formato que usa WhatsApp: 549 + área + número.
 * `area` es la característica del taller, para cuando escriben solo el número local.
 * Devuelve null si no llega a ser un número completo.
 */
export function telefono(crudo: string, area = ''): string | null {
  const internacional = crudo.trim().startsWith('+')
  let d = digitos(crudo)
  if (d.startsWith('00')) d = d.slice(2)
  if (internacional && !d.startsWith('54')) return d.length >= 8 ? d : null
  if (d.startsWith('54') && d.length >= 12) d = d.slice(2)
  if (d.startsWith('9') && d.length === 11) d = d.slice(1)
  if (d.startsWith('0')) d = d.slice(1)
  if (d.length === 12) {
    // 264 15 528 8667: el 15 va después de una característica de 2 a 4 cifras.
    for (const n of [2, 3, 4]) if (d.slice(n, n + 2) === '15') { d = d.slice(0, n) + d.slice(n + 2); break }
  }
  if (d.length < 10 && area) {
    if (d.startsWith('15') && area.length + d.length - 2 === 10) d = d.slice(2)
    if (area.length + d.length === 10) d = area + d
  }
  return d.length === 10 ? '549' + d : null
}

const AREAS2 = ['11']
const AREAS3 = ['220', '221', '223', '230', '236', '237', '249', '260', '261', '263', '264', '266', '280', '291', '294', '297', '298', '299', '336', '341', '342', '343', '345', '348', '351', '353', '358', '362', '364', '370', '376', '379', '380', '381', '383', '385', '387', '388']
export function caracteristica(tel: string): string {
  const d = tel.startsWith('549') ? tel.slice(3) : tel
  if (AREAS2.includes(d.slice(0, 2))) return d.slice(0, 2)
  if (AREAS3.includes(d.slice(0, 3))) return d.slice(0, 3)
  return d.slice(0, 4)
}

export function verTelefono(tel: string): string {
  if (!tel.startsWith('549') || tel.length !== 13) return tel ? '+' + tel : ''
  const a = caracteristica(tel); const n = tel.slice(3 + a.length)
  return `${a} ${n.slice(0, n.length - 4)}-${n.slice(-4)}`
}

export const limpiarSerie = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')

/** AB123CD → AB 123 CD, ABC123 → ABC 123, A123BCD (moto) → A 123 BCD. */
export function verSerie(serie: string, rubro: Rubro): string {
  const s = limpiarSerie(serie)
  if (rubro !== 'mecanica') return s
  const m = s.match(/^([A-Z]{2})(\d{3})([A-Z]{2})$/) ?? s.match(/^([A-Z]{3})(\d{3})$/)
    ?? s.match(/^([A-Z])(\d{3})([A-Z]{3})$/) ?? s.match(/^(\d{3})([A-Z]{3})$/)
  return m ? m.slice(1).join(' ') : s
}

export function tituloEquipo(e: EquipoRef): string {
  const t = [e.marca, e.modelo].filter(Boolean).join(' ').trim()
  return t || e.tipo || 'Sin datos'
}

export const plata = (n: number) => '$' + Math.round(n || 0).toLocaleString('es-AR')
/** "45.000" o "45000" → 45000. Los centavos no se usan. */
export const leerPlata = (s: string) => Number(digitos(s.split(',')[0])) || 0

export function hace(ms: number, ahora = Date.now()): string {
  const min = Math.floor((ahora - ms) / 60000)
  if (min < 1) return 'recién'
  if (min < 60) return `hace ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.floor(h / 24)
  return d === 1 ? 'hace 1 día' : `hace ${d} días`
}
const ZONA = 'America/Argentina/Buenos_Aires'
export const hora = (ms: number) => new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONA }).format(ms)
export const fecha = (ms: number) => new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', timeZone: ZONA }).format(ms)
export const fechaLarga = (ms: number) =>
  new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: ZONA }).format(ms)
/** AAAA-MM-DD con la hora de acá: en UTC, desde las 21 ya sería mañana. */
export const dia = (ms: number) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(ms)
export const diaClave = (ms: number) => dia(ms).replaceAll('-', '')
export const cuando = (ms: number, ahora = Date.now()) =>
  diaClave(ms) === diaClave(ahora) ? hora(ms) : `${fecha(ms)}, ${hora(ms)}`

const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
/** Código corto para nombrar una orden antes de que tenga número. Sin 0/O ni 1/I/L. */
export const codigoCorto = () => [...crypto.getRandomValues(new Uint8Array(4))].map((b) => ABC[b % ABC.length]).join('')
export const secreto = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('')
