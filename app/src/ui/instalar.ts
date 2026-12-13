interface EventoInstalar extends Event { prompt: () => Promise<void> }
let guardado: EventoInstalar | null = null
const oyentes = new Set<() => void>()
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); guardado = e as EventoInstalar; oyentes.forEach((f) => f()) })
addEventListener('appinstalled', () => { guardado = null; oyentes.forEach((f) => f()) })
export const suscribirInstalar = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f) } }
export const sePuedeInstalar = () => guardado !== null
export const instalar = () => guardado?.prompt()
export const instalada = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
export const esIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
