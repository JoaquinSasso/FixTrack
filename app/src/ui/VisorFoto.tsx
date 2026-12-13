import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight, MapPin, Trash2, X } from 'lucide-react'
import { borrarFoto, marcarFoto, urlFoto } from '../datos/fotos'
import { milis } from '../datos/ordenes'
import { fechaLarga } from '../dominio/texto'
import { Confirmar } from './piezas'
import type { Foto } from '../dominio/tipos'

export function VisorFoto({ tid, oid, fotos, inicial, editable, cerrar }: {
  tid: string; oid: string; fotos: Foto[]; inicial: string; editable: (f: Foto) => boolean; cerrar: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [id, setId] = useState(inicial)
  const [url, setUrl] = useState<string | null>(null)
  const [falla, setFalla] = useState(false)
  const [borrar, setBorrar] = useState(false)
  const i = fotos.findIndex((f) => f.id === id)
  const f = fotos[i]
  const [nota, setNota] = useState(f?.nota ?? '')
  const puede = !!f && editable(f)

  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  useEffect(() => {
    let vivo = true
    setUrl(null); setFalla(false)
    urlFoto(tid, oid, id).then((u) => vivo && setUrl(u)).catch(() => vivo && setFalla(true))
    return () => { vivo = false }
  }, [tid, oid, id])
  if (!f) return null
  const guardarNota = () => { if (puede && nota !== f.nota) marcarFoto(tid, oid, f.id, f.marcas, nota.trim()) }
  const ir = (n: number) => { guardarNota(); const x = fotos[(i + n + fotos.length) % fotos.length]; setId(x.id); setNota(x.nota) }
  const salir = () => { guardarNota(); cerrar() }

  return (
    <dialog ref={ref} className="camara visor" aria-label={`Foto: ${f.lugar}`} onCancel={(e) => { e.preventDefault(); salir() }}
      onKeyDown={(e) => { if (e.target instanceof HTMLInputElement) return; if (e.key === 'ArrowLeft') ir(-1); if (e.key === 'ArrowRight') ir(1) }}>
      <div className="camara-arriba">
        <button className="icono" onClick={salir} aria-label="Cerrar"><X /></button>
        <span className="camara-lugar">{f.lugar} <span className="num" style={{ opacity: 0.75, fontWeight: 400 }}>{i + 1} de {fotos.length}</span></span>
        {puede ? <button className="icono" onClick={() => setBorrar(true)} aria-label="Borrar la foto"><Trash2 /></button> : <span style={{ width: 48 }} />}
      </div>
      <div className="camara-vista">
        {fotos.length > 1 && <button className="icono paso izq" onClick={() => ir(-1)} aria-label="Foto anterior"><ChevronLeft /></button>}
        <div className="marco-foto" style={{ '--prop': f.ancho / f.alto } as CSSProperties} onClick={(e) => {
          if (!puede || (e.target as HTMLElement).closest('button')) return
          const r = e.currentTarget.getBoundingClientRect()
          marcarFoto(tid, oid, f.id, [...f.marcas, { x: +((e.clientX - r.left) / r.width).toFixed(4), y: +((e.clientY - r.top) / r.height).toFixed(4) }], nota.trim())
        }}>
          <img src={url ?? f.mini} alt={f.nota || f.lugar} style={{ filter: url ? undefined : 'blur(4px)' }} />
          {f.marcas.map((m, n) => (
            <button key={n} className="marca" style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%` }} disabled={!puede} aria-label={puede ? `Quitar marca ${n + 1}` : `Marca ${n + 1}`}
              onClick={() => marcarFoto(tid, oid, f.id, f.marcas.filter((_, k) => k !== n), nota.trim())}>{n + 1}</button>
          ))}
        </div>
        {fotos.length > 1 && <button className="icono paso der" onClick={() => ir(1)} aria-label="Foto siguiente"><ChevronRight /></button>}
      </div>
      <div className="visor-pie">
        {falla && <p>La foto completa se ve cuando haya señal.</p>}
        {puede ? <>
          <p className="chico"><MapPin size={16} style={{ verticalAlign: '-3px' }} /> Tocá la foto para marcar un golpe o un rayón.</p>
          <input className="entrada" aria-label="Nota de la foto" placeholder="Nota (por ejemplo: rayón en la puerta)" maxLength={200} value={nota} onChange={(e) => setNota(e.target.value)} onBlur={guardarNota} />
        </> : f.nota && <p className="fuerte">{f.nota}</p>}
        <p className="chico num" style={{ opacity: 0.8 }}>{f.porNombre} · {fechaLarga(milis(f.en))}</p>
      </div>
      {borrar && <Confirmar titulo="¿Borrar esta foto?" texto="No se puede recuperar." boton="Borrar" peligro cerrar={() => setBorrar(false)}
        hacer={() => { borrarFoto(tid, oid, f.id); if (fotos.length === 1) cerrar(); else { const x = fotos[i === 0 ? 1 : i - 1]; setId(x.id); setNota(x.nota) } }} />}
    </dialog>
  )
}

export function Miniaturas({ fotos, abrir }: { fotos: Foto[]; abrir: (id: string) => void }) {
  return (
    <div className="grilla-fotos">
      {fotos.map((f) => (
        <button type="button" key={f.id} className="miniatura" onClick={() => abrir(f.id)} aria-label={`Ver foto: ${f.lugar}${f.nota ? `, ${f.nota}` : ''}`}>
          <img src={f.mini} alt="" /><span>{f.lugar}</span>
          {f.marcas.map((m, n) => <i key={n} style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%` }} />)}
        </button>
      ))}
    </div>
  )
}
