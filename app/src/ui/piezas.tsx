import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { cerrarCartel, leerCarteles, suscribirCarteles } from '../datos/avisador'
import { ESTADOS } from '../dominio/estados'
import { limpiarSerie, verSerie } from '../dominio/texto'
import type { Estado, Rubro } from '../dominio/tipos'

export function Encabezado({ titulo, volver, children }: { titulo: ReactNode; volver?: string | true; children?: ReactNode }) {
  const ir = useNavigate()
  const atras = () => (volver === true || (window.history.state?.idx ?? 0) > 0 ? ir(-1) : ir(volver!))
  return (
    <header className="encabezado">
      {volver && <button className="icono" style={{ marginLeft: -12 }} onClick={atras} aria-label="Volver"><ArrowLeft /></button>}
      <h1 className="corta">{titulo}</h1>
      {children}
    </header>
  )
}

export function Campo({ rotulo, ayuda, mal, children }: { rotulo: string; ayuda?: ReactNode; mal?: string | null; children: ReactNode }) {
  return (
    <label className="campo">
      <span>{rotulo}</span>
      {children}
      {mal ? <span className="mal" role="alert">{mal}</span> : ayuda ? <span className="ayuda">{ayuda}</span> : null}
    </label>
  )
}

export function Opciones<T extends string | number>({ rotulo, valores, elegido, alElegir }: {
  rotulo: string; valores: { valor: T; texto: string }[]; elegido: T | T[] | null; alElegir: (v: T) => void
}) {
  const si = (v: T) => (Array.isArray(elegido) ? elegido.includes(v) : elegido === v)
  return (
    <div className="opciones" role="group" aria-label={rotulo}>
      {valores.map((o) => (
        <button key={o.valor} type="button" className="opcion" aria-pressed={si(o.valor)} onClick={() => alElegir(o.valor)}>{o.texto}</button>
      ))}
    </div>
  )
}

export function Segmentos<T extends string | number>({ rotulo, valores, elegido, alElegir }: {
  rotulo: string; valores: { valor: T; texto: string }[]; elegido: T | null; alElegir: (v: T) => void
}) {
  return (
    <div className="segmentos" role="group" aria-label={rotulo}>
      {valores.map((o) => (
        <button key={String(o.valor)} type="button" aria-pressed={elegido === o.valor} onClick={() => alElegir(o.valor)}>{o.texto}</button>
      ))}
    </div>
  )
}

/** Panel que sube desde abajo en el teléfono y va centrado en la PC. */
export function Hoja({ titulo, cerrar, children, ancha }: { titulo: string; cerrar: () => void; children: ReactNode; ancha?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={ref} className={`hoja${ancha ? ' ancha' : ''}`} aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); cerrar() }}
      onClick={(e) => { if (e.target === ref.current) cerrar() }}>
      <div className="hoja-int">
        <div className="hoja-cab">
          <h2 id={id}>{titulo}</h2>
          <button className="icono" onClick={cerrar} aria-label="Cerrar" type="button"><X /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Confirmar({ titulo, texto, boton, peligro, hacer, cerrar }: {
  titulo: string; texto: string; boton: string; peligro?: boolean; hacer: () => void; cerrar: () => void
}) {
  return (
    <Hoja titulo={titulo} cerrar={cerrar}>
      <p>{texto}</p>
      <div className="fila">
        <button className="boton crece" onClick={cerrar}>Cancelar</button>
        <button className={`boton crece ${peligro ? 'peligro' : 'lleno'}`} onClick={() => { hacer(); cerrar() }}>{boton}</button>
      </div>
    </Hoja>
  )
}

export const EstadoVer = ({ estado }: { estado: Estado }) => <span className={`estado ${ESTADOS[estado].tono}`}>{ESTADOS[estado].nombre}</span>

/** `corta`: en las listas, un IMEI entero no deja lugar para el modelo. Alcanza con el final. */
export function Serie({ serie, rubro, corta }: { serie: string; rubro: Rubro; corta?: boolean }) {
  if (!serie) return null
  if (rubro !== 'mecanica') return <span className="serie-texto num">{corta && serie.length > 10 ? `…${serie.slice(-6)}` : serie}</span>
  const vieja = /^([A-Z]{3}\d{3}|\d{3}[A-Z]{3})$/.test(limpiarSerie(serie))
  return <span className={`patente num${vieja ? ' vieja' : ''}`}>{verSerie(serie, rubro)}</span>
}

export const Vacio = ({ children }: { children: ReactNode }) => <div className="vacio">{children}</div>

/** Con poca señal, entrar puede tardar: que no parezca que se trabó. */
export function SiTarda({ ms = 7000 }: { ms?: number }) {
  const [ver, setVer] = useState(false)
  useEffect(() => { const t = setTimeout(() => setVer(true), ms); return () => clearTimeout(t) }, [ms])
  return ver ? <p className="aviso ambar" role="status">Está tardando. Fijate si hay señal: apenas vuelva, sigue solo. No cierres esta pantalla.</p> : null
}

/** Espera un momento antes de mostrarse, para que no parpadee. */
export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  const [ver, setVer] = useState(false)
  const [lento, setLento] = useState(false)
  useEffect(() => {
    const a = setTimeout(() => setVer(true), 350); const b = setTimeout(() => setLento(true), 9000)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [])
  return <div className="cargando" role="status">{ver && (lento ? 'Está tardando. Puede que no haya señal…' : texto)}</div>
}

export function Carteles() {
  const lista = useSyncExternalStore(suscribirCarteles, leerCarteles)
  return (
    <div className="carteles" aria-live="polite">
      {lista.map((c) => (
        <div key={c.id} className={`cartel ${c.tono}`}>
          <span>{c.texto}</span>
          {c.accion && <button onClick={() => { c.accion!.hacer(); cerrarCartel(c.id) }}>{c.accion.texto}</button>}
        </div>
      ))}
    </div>
  )
}

export function useConSenial() {
  return useSyncExternalStore(
    (f) => { addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f) } },
    () => navigator.onLine)
}
export function useEsPC() {
  const q = '(min-width: 980px)'
  return useSyncExternalStore((f) => { const m = matchMedia(q); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, () => matchMedia(q).matches)
}
