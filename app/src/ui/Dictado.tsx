import { useEffect, useRef, useState } from 'react'
import { Mic, Square } from 'lucide-react'
import { avisar } from '../datos/avisador'

interface Resultado { isFinal: boolean; 0: { transcript: string } }
interface Reconocedor {
  lang: string; continuous: boolean; interimResults: boolean
  onresult: (e: { resultIndex: number; results: ArrayLike<Resultado> }) => void
  onend: () => void
  onerror: (e: { error: string }) => void
  start: () => void; stop: () => void; abort: () => void
}
const W = window as unknown as Record<string, new () => Reconocedor>
const Clase = W.SpeechRecognition ?? W.webkitSpeechRecognition
export const sePuedeDictar = !!Clase

/** Pasa la voz a texto y lo va agregando al final de lo que ya estaba escrito. */
export function useDictado(texto: string, poner: (t: string) => void) {
  const [escuchando, setEscuchando] = useState(false)
  const [uso, setUso] = useState(false)
  const rec = useRef<Reconocedor | null>(null)
  const base = useRef('')
  useEffect(() => () => rec.current?.abort(), [])

  const empezar = () => {
    if (!Clase) return
    if (!navigator.onLine) { avisar('Para dictar hace falta señal. Podés escribirlo.', 'error'); return }
    const r = new Clase()
    r.lang = 'es-AR'; r.continuous = true; r.interimResults = true
    base.current = texto.trim()
    r.onresult = (e) => {
      let firme = ''; let parcial = ''
      for (let i = 0; i < e.results.length; i++) {
        const t = e.results[i][0].transcript
        // Android repite el texto acumulado en cada resultado final.
        if (e.results[i].isFinal) firme = t.trim().startsWith(firme.trim()) ? t : firme + ' ' + t
        else parcial += t
      }
      const todo = (firme + ' ' + parcial).replace(/\s+/g, ' ').trim()
      const b = base.current
      poner(b ? `${b}${/[.,;:!?]$/.test(b) ? '' : '.'} ${todo.charAt(0).toUpperCase()}${todo.slice(1)}` : todo.charAt(0).toUpperCase() + todo.slice(1))
    }
    r.onend = () => { setEscuchando(false); rec.current = null }
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') avisar('Falta el permiso del micrófono. Activalo en los ajustes del navegador.', 'error')
      else if (e.error !== 'no-speech' && e.error !== 'aborted') avisar('No se pudo escuchar. Probá de nuevo o escribilo.', 'error')
    }
    rec.current = r
    try { r.start(); setEscuchando(true); setUso(true) } catch { setEscuchando(false) }
  }
  return { escuchando, uso, empezar, parar: () => rec.current?.stop() }
}

/** Cuadro de texto con botón de micrófono. */
export function TextoDictado({ valor, poner, alDictar, ...resto }: {
  valor: string; poner: (t: string) => void; alDictar?: () => void; placeholder?: string; rows?: number; autoFocus?: boolean; id?: string; 'aria-label'?: string
}) {
  const d = useDictado(valor, poner)
  return (
    <div className="con-boton">
      <textarea className="entrada" value={valor} onChange={(e) => poner(e.target.value)} {...resto} />
      {sePuedeDictar && (
        <button type="button" className={`icono microfono${d.escuchando ? ' activo' : ''}`} aria-pressed={d.escuchando}
          aria-label={d.escuchando ? 'Dejar de dictar' : 'Dictar'}
          onClick={() => { if (d.escuchando) d.parar(); else { d.empezar(); alDictar?.() } }}>
          {d.escuchando ? <Square fill="currentColor" size={18} /> : <Mic />}
        </button>
      )}
      {d.escuchando && <span className="escuchando" role="status">Te escucho…</span>}
    </div>
  )
}
