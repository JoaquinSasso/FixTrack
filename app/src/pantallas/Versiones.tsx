import { useTaller } from '../datos/sesion'
import { milis, useVersiones } from '../datos/ordenes'
import { Cargando, Hoja } from '../ui/piezas'
import { cuando, plata } from '../dominio/texto'
import type { Evento, Orden, VersionPresupuesto } from '../dominio/tipos'

/** Qué dijo el cliente de cada versión. Las reemplazadas solo lo conservan en el historial. */
export function respuestaA(v: number, o: Orden, eventos: Evento[]): { texto: string; tono: string } {
  const e = eventos.find((x) => x.version === v && x.aprobo != null)
  if (v === o.presupuesto.version && o.presupuesto.estado !== 'no') {
    return { enviado: { texto: 'Esperando respuesta', tono: 'ambar' }, aprobado: { texto: 'Aprobado', tono: 'verde' }, rechazado: { texto: 'No aprobado', tono: 'rojo' } }[o.presupuesto.estado]
  }
  return e ? { texto: e.aprobo ? 'Lo había aprobado' : 'No lo aprobó', tono: 'gris' } : { texto: 'Reemplazado', tono: 'gris' }
}

const renglon = (i: VersionPresupuesto['items'][number]) => `${i.tipo}|${i.detalle}|${i.cantidad}|${i.precio}`

export function Versiones({ o, eventos, cerrar }: { o: Orden; eventos: Evento[]; cerrar: () => void }) {
  const { tid } = useTaller()
  const l = useVersiones(tid, o.id)
  return (
    <Hoja titulo="Versiones del presupuesto" cerrar={cerrar}>
      {!l ? <Cargando /> : !l.length ? <p className="suave">De esta orden no quedaron versiones guardadas.</p> : (
        <ol className="pila versiones">{l.map((v, i) => {
          const antes = l[i + 1]
          const r = respuestaA(v.version, o, eventos)
          const dif = antes ? v.total - antes.total : 0
          const previos = new Set(antes?.items.map(renglon))
          const ahora = new Set(v.items.map(renglon))
          const sacados = antes?.items.filter((x) => !ahora.has(renglon(x))) ?? []
          return (
            <li key={v.version} className="tarjeta">
              <div className="fila envuelve" style={{ justifyContent: 'space-between' }}><h3>Versión {v.version}</h3><span className={`estado ${r.tono}`}>{r.texto}</span></div>
              <p className="chico suave num">{cuando(milis(v.en))}, {v.por}</p>
              <ul className="versiones-items">
                {v.items.map((x, n) => <li key={n} className="fila"><span className="crece">{x.cantidad > 1 && `${x.cantidad} × `}{x.detalle}{antes && !previos.has(renglon(x)) && <span className="chico suave"> (nuevo o cambiado)</span>}</span><span className="num">{plata(x.cantidad * x.precio)}</span></li>)}
                {sacados.map((x, n) => <li key={`s${n}`} className="fila suave"><span className="crece"><s>{x.cantidad > 1 && `${x.cantidad} × `}{x.detalle}</s><span className="solo-lector"> (ya no está)</span></span><s className="num">{plata(x.cantidad * x.precio)}</s></li>)}
              </ul>
              {v.nota && <p className="chico">Nota: {v.nota}</p>}
              <div className="fila fuerte"><span className="crece">Total</span><span className="num">{plata(v.total)}{dif !== 0 && <span className="chico suave"> ({dif > 0 ? '+' : '−'}{plata(Math.abs(dif))})</span>}</span></div>
            </li>
          )
        })}</ol>
      )}
    </Hoja>
  )
}
