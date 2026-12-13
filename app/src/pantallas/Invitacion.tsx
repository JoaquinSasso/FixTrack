import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ROLES, aceptar, leerInvitacion, retomarInvitacion, type Invitacion as Inv } from '../datos/equipo'
import { auth } from '../datos/firebase'
import { explicar } from '../datos/errores-auth'
import { registrarError } from '../datos/avisador'
import { useSesion } from '../datos/sesion'
import { Campo, Cargando, SiTarda } from '../ui/piezas'
import { Logo } from '../ui/Logo'

export function Invitacion() {
  const { tid = '', inv = '' } = useParams()
  const s = useSesion()
  const ir = useNavigate()
  const [datos, setDatos] = useState<Inv | null | undefined>()
  const [nombre, setNombre] = useState(auth.currentUser?.displayName ?? '')
  const [mal, setMal] = useState<string | null>(null)
  const [yendo, setYendo] = useState(false)
  const yaEsta = s.tid === tid && s.yo?.activo

  useEffect(() => {
    if (datos !== undefined || (s.cargando && auth.currentUser)) return
    leerInvitacion(tid, inv).then(async (i) => {
      if (i && await retomarInvitacion(tid, i)) ir('/', { replace: true })
      else setDatos(i)
    }).catch((e) => { registrarError(e, 'invitación'); setMal(explicar(e)); setDatos(null) })
  }, [tid, inv, s.cargando, datos, ir])
  useEffect(() => { if (yaEsta) ir('/', { replace: true }) }, [yaEsta, ir])

  if (datos === undefined || yaEsta) return <Cargando texto="Abriendo la invitación…" />
  const vencida = datos && datos.vence.toMillis() < Date.now()
  if (!datos || (datos.usadaPor && !yendo) || vencida) {
    return (
      <main className="pagina" style={{ paddingTop: '12dvh', maxWidth: 440, gap: 20 }}>
        <Logo alto={40} />
        <h1>{datos?.usadaPor ? 'Esta invitación ya se usó' : vencida ? 'Esta invitación venció' : 'No encontramos la invitación'}</h1>
        <p className="suave">{mal ?? 'Cada invitación sirve una sola vez y dura un día. Pedí una nueva en el taller.'}</p>
        <button className="boton" onClick={() => ir('/', { replace: true })}>Ir al inicio</button>
      </main>
    )
  }
  const entrar = async (e: FormEvent) => {
    e.preventDefault(); setMal(null); setYendo(true)
    try { await aceptar(tid, inv, datos.rol, nombre); ir('/', { replace: true }) } catch (err) {
      registrarError(err, 'aceptar invitación'); setMal(explicar(err)); setYendo(false)
    }
  }
  const duenio = datos.rol === 'duenio'
  return (
    <main className="pagina" style={{ paddingTop: '10dvh', maxWidth: 440, gap: 24 }}>
      <Logo alto={40} />
      <div className="pila junta">
        <h1 style={{ fontSize: '1.7rem' }}>{duenio ? `Esta es la prueba de ${datos.taller}` : `Te sumaron a ${datos.taller}`}</h1>
        <p className="suave">{duenio ? 'Entrá y usala como si fuera tuya. No hace falta crear una cuenta.' : `Entrás como ${ROLES[datos.rol].nombre.toLowerCase()}. ${ROLES[datos.rol].puede}.`}</p>
      </div>
      <form className="pila" onSubmit={entrar}>
        <Campo rotulo="¿Cómo te llamás?" ayuda="Queda anotado en todo lo que hagas." mal={mal}>
          <input className="entrada" autoFocus required maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" />
        </Campo>
        <button className="boton lleno grande" disabled={yendo || !nombre.trim()}>{yendo ? 'Entrando…' : 'Entrar'}</button>
        {yendo && <SiTarda />}
      </form>
      {s.taller && s.tid !== tid && <p className="aviso chico">Ahora estás en {s.taller.nombre}. Si seguís, este teléfono pasa a {datos.taller}.</p>}
    </main>
  )
}
