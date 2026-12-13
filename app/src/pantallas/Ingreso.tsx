import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Camera, Lock } from 'lucide-react'
import { useTaller } from '../datos/sesion'
import { useOrden } from '../datos/vivo'
import { milis, refOrden, sellarIngreso } from '../datos/ordenes'
import { sacarYGuardar, useFotos } from '../datos/fotos'
import { avisar, guardar } from '../datos/avisador'
import { updateDoc } from 'firebase/firestore'
import { Campo, Cargando, Encabezado, Hoja, Segmentos, Vacio } from '../ui/piezas'
import { Camara } from '../ui/Camara'
import { Firma } from '../ui/Firma'
import { Miniaturas, VisorFoto } from '../ui/VisorFoto'
import { TextoDictado } from '../ui/Dictado'
import { RUBROS } from '../dominio/rubros'
import { fechaLarga, tituloEquipo } from '../dominio/texto'
import type { Ingreso, Orden } from '../dominio/tipos'

export function PantallaIngreso() {
  const { oid = '' } = useParams()
  const o = useOrden(oid)
  if (o === undefined) return <Cargando />
  if (!o) return <main className="pagina"><Encabezado titulo="Ingreso" volver="/" /><Vacio>No encontramos esta orden.</Vacio></main>
  return <Formulario key={o.id} o={o} />
}

function Formulario({ o }: { o: Orden }) {
  const { taller, yo, tid, vencido } = useTaller()
  const ir = useNavigate()
  const [q] = useSearchParams()
  const nueva = q.has('nueva')
  const r = RUBROS[taller.rubro]
  const fotos = useFotos(tid, o.id)
  const deIngreso = (fotos ?? []).filter((f) => f.etapa === 'ingreso')
  const [d, setD] = useState<Ingreso>(o.ingreso)
  const [camara, setCamara] = useState(false)
  const [ver, setVer] = useState<string | null>(null)
  const [cerrando, setCerrando] = useState(false)
  const sellado = !!o.ingreso.selladoEn
  const tocado = useRef(false)

  const poner = (c: Partial<Ingreso>) => { tocado.current = true; setD((x) => ({ ...x, ...c })) }
  // Se guarda solo mientras se completa.
  useEffect(() => {
    if (!tocado.current || sellado) return
    const t = setTimeout(() => { tocado.current = false; guardar(updateDoc(refOrden(tid, o.id), { ingreso: { ...d, selladoEn: null } }), 'ingreso') }, 700)
    return () => clearTimeout(t)
  }, [d, sellado, tid, o.id])
  // Si sale antes de ese guardado, se guarda al irse.
  const ultimo = useRef({ d, sellado }); ultimo.current = { d, sellado }
  useEffect(() => () => {
    if (tocado.current && !ultimo.current.sellado) guardar(updateDoc(refOrden(tid, o.id), { ingreso: { ...ultimo.current.d, selladoEn: null } }), 'ingreso')
  }, [tid, o.id])
  // Lo que cargue otro compañero aparece mientras uno no esté escribiendo.
  useEffect(() => { if (!tocado.current) setD(o.ingreso) }, [o.ingreso])

  if (sellado) {
    return (
      <main className="pagina">
        <Encabezado titulo="Ingreso cerrado" volver={`/orden/${o.id}`} />
        <div className="aviso verde"><p><Lock size={18} style={{ verticalAlign: '-3px' }} /> Lo cerró {o.ingreso.selladoPor} el {fechaLarga(milis(o.ingreso.selladoEn))}. Ya no se puede modificar.</p></div>
        <button className="boton lleno grande" onClick={() => ir(`/orden/${o.id}`, { replace: true })}>Ver la orden</button>
      </main>
    )
  }
  return (
    <main className="pagina" style={{ gap: 20 }}>
      <Encabezado titulo={nueva ? 'Cómo entró' : 'Control de ingreso'} volver={`/orden/${o.id}`}>
        {nueva && <button className="boton limpio" onClick={() => ir(`/orden/${o.id}`, { replace: true })}>Después</button>}
      </Encabezado>
      {nueva && <p className="suave" style={{ marginTop: -8 }}>La orden de {tituloEquipo(o.equipo)} ya está guardada. Completá lo que puedas: es tu respaldo si hay un reclamo.</p>}

      <section className="pila" aria-labelledby="f"><h2 id="f">Fotos</h2>
        <div className="grilla-mezcla">
          <Miniaturas fotos={deIngreso} abrir={setVer} />
          <button className="boton" onClick={() => setCamara(true)} disabled={vencido}><Camera size={20} />{deIngreso.length ? 'Sacar más' : 'Sacar fotos'}</button>
        </div>
        {deIngreso.length > 0 && <p className="suave chico">Tocá una foto para marcar golpes o rayones.</p>}
      </section>

      {r.kilometros && (
        <section className="pila" aria-label="Tablero">
          <Campo rotulo="Kilómetros"><input className="entrada num" inputMode="numeric" maxLength={7} value={d.km ?? ''} onChange={(e) => poner({ km: e.target.value.replace(/\D/g, '') })} /></Campo>
          <div className="campo"><span>Combustible</span><Segmentos rotulo="Combustible" elegido={d.combustible ?? null} alElegir={(v) => poner({ combustible: v })} valores={['Reserva', '1/4', '1/2', '3/4', 'Lleno'].map((texto, valor) => ({ valor, texto }))} /></div>
        </section>
      )}

      <section className="tarjeta" style={{ gap: 0, paddingBlock: 4 }} aria-label="Control">
        {r.control.map((c) => c.tipo === 'si_no' ? (
          <div key={c.id} className="control"><span id={`c-${c.id}`}>{c.texto}</span>
            <div className="si-no" role="group" aria-labelledby={`c-${c.id}`}>
              {([[true, 'Sí'], [false, 'No']] as const).map(([v, t]) => (
                <button key={t} aria-pressed={d.control[c.id] === v} onClick={() => { const n = { ...d.control }; if (n[c.id] === v) delete n[c.id]; else n[c.id] = v; poner({ control: n }) }}>{t}</button>
              ))}
            </div>
          </div>
        ) : (
          <label key={c.id} className="control texto"><span>{c.texto}</span>
            <input className="entrada" maxLength={120} placeholder="Ninguno" value={String(d.control[c.id] ?? '')} onChange={(e) => poner({ control: { ...d.control, [c.id]: e.target.value } })} />
          </label>
        ))}
      </section>

      <section className="pila junta"><h2 id="notas">Observaciones</h2>
        <TextoDictado aria-label="Observaciones" valor={d.notas} poner={(t) => poner({ notas: t })} rows={2} placeholder="Algo más que quieras dejar anotado" /></section>

      <div className="pie"><button className="boton lleno grande" disabled={vencido} onClick={() => setCerrando(true)}><Lock size={20} />Cerrar el ingreso</button></div>

      {camara && <Camara lugares={r.fotos} hechas={deIngreso.map((f) => f.lugar)} cerrar={() => setCamara(false)}
        alSacar={(t) => void sacarYGuardar({ taller, yo }, o, t.archivo, 'ingreso', t.lugar, !o.portada && !deIngreso.length)} />}
      {ver && <VisorFoto tid={tid} oid={o.id} fotos={deIngreso} inicial={ver} editable={() => !vencido} cerrar={() => setVer(null)} />}
      {cerrando && <Cerrar o={o} d={d} nFotos={deIngreso.length} cerrar={() => setCerrando(false)} hecho={(firma, firmante) => {
        tocado.current = false
        sellarIngreso({ taller, yo }, o, { ...d, firma, firmante }, fotos ?? [])
        avisar('Ingreso cerrado')
        ir(`/orden/${o.id}`, { replace: true })
      }} />}
    </main>
  )
}

