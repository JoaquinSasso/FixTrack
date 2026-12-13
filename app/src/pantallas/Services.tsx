import { useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ChevronRight, MessageCircle } from 'lucide-react'
import { collection, doc, getDoc, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore'
import { db } from '../datos/firebase'
import { useTaller } from '../datos/sesion'
import { useOrdenes } from '../datos/vivo'
import { avisar, registrarError } from '../datos/avisador'
import { ponerService } from '../datos/ordenes'
import { Cargando, Encabezado, Hoja, Serie, Vacio } from '../ui/piezas'
import { linkWhatsapp, mensajeService } from '../dominio/mensajes'
import { enDias, leToca, proximoService, verFecha } from '../dominio/service'
import { tituloEquipo } from '../dominio/texto'
import type { Equipo } from '../dominio/tipos'

/** Los vehículos a los que ya les toca el service o les toca dentro de los próximos días. Los que están en el taller no cuentan. */
export function useServices(activo = true, dias = 30): Equipo[] | null {
  const { tid } = useTaller()
  const { ordenes } = useOrdenes()
  const [l, setL] = useState<Equipo[] | null>(null)
  useEffect(() => {
    if (!activo) return
    return onSnapshot(query(collection(db, 'talleres', tid, 'equipos'), where('proximoService.fecha', '<=', enDias(dias)), orderBy('proximoService.fecha', 'desc'), limit(200)),
      (s) => setL(s.docs.map((d) => ({ ...d.data(), id: d.id }) as Equipo)), (e) => { registrarError(e, 'services'); setL([]) })
  }, [tid, activo, dias])
  return useMemo(() => {
    if (!l || !ordenes) return null
    const adentro = new Set(ordenes.map((o) => o.equipo.id))
    return l.filter((e) => !adentro.has(e.id))
  }, [l, ordenes])
}
export const paraOfrecer = (l: Equipo[] | null) => l?.filter((e) => leToca(e.proximoService) && !e.proximoService!.ofrecido) ?? []

export function Services() {
  const { taller } = useTaller()
  const l = useServices()
  const [elegido, setElegido] = useState<Equipo | null>(null)
  if (taller.rubro !== 'mecanica') return <Navigate to="/clientes" replace />
  const toca = paraOfrecer(l)
  const ofrecidos = l?.filter((e) => e.proximoService!.ofrecido) ?? []
  const pronto = [...(l?.filter((e) => !leToca(e.proximoService) && !e.proximoService!.ofrecido) ?? [])].reverse()
  const grupo = (titulo: string, lista: Equipo[]) => lista.length > 0 && (
    <section className="pila"><h2>{titulo} <span className="suave num">{lista.length}</span></h2>
      <ul className="lista">{lista.map((e) => (
        <li key={e.id}><button className="renglon" onClick={() => setElegido(e)}>
          <span className="crece"><span className="fuerte">{tituloEquipo(e)}</span><br /><span className="suave chico">{e.clienteNombre} · {e.proximoService!.ofrecido ? `se lo ofreciste el ${verFecha(e.proximoService!.ofrecido)}` : `${leToca(e.proximoService) ? 'le tocaba' : 'le toca'} el ${verFecha(e.proximoService!.fecha!)}`}</span></span>
          <Serie serie={e.serie} rubro={taller.rubro} corta /><ChevronRight size={20} /></button></li>))}</ul></section>
  )
  return (
    <main className="pagina">
      <Encabezado titulo="Services para ofrecer" volver="/clientes" />
      {!l ? <Cargando /> : !l.length ? <Vacio><p><strong>Por ahora no hay a quién ofrecerle un service.</strong><br />Al entregar un vehículo, elegí en cuántos kilómetros le toca el próximo. Cuando se acerque la fecha, aparece acá.</p></Vacio> : <>
        <p className="suave">La fecha es aproximada: se calcula con los kilómetros que elegiste al entregarlo.</p>
        {grupo('Ya les toca', toca)}
        {grupo('En los próximos 30 días', pronto)}
        {grupo('Ya se lo ofreciste', ofrecidos)}
      </>}
      {elegido && <Ofrecer e={elegido} cerrar={() => setElegido(null)} />}
    </main>
  )
}

function Ofrecer({ e, cerrar }: { e: Equipo; cerrar: () => void }) {
  const { taller, tid, vencido } = useTaller()
  const ir = useNavigate()
  const [tel, setTel] = useState<string | null>(null)
  useEffect(() => { getDoc(doc(db, 'talleres', tid, 'clientes', e.clienteId)).then((d) => setTel((d.data()?.telefono as string | undefined) ?? '')).catch(() => setTel('')) }, [tid, e.clienteId])
  const s = e.proximoService!
  const hacer = (nuevo: typeof s | null, dicho: string) => { ponerService(tid, e.id, nuevo); avisar(dicho); cerrar() }
  return (
    <Hoja titulo={tituloEquipo(e)} cerrar={cerrar}>
      <p>De {e.clienteNombre}. Próximo service: <strong className="num">{proximoService(s)}</strong>.</p>
      {tel === '' && <p className="aviso ambar">No tenemos el teléfono de {e.clienteNombre}. Podés agregarlo en su ficha.</p>}
      {tel !== '' && <button className="boton lleno grande" disabled={!tel || vencido} onClick={() => {
        open(linkWhatsapp(tel!, mensajeService(e, taller)), '_blank', 'noopener'); hacer({ ...s, ofrecido: enDias(0) }, 'Quedó anotado que se lo ofreciste')
      }}><MessageCircle size={20} />{s.ofrecido ? 'Ofrecérselo de nuevo' : 'Ofrecérselo por WhatsApp'}</button>}
      <button className="boton" onClick={() => ir(`/equipo/${e.id}`)}>Ver el vehículo</button>
      {!vencido && <div className="fila envuelve">
        <button className="boton crece" onClick={() => hacer({ ...(s.km ? { km: s.km } : {}), fecha: enDias(30) }, 'Te lo recordamos en un mes')}>Recordarme en un mes</button>
        <button className="boton crece" onClick={() => hacer(null, 'Lo sacamos de la lista')}>Sacar de la lista</button>
      </div>}
    </Hoja>
  )
}
