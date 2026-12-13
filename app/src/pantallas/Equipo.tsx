import { useState } from 'react'
import { ChevronRight, UserPlus } from 'lucide-react'
import { useTaller } from '../datos/sesion'
import { ROLES, cambiarMiembro, invitar } from '../datos/equipo'
import { avisar, registrarError } from '../datos/avisador'
import { milis } from '../datos/ordenes'
import { explicar } from '../datos/errores-auth'
import { Encabezado, Hoja, Opciones } from '../ui/piezas'
import { CodigoQR } from '../ui/CodigoQR'
import { hace } from '../dominio/texto'
import type { Miembro, Rol } from '../dominio/tipos'

export function Equipo() {
  const { taller, yo, equipo, manda, vencido } = useTaller()
  const [invitando, setInvitando] = useState(false)
  const [elegido, setElegido] = useState<Miembro | null>(null)
  const activos = equipo.filter((m) => m.activo)
  const cuentan = activos.filter((m) => !m.vendedor).length
  const lleno = cuentan >= taller.plan.personas
  const puedeTocar = (m: Miembro) => !vencido && m.uid !== yo.uid && m.rol !== 'duenio' && (yo.rol === 'duenio' || (manda && m.rol === 'tecnico'))
  return (
    <main className="pagina">
      <Encabezado titulo="Equipo" volver="/mas" />
      <p className="suave">{cuentan} de {taller.plan.personas} personas de tu plan. Cada una usa la app en su teléfono, todas al mismo tiempo.</p>
      <ul className="lista">
        {activos.map((m) => {
          const cuerpo = <><span className="crece"><span className="fuerte">{m.nombre}{m.uid === yo.uid && ' (vos)'}</span><br /><span className="suave chico">{m.vendedor ? 'Te ayuda con la prueba' : ROLES[m.rol].nombre}{m.visto && m.uid !== yo.uid && ` · entró ${hace(milis(m.visto))}`}</span></span>{puedeTocar(m) && <ChevronRight size={20} />}</>
          return <li key={m.uid}>{puedeTocar(m) ? <button className="renglon" onClick={() => setElegido(m)}>{cuerpo}</button> : <div className="renglon">{cuerpo}</div>}</li>
        })}
      </ul>
      {manda && (lleno ? <p className="aviso ambar">Tu plan llega a {taller.plan.personas} personas. Para sumar a alguien más, dá de baja a otro o pasá a un plan mayor.</p>
        : <button className="boton lleno grande" disabled={vencido} onClick={() => setInvitando(true)}><UserPlus size={22} />Sumar a alguien</button>)}
      {invitando && <Invitar cerrar={() => setInvitando(false)} />}
      {elegido && <Persona m={elegido} cerrar={() => setElegido(null)} />}
    </main>
  )
}

function Invitar({ cerrar }: { cerrar: () => void }) {
  const { taller, yo } = useTaller()
  const [rol, setRol] = useState<Rol>('tecnico')
  const [link, setLink] = useState<string | null>(null)
  const [yendo, setYendo] = useState(false)
  const crear = async () => {
    setYendo(true)
    try { setLink(await invitar(taller, rol)) } catch (e) { registrarError(e, 'invitar'); avisar(explicar(e) ?? 'No se pudo crear la invitación.', 'error') }
    setYendo(false)
  }
  if (link) {
    return (
      <Hoja titulo="Que lo escanee con su teléfono" cerrar={cerrar}>
        <CodigoQR texto={link} />
        <p style={{ textAlign: 'center' }}>Abre la cámara, apunta al código, escribe su nombre y ya está adentro. Sirve una sola vez y dura un día.</p>
        <a className="boton" href={`https://wa.me/?text=${encodeURIComponent(`Entrá a ${taller.nombre} desde este link: ${link}`)}`} target="_blank" rel="noopener">Mandarlo por WhatsApp</a>
        <button className="boton" onClick={() => { void navigator.clipboard.writeText(link).then(() => avisar('Link copiado')) }}>Copiar el link</button>
      </Hoja>
    )
  }
  return (
    <Hoja titulo="Sumar a alguien" cerrar={cerrar}>
      {yo.rol === 'duenio' && <Opciones rotulo="Rol" elegido={rol} alElegir={setRol} valores={[{ valor: 'tecnico', texto: 'Técnico' }, { valor: 'encargado', texto: 'Encargado' }]} />}
      <p>{ROLES[rol].puede}.</p>
      <button className="boton lleno grande" disabled={yendo} onClick={crear}>{yendo ? 'Creando…' : 'Mostrar el código'}</button>
    </Hoja>
  )
}

function Persona({ m, cerrar }: { m: Miembro; cerrar: () => void }) {
  const { tid, yo } = useTaller()
  const [baja, setBaja] = useState(false)
  return (
    <Hoja titulo={m.nombre} cerrar={cerrar}>
      {baja ? <>
        <p>{m.nombre} deja de ver el taller en el momento. Lo que ya hizo queda guardado a su nombre.</p>
        <button className="boton peligro grande" onClick={() => { cambiarMiembro(tid, m, { activo: false }); avisar(`${m.nombre} ya no tiene acceso`); cerrar() }}>Dar de baja</button>
      </> : <>
        {yo.rol === 'duenio' && <Opciones rotulo="Rol" elegido={m.rol} alElegir={(rol) => { cambiarMiembro(tid, m, { rol }); avisar('Listo'); cerrar() }} valores={[{ valor: 'tecnico', texto: 'Técnico' }, { valor: 'encargado', texto: 'Encargado' }]} />}
        <p className="suave">{ROLES.encargado.nombre}: {ROLES.encargado.puede.toLowerCase()}. {ROLES.tecnico.nombre}: {ROLES.tecnico.puede.toLowerCase()}.</p>
        <button className="boton peligro" onClick={() => setBaja(true)}>Dar de baja</button>
      </>}
    </Hoja>
  )
}
