import { useState, type FormEvent } from 'react'
import { signOut } from 'firebase/auth'
import { auth } from '../datos/firebase'
import { crearTaller } from '../datos/equipo'
import { explicar } from '../datos/errores-auth'
import { registrarError } from '../datos/avisador'
import { Campo, Segmentos, SiTarda } from '../ui/piezas'
import { Logo } from '../ui/Logo'
import { PegarInvitacion } from './Entrada'
import { telefono } from '../dominio/texto'
import type { Rubro } from '../dominio/tipos'

export function CrearTaller() {
  const [rubro, setRubro] = useState<Rubro>(() => (localStorage.getItem('rubro') === 'celulares' ? 'celulares' : 'mecanica'))
  const [nombre, setNombre] = useState('')
  const [persona, setPersona] = useState(auth.currentUser?.displayName ?? '')
  const [tel, setTel] = useState('')
  const [direccion, setDireccion] = useState('')
  const [mal, setMal] = useState<{ tel?: string; todo?: string }>({})
  const [yendo, setYendo] = useState(false)
  const [invitado, setInvitado] = useState(false)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    const t = telefono(tel)
    if (!t) { setMal({ tel: 'Escribilo con la característica. Por ejemplo: 264 528 8667.' }); return }
    setMal({}); setYendo(true)
    try { await crearTaller({ nombre, rubro, telefono: t, direccion, persona }) } catch (err) {
      registrarError(err, 'crear taller')
      setMal({ todo: explicar(err) ?? '' }); setYendo(false)
    }
  }
  return (
    <main className="pagina" style={{ paddingTop: 'max(32px, 6dvh)', maxWidth: 480, gap: 24 }}>
      <Logo alto={36} />
      <div className="pila junta">
        <h1 style={{ fontSize: '1.6rem' }}>Contanos de tu taller</h1>
        <p className="suave">Con esto se arman las órdenes, los mensajes y los comprobantes.</p>
      </div>
      <form className="pila" style={{ gap: 18 }} onSubmit={enviar}>
        <div className="campo"><span>¿Qué reparan?</span>
          <Segmentos rotulo="Rubro" elegido={rubro} alElegir={setRubro} valores={[{ valor: 'mecanica', texto: 'Vehículos' }, { valor: 'celulares', texto: 'Celulares y PC' }]} />
        </div>
        <Campo rotulo="Nombre del taller"><input className="entrada" required maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="organization" /></Campo>
        <Campo rotulo="Tu nombre" ayuda="Así te ven tus compañeros."><input className="entrada" required maxLength={60} value={persona} onChange={(e) => setPersona(e.target.value)} autoComplete="name" /></Campo>
        <Campo rotulo="Teléfono del taller" ayuda="Con característica. Lo ve el cliente." mal={mal.tel}><input className="entrada num" required type="tel" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} autoComplete="tel" /></Campo>
        <Campo rotulo="Dirección (opcional)"><input className="entrada" maxLength={120} value={direccion} onChange={(e) => setDireccion(e.target.value)} autoComplete="street-address" /></Campo>
        {mal.todo && <p className="aviso rojo" role="alert">{mal.todo}</p>}
        <button className="boton lleno grande" disabled={yendo}>{yendo ? 'Preparando…' : 'Empezar a usarlo'}</button>
        {yendo && <SiTarda />}
      </form>
      <div className="pila junta" style={{ alignItems: 'center' }}>
        <button className="boton limpio" onClick={() => setInvitado(true)}>Me invitaron a un taller</button>
        <button className="boton limpio" onClick={() => signOut(auth)}>Salir de esta cuenta</button>
      </div>
      {invitado && <PegarInvitacion cerrar={() => setInvitado(false)} />}
    </main>
  )
}
