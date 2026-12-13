import { useEffect, useRef, type PointerEvent } from 'react'

/** Recuadro para firmar con el dedo. Devuelve la firma como imagen liviana. */
export function Firma({ alCambiar }: { alCambiar: (png: string | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const ultimo = useRef<{ x: number; y: number } | null>(null)
  const largo = useRef(0)
  useEffect(() => {
    const c = ref.current!
    c.width = 600; c.height = 220
    const g = c.getContext('2d')!
    g.lineWidth = 4; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#141d33'
  }, [])
  const punto = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * 600, y: ((e.clientY - r.top) / r.height) * 220 }
  }
  const mover = (e: PointerEvent) => {
    if (!ultimo.current) return
    const p = punto(e); const g = ref.current!.getContext('2d')!
    g.beginPath(); g.moveTo(ultimo.current.x, ultimo.current.y); g.lineTo(p.x, p.y); g.stroke()
    largo.current += Math.hypot(p.x - ultimo.current.x, p.y - ultimo.current.y)
    ultimo.current = p
  }
  const soltar = () => { if (ultimo.current && largo.current > 60) alCambiar(ref.current!.toDataURL('image/png')); ultimo.current = null }
  return (
    <div className="firma">
      <canvas ref={ref} aria-label="Firmá acá con el dedo" role="img" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); ultimo.current = punto(e) }} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar} />
      <button type="button" className="boton limpio" onClick={() => { ref.current!.getContext('2d')!.clearRect(0, 0, 600, 220); largo.current = 0; alCambiar(null) }}>Borrar firma</button>
    </div>
  )
}
