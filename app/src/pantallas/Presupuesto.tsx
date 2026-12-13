import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { History, Plus, Trash2 } from 'lucide-react'
import { useTaller } from '../datos/sesion'
import { useOrden } from '../datos/vivo'
import { enviarPresupuesto, guardarDinero, marcarAvisado, totalItems, useDinero, useEventos } from '../datos/ordenes'
import { avisar } from '../datos/avisador'
import { Campo, Cargando, Encabezado, Segmentos, Vacio } from '../ui/piezas'
import { Versiones } from './Versiones'
import { linkWhatsapp, mensaje } from '../dominio/mensajes'
import { leerPlata, plata, tituloEquipo } from '../dominio/texto'
import type { Dinero, Item, Orden } from '../dominio/tipos'

export function Presupuesto() {
  const { oid = '' } = useParams()
  const { tid, vePrecios } = useTaller()
  const o = useOrden(oid)
  const d = useDinero(tid, oid, vePrecios)
  if (!vePrecios) return <Navigate to={`/orden/${oid}`} replace />
  if (o === undefined || d === undefined) return <Cargando />
  if (!o) return <main className="pagina"><Encabezado titulo="Presupuesto" volver="/" /><Vacio>No encontramos esta orden.</Vacio></main>
  return <Formulario key={o.id} o={o} inicial={d} />
}

type Renglon = { id: number; detalle: string; cantidad: string; precio: string; tipo: Item['tipo'] }
let sec = 0
const nuevo = (tipo: Item['tipo'] = 'repuesto'): Renglon => ({ id: ++sec, detalle: '', cantidad: '1', precio: '', tipo })

function Formulario({ o, inicial }: { o: Orden; inicial: Dinero | null }) {
  const { taller, yo, vencido } = useTaller()
  const q = { taller, yo }
  const ir = useNavigate()
  const [l, setL] = useState<Renglon[]>(() => inicial?.items?.length
    ? inicial.items.map((i) => ({ id: ++sec, detalle: i.detalle, cantidad: String(i.cantidad), precio: String(i.precio), tipo: i.tipo }))
    : [{ ...nuevo('mano'), detalle: 'Mano de obra' }])
  const [nota, setNota] = useState(inicial?.nota ?? '')
  const [versiones, setVersiones] = useState(false)
  const eventos = useEventos(taller.id, o.id)
  const tocado = useRef(false)
  const items: Item[] = l.filter((x) => x.detalle.trim() || leerPlata(x.precio)).map((x) => ({ detalle: x.detalle.trim() || (x.tipo === 'mano' ? 'Mano de obra' : 'Repuesto'), cantidad: Math.max(1, Number(x.cantidad) || 1), precio: leerPlata(x.precio), tipo: x.tipo }))
  const total = totalItems(items)
  const datos: Dinero = { items, total, nota: nota.trim() }
  const poner = (id: number, c: Partial<Renglon>) => { tocado.current = true; setL((x) => x.map((r) => (r.id === id ? { ...r, ...c } : r))) }

  const ultimo = useRef(datos); ultimo.current = datos
  // Se guarda solo al salir, aunque no se haya enviado.
  useEffect(() => () => { if (tocado.current && !vencido) guardarDinero(q, o, ultimo.current) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const enviar = (porWhatsapp: boolean) => {
    tocado.current = false
    enviarPresupuesto(q, o, datos)
    if (porWhatsapp) {
      open(linkWhatsapp(o.cliente.telefono, mensaje('presupuesto', o, taller)), '_blank', 'noopener')
      marcarAvisado(q, { ...o, aviso: 'presupuesto' }, 'presupuesto')
    } else avisar('Presupuesto guardado')
    ir(`/orden/${o.id}`, { replace: true })
  }
  return (
    <main className="pagina">
      <Encabezado titulo={`Presupuesto · ${tituloEquipo(o.equipo)}`} volver={`/orden/${o.id}`} />
      {o.presupuesto.estado === 'enviado' && <p className="aviso ambar">Ya le mandaste un presupuesto. Si lo cambiás, el cliente tiene que aprobarlo de nuevo.</p>}
      {o.presupuesto.estado === 'aprobado' && <p className="aviso verde">El cliente aprobó la versión {o.presupuesto.version}. Si lo cambiás, vuelve a pedirle la aprobación.</p>}
      {o.presupuesto.version > 0 && <button className="boton limpio" style={{ alignSelf: 'flex-start' }} onClick={() => setVersiones(true)}><History size={20} />{o.presupuesto.version === 1 ? 'Ver el que mandaste' : `Ver las ${o.presupuesto.version} versiones`}</button>}
      <ul className="pila">
        {l.map((x, i) => (
          <li key={x.id} className="tarjeta item">
            <div className="fila">
              <div className="crece"><Segmentos rotulo={`Tipo del renglón ${i + 1}`} elegido={x.tipo} alElegir={(tipo) => poner(x.id, { tipo, ...(tipo === 'mano' && !x.detalle ? { detalle: 'Mano de obra' } : {}) })} valores={[{ valor: 'repuesto', texto: 'Repuesto' }, { valor: 'mano', texto: 'Mano de obra' }]} /></div>
              <button className="icono" aria-label={`Quitar el renglón ${i + 1}`} onClick={() => { tocado.current = true; setL((y) => y.filter((r) => r.id !== x.id)) }}><Trash2 size={20} /></button>
            </div>
            <Campo rotulo="Detalle"><input className="entrada" maxLength={120} value={x.detalle} onChange={(e) => poner(x.id, { detalle: e.target.value })} /></Campo>
            <div className="item-numeros">
              <Campo rotulo="Cantidad"><input className="entrada num" inputMode="numeric" maxLength={4} value={x.cantidad} onChange={(e) => poner(x.id, { cantidad: e.target.value.replace(/\D/g, '') })} /></Campo>
              <Campo rotulo="Precio"><input className="entrada num" inputMode="numeric" placeholder="$0" value={x.precio && plata(leerPlata(x.precio))} onChange={(e) => poner(x.id, { precio: e.target.value })} /></Campo>
            </div>
          </li>
        ))}
      </ul>
      <button className="boton" onClick={() => setL((x) => [...x, nuevo(x.some((r) => r.tipo === 'repuesto') || x.length < 2 ? 'repuesto' : 'mano')])}><Plus size={20} />Agregar un renglón</button>
      <Campo rotulo="Nota para el cliente (opcional)"><textarea className="entrada" rows={2} maxLength={500} placeholder="Por ejemplo: precio válido por 7 días" value={nota} onChange={(e) => { tocado.current = true; setNota(e.target.value) }} /></Campo>
      <div className="fila total"><span>Total</span><span className="num">{plata(total)}</span></div>
      <div className="pie" style={{ flexWrap: 'wrap' }}>
        {o.cliente.telefono && <button className="boton lleno grande" style={{ flexBasis: '100%' }} disabled={!total || vencido} onClick={() => enviar(true)}>Mandar por WhatsApp</button>}
        <button className="boton" disabled={!total || vencido} onClick={() => enviar(false)}>Guardar sin mandarlo</button>
      </div>
      {versiones && <Versiones o={o} eventos={eventos ?? []} cerrar={() => setVersiones(false)} />}
    </main>
  )
}
