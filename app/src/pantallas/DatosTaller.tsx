import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useTaller } from '../datos/sesion'
import { guardarTaller } from '../datos/equipo'
import { avisar } from '../datos/avisador'
import { Campo, Encabezado } from '../ui/piezas'
import { AVISOS, mensaje } from '../dominio/mensajes'
import { RUBROS } from '../dominio/rubros'
import { telefono, verTelefono } from '../dominio/texto'
import type { Aviso, Orden } from '../dominio/tipos'

export function DatosTaller() {
  const { taller, tid, yo, vencido } = useTaller()
  const base = RUBROS[taller.rubro].condiciones
  const [d, setD] = useState({ nombre: taller.nombre, telefono: verTelefono(taller.telefono), direccion: taller.direccion ?? '', condiciones: taller.condiciones || base, precios: taller.ajustes.tecnicoVePrecios, control: !taller.ajustes.sinControl })
  const [mal, setMal] = useState<string | null>(null)
  const poner = (c: Partial<typeof d>) => setD({ ...d, ...c })
  if (yo.rol !== 'duenio') return <Navigate to="/mas" replace />
  const guardar = () => {
    const t = telefono(d.telefono)
    if (!t) { setMal('Escribilo con la característica.'); return }
    setMal(null)
    guardarTaller(tid, { nombre: d.nombre.trim(), telefono: t, direccion: d.direccion.trim(), condiciones: d.condiciones.trim(), 'ajustes.tecnicoVePrecios': d.precios, 'ajustes.sinControl': !d.control })
    avisar('Guardado')
  }
  return (
    <main className="pagina">
      <Encabezado titulo="Datos del taller" volver="/mas" />
      <Campo rotulo="Nombre"><input className="entrada" maxLength={80} value={d.nombre} onChange={(e) => poner({ nombre: e.target.value })} /></Campo>
      <Campo rotulo="Teléfono" mal={mal} ayuda="El cliente lo ve en su link."><input className="entrada num" type="tel" inputMode="tel" value={d.telefono} onChange={(e) => poner({ telefono: e.target.value })} /></Campo>
      <Campo rotulo="Dirección"><input className="entrada" maxLength={120} value={d.direccion} onChange={(e) => poner({ direccion: e.target.value })} /></Campo>
      <label className="tarjeta fila" style={{ flexDirection: 'row', alignItems: 'flex-start' }}><input type="checkbox" className="tilde" checked={d.precios} onChange={(e) => poner({ precios: e.target.checked })} />
        <span><span className="fuerte">Los técnicos ven los precios</span><br /><span className="suave chico">Si está apagado, no ven presupuestos ni cobros en la app. Igual podrían ver el presupuesto si abren el link del cliente.</span></span></label>
      <label className="tarjeta fila" style={{ flexDirection: 'row', alignItems: 'flex-start' }}><input type="checkbox" className="tilde" checked={d.control} onChange={(e) => poner({ control: e.target.checked })} />
        <span><span className="fuerte">Hacer el control de ingreso</span><br /><span className="suave chico">{d.control ? 'Recomendado: es tu respaldo si hay un reclamo. Igual se puede saltear en cada orden.' : 'Al guardar una orden vas derecho al trabajo. Si sacás fotos al cargarla, quedan fijas con fecha y hora y el cliente las ve. Sin fotos ni control es difícil demostrar cómo entró.'}</span></span></label>
      <Campo rotulo="Condiciones" ayuda="Salen en el link del cliente y en el PDF. Es un texto de base: si podés, hacelo revisar por un abogado."><textarea className="entrada" rows={8} maxLength={3000} value={d.condiciones} onChange={(e) => poner({ condiciones: e.target.value })} /></Campo>
      <div className="pie"><button className="boton lleno grande" disabled={vencido || !d.nombre.trim()} onClick={guardar}>Guardar</button></div>
    </main>
  )
}

const EJEMPLO = { cliente: { nombre: 'Ana Ruiz' }, equipo: { marca: 'Fiat', modelo: 'Cronos', tipo: '' }, numero: 128, codigo: '', token: '' } as unknown as Orden
const EJEMPLO_CEL = { ...EJEMPLO, equipo: { marca: 'Samsung', modelo: 'A54', tipo: '' } } as unknown as Orden

export function Mensajes() {
  const { taller, tid, yo, vencido } = useTaller()
  const [m, setM] = useState<Partial<Record<Aviso, string>>>(taller.mensajes ?? {})
  if (yo.rol !== 'duenio') return <Navigate to="/mas" replace />
  const o = taller.rubro === 'mecanica' ? EJEMPLO : EJEMPLO_CEL
  const guardar = () => {
    const limpio = Object.fromEntries(Object.entries(m).filter(([k, v]) => v?.trim() && v.trim() !== AVISOS[k as Aviso].texto))
    guardarTaller(tid, { mensajes: limpio }); avisar('Guardado')
  }
  return (
    <main className="pagina">
      <Encabezado titulo="Mensajes de WhatsApp" volver="/mas" />
      <p className="suave">Se abren en WhatsApp ya escritos. Vos solo tocás enviar. Donde dice {'{cliente}'}, {'{equipo}'}, {'{taller}'}, {'{numero}'} o {'{link}'} va el dato de cada orden.</p>
      {(Object.keys(AVISOS) as Aviso[]).map((k) => {
        const texto = m[k] ?? AVISOS[k].texto
        return (
          <section key={k} className="tarjeta">
            <Campo rotulo={AVISOS[k].nombre} mal={texto.includes('{link}') ? null : 'Falta {link}: sin eso el cliente no puede ver su orden.'}><textarea className="entrada" rows={4} maxLength={600} value={texto} onChange={(e) => setM({ ...m, [k]: e.target.value })} /></Campo>
            <p className="chico suave" style={{ overflowWrap: 'anywhere' }}>Así le llega: {mensaje(k, o, { ...taller, mensajes: { [k]: texto } }, 'link')}</p>
            {m[k] && m[k] !== AVISOS[k].texto && <button className="boton limpio" style={{ alignSelf: 'flex-start' }} onClick={() => setM({ ...m, [k]: AVISOS[k].texto })}>Volver al original</button>}
          </section>
        )
      })}
      <div className="pie"><button className="boton lleno grande" disabled={vencido} onClick={guardar}>Guardar</button></div>
    </main>
  )
}