function Cerrar({ o, nFotos, cerrar, hecho }: { o: Orden; d: Ingreso; nFotos: number; cerrar: () => void; hecho: (firma: string | null, firmante: string) => void }) {
  const [firma, setFirma] = useState<string | null>(null)
  const [firmar, setFirmar] = useState(false)
  const [nombre, setNombre] = useState(o.cliente.nombre)
  return (
    <Hoja titulo="Cerrar el ingreso" cerrar={cerrar}>
      <p>Queda fijo con la fecha y la hora{nFotos ? `, con ${nFotos === 1 ? '1 foto' : `${nFotos} fotos`}` : ''}. Después nadie puede cambiarlo, ni vos. Eso es lo que lo hace valer como respaldo.</p>
      {!nFotos && <p className="aviso ambar">No sacaste ninguna foto. Sin fotos es más difícil defenderte de un reclamo.</p>}
      {firmar ? (
        <div className="pila">
          <Campo rotulo="Quién firma"><input className="entrada" maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} /></Campo>
          <Firma alCambiar={setFirma} />
          <button className="boton lleno grande" disabled={!firma || !nombre.trim()} onClick={() => hecho(firma, nombre.trim())}>Cerrar con esta firma</button>
        </div>
      ) : (
        <div className="pila">
          <button className="boton lleno grande" onClick={() => hecho(null, '')}>Cerrar y mandarle el link</button>
          <p className="suave chico">El cliente ve las fotos en su teléfono y toca «Está todo bien».</p>
          <button className="boton grande" onClick={() => setFirmar(true)}>Está acá: que firme ahora</button>
        </div>
      )}
    </Hoja>
  )
}
