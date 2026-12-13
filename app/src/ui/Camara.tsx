import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Image as IconoImagen, SwitchCamera, X, Zap } from 'lucide-react'
import { registrarError } from '../datos/avisador'

export interface Toma { lugar: string; archivo: Blob }

/**
 * Cámara propia: va diciendo qué fotografiar y no pide confirmar cada foto.
 * Si el navegador no da permiso, queda la cámara común del teléfono.
 */
export function Camara({ lugares, hechas = [], alSacar, cerrar }: {
  lugares: string[]; hechas?: string[]; alSacar: (t: Toma) => void; cerrar: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const archivo = useRef<HTMLInputElement>(null)
  const flujo = useRef<MediaStream | null>(null)
  const [estado, setEstado] = useState<'abriendo' | 'lista' | 'sin_permiso'>('abriendo')
  const [frente, setFrente] = useState(false)
  const [linterna, setLinterna] = useState<boolean | null>(null)
  const [tomadas, setTomadas] = useState<{ lugar: string; url: string }[]>([])
  const [destello, setDestello] = useState(false)
  const ya = [...hechas, ...tomadas.map((t) => t.lugar)]
  const [elegido, setElegido] = useState<string | null>(null)
  const lugar = elegido ?? lugares.find((l) => !ya.includes(l)) ?? 'Detalle'

  const abrir = useCallback(async () => {
    flujo.current?.getTracks().forEach((t) => t.stop())
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: frente ? 'user' : { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
      })
      if (!ref.current) { s.getTracks().forEach((t) => t.stop()); return }
      flujo.current = s
      video.current!.srcObject = s
      await video.current!.play().catch(() => {})
      const puede = (s.getVideoTracks()[0].getCapabilities?.() as { torch?: boolean } | undefined)?.torch
      setLinterna(puede ? false : null)
      setEstado('lista')
    } catch { setEstado('sin_permiso') }
  }, [frente])

  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  useEffect(() => {
    void abrir()
    return () => { flujo.current?.getTracks().forEach((t) => t.stop()); flujo.current = null }
  }, [abrir])
  const urls = useRef<string[]>([])
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const sumar = (b: Blob) => {
    const url = URL.createObjectURL(b); urls.current.push(url)
    setTomadas((t) => [...t, { lugar, url }])
    setElegido(null)
    alSacar({ lugar, archivo: b })
  }
  const disparar = () => {
    const v = video.current!
    if (!v.videoWidth) return
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight
    c.getContext('2d')!.drawImage(v, 0, 0)
    setDestello(true); setTimeout(() => setDestello(false), 120)
    navigator.vibrate?.(30)
    c.toBlob((b) => (b ? sumar(b) : registrarError('captura vacía', 'cámara')), 'image/jpeg', 0.92)
  }
  const alternarLinterna = async () => {
    const pista = flujo.current?.getVideoTracks()[0]
    const si = !linterna
    await pista?.applyConstraints({ advanced: [{ torch: si } as MediaTrackConstraintSet] }).then(() => setLinterna(si)).catch(() => setLinterna(null))
  }

  return (
    <dialog ref={ref} className="camara" aria-label="Sacar fotos" onCancel={(e) => { e.preventDefault(); cerrar() }}>
      <div className="camara-arriba">
        <button className="icono" onClick={cerrar} aria-label="Cerrar la cámara"><X /></button>
        <span className="camara-lugar" aria-live="polite">{lugar}</span>
        {linterna !== null ? <button className="icono" onClick={alternarLinterna} aria-pressed={linterna} aria-label="Linterna"><Zap fill={linterna ? 'currentColor' : 'none'} /></button> : <span style={{ width: 48 }} />}
      </div>
      <div className="camara-vista">
        <video ref={video} playsInline muted hidden={estado === 'sin_permiso'} />
        {destello && <div className="destello" />}
        {estado === 'sin_permiso' && (
          <div className="pila" style={{ padding: 24, textAlign: 'center', alignItems: 'center' }}>
            <p>No pudimos abrir la cámara acá. Podés sacar la foto con la cámara del teléfono.</p>
            <button className="boton talon grande" onClick={() => archivo.current!.click()}>Sacar foto: {lugar}</button>
          </div>
        )}
      </div>
      <div className="camara-lugares" role="group" aria-label="Qué vas a fotografiar">
        {[...lugares, 'Detalle'].map((l) => (
          <button key={l} aria-pressed={l === lugar} onClick={() => setElegido(l)}>{ya.includes(l) && <Check size={16} aria-label="Hecha" />}{l}</button>
        ))}
      </div>
      <div className="camara-abajo">
        <button className="icono" onClick={() => archivo.current!.click()} aria-label="Elegir de la galería"><IconoImagen /></button>
        <button className="disparador" onClick={disparar} disabled={estado !== 'lista'} aria-label={`Sacar foto: ${lugar}`} />
        {tomadas.length ? (
          <button className="camara-listo" onClick={cerrar}><img src={tomadas.at(-1)!.url} alt="" /><span>Listo ({tomadas.length})</span></button>
        ) : (
          <button className="icono" onClick={() => setFrente(!frente)} aria-label="Cambiar de cámara"><SwitchCamera /></button>
        )}
      </div>
      <input ref={archivo} type="file" accept="image/*" hidden multiple={estado !== 'sin_permiso'} capture={estado === 'sin_permiso' ? 'environment' : undefined}
        onChange={(e) => { for (const f of e.target.files ?? []) sumar(f); e.target.value = '' }} />
    </dialog>
  )
}
