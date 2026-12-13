import { useState } from 'react'
import { useTaller } from '../datos/sesion'
import { entregar } from '../datos/ordenes'
import { avisar } from '../datos/avisador'
import { Campo, Hoja, Opciones } from '../ui/piezas'
import { leerPlata, plata } from '../dominio/texto'
import type { Dinero, Orden } from '../dominio/tipos'

const ULTIMA = 'garantia-ultima'
export function Entregar({ o, dinero, cerrar }: { o: Orden; dinero: Dinero | null; cerrar: () => void }) {
  const { taller, yo, vePrecios } = useTaller()
  const total = dinero?.total ?? 0
  const [cobrado, setCobrado] = useState(total ? String(total) : '')
  const [medio, setMedio] = useState('Efectivo')
  const [garantia, setGarantia] = useState(() => Number(localStorage.getItem(ULTIMA) ?? 90))
  const [km, setKm] = useState<number | null>(null)
  const pago = leerPlata(cobrado)
  const debe = Math.max(0, total - pago)
  const service = taller.rubro === 'mecanica'
  const kmBase = Number(o.ingreso.km) || 0

  const listo = () => {
    localStorage.setItem(ULTIMA, String(garantia))
    entregar({ taller, yo }, o, {
      cobrado: pago, medio: pago ? medio : '', debe, garantiaDias: garantia,
      proximoService: km ? { km: kmBase ? String(kmBase + km) : `+${km}`, fecha: new Date(Date.now() + (km / 10000) * 365 * 864e5).toISOString().slice(0, 10) } : null,
    }, vePrecios)
    avisar('Entregado'); cerrar()
  }
  return (
    <Hoja titulo="Entregar" cerrar={cerrar}>
      {vePrecios && <>
        <Campo rotulo="Cuánto pagó" ayuda={total ? `El presupuesto fue de ${plata(total)}.` : undefined}>
          <input className="entrada num" inputMode="numeric" placeholder="$0" value={cobrado && plata(pago)} onChange={(e) => setCobrado(e.target.value)} />
        </Campo>
        {debe > 0 && <p className="aviso ambar">Queda debiendo {plata(debe)}. Va a aparecer en su ficha.</p>}
        {pago > 0 && <Opciones rotulo="Cómo pagó" elegido={medio} alElegir={setMedio} valores={['Efectivo', 'Transferencia', 'Tarjeta', 'Otro'].map((v) => ({ valor: v, texto: v }))} />}
      </>}
      <div className="pila junta"><span className="rotulo">Garantía</span>
        <Opciones rotulo="Garantía" elegido={garantia} alElegir={setGarantia} valores={[{ valor: 0, texto: 'Sin' }, ...[30, 60, 90, 180].map((v) => ({ valor: v, texto: `${v} días` }))]} /></div>
      {service && <div className="pila junta"><span className="rotulo">Próximo service</span>
        <Opciones rotulo="Próximo service" elegido={km} alElegir={(v) => setKm(km === v ? null : v)} valores={[5000, 10000, 15000].map((v) => ({ valor: v, texto: `En ${v.toLocaleString('es-AR')} km` }))} /></div>}
      <button className="boton lleno grande" onClick={listo}>Entregar</button>
      <p className="suave chico">Si querés guardar una foto de cómo se va, sacala antes desde la orden.</p>
    </Hoja>
  )
}
