import { dia } from './texto'
import type { ProximoService } from './tipos'

const MEDIODIA = 'T15:00:00Z'
export const verFecha = (f: string) => new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Argentina/Buenos_Aires' }).format(Date.parse(f + MEDIODIA))
export const enDias = (n: number, ahora = Date.now()) => dia(ahora + n * 864e5)
export const leToca = (s: ProximoService | null | undefined, hoy = dia(Date.now())) => !!s?.fecha && s.fecha <= hoy

/** "12 mar 2027, a los 94.200 km" */
export function proximoService(s: ProximoService): string {
  const km = !s.km ? '' : s.km.startsWith('+') ? `en ${Number(s.km.slice(1)).toLocaleString('es-AR')} km` : `a los ${Number(s.km).toLocaleString('es-AR')} km`
  return [s.fecha && verFecha(s.fecha), km].filter(Boolean).join(', ')
}
