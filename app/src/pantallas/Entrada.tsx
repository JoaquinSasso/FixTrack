import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { GoogleAuthProvider, createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth'
import { auth } from '../datos/firebase'
import { explicar } from '../datos/errores-auth'
import { registrarError } from '../datos/avisador'
import { Campo, Hoja } from '../ui/piezas'
import { Logo } from '../ui/Logo'
import { DIAS_PRUEBA } from '../marca'

export const IconoGoogle = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.1 5.3-4.6 7l7.1 5.5c4.2-3.8 7.2-9.5 7.2-17z" />
    <path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-7.9-6.2a24 24 0 0 0 0 21.6l7.9-6.2z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8L32.8 36.7c-2.2 1.5-5 2.3-8.8 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z" />
  </svg>
)

export function Entrada() {
  const [q] = useSearchParams()
  const [nueva, setNueva] = useState(q.has('nueva'))
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [mal, setMal] = useState<string | null>(null)
  const [yendo, setYendo] = useState(false)
  const [invitado, setInvitado] = useState(false)
  const [mandado, setMandado] = useState(false)

  const probar = async (f: () => Promise<unknown>) => {
    setMal(null); setYendo(true)
    try { await f() } catch (e) {
      const t = explicar(e); setMal(t)
      if (t?.startsWith('Algo')) registrarError(e, 'entrada')
      setYendo(false)
    }
  }
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (nueva && clave.length < 8) { setMal('La contraseña necesita al menos 8 caracteres.'); return }
    probar(() => (nueva ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(auth, correo.trim(), clave))
  }
  const olvido = () => {
    if (!correo.includes('@')) { setMal('Escribí tu correo arriba y tocá de nuevo.'); return }
    probar(async () => { await sendPasswordResetEmail(auth, correo.trim()); setMandado(true); setYendo(false) })
  }

  return (
    <main className="pagina" style={{ paddingTop: 'max(40px, 8dvh)', maxWidth: 440, gap: 24 }}>
      <Logo alto={44} />
      <div className="pila junta">
        <h1 style={{ fontSize: '1.7rem' }}>{nueva ? 'Creá la cuenta de tu taller' : 'Entrá a tu taller'}</h1>
        {nueva && <p className="suave">{DIAS_PRUEBA} días gratis, sin tarjeta.</p>}
      </div>
      <button className="boton grande todo" disabled={yendo} onClick={() => probar(() => signInWithPopup(auth, new GoogleAuthProvider()))}>
        <IconoGoogle /> Continuar con Google
      </button>
      <div className="fila suave chico"><hr className="separa" />o<hr className="separa" /></div>
      <form className="pila" onSubmit={enviar}>
        <Campo rotulo="Correo"><input className="entrada" type="email" autoComplete="email" inputMode="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} /></Campo>
        <Campo rotulo="Contraseña" ayuda={nueva ? 'Al menos 8 caracteres.' : undefined} mal={mal}>
          <input className="entrada" type="password" autoComplete={nueva ? 'new-password' : 'current-password'} required value={clave} onChange={(e) => setClave(e.target.value)} />
        </Campo>
        {mandado && <p className="aviso verde">Si ese correo tiene cuenta, te llegó un mensaje para elegir otra contraseña.</p>}
        <button className="boton lleno grande" disabled={yendo}>{yendo ? 'Un momento…' : nueva ? 'Crear cuenta' : 'Entrar'}</button>
      </form>
      <div className="pila junta" style={{ alignItems: 'center' }}>
        <button className="boton limpio" onClick={() => { setNueva(!nueva); setMal(null) }}>{nueva ? 'Ya tengo cuenta' : 'Crear una cuenta nueva'}</button>
        {!nueva && <button className="boton limpio" onClick={olvido}>Olvidé mi contraseña</button>}
        <button className="boton limpio" onClick={() => setInvitado(true)}>Me invitaron a un taller</button>
      </div>
      {nueva && <p className="chico suave" style={{ textAlign: 'center' }}>Al crear la cuenta aceptás los <a href="/terminos">términos</a> y la <a href="/privacidad">política de privacidad</a>.</p>}
      {invitado && <PegarInvitacion cerrar={() => setInvitado(false)} />}
    </main>
  )
}

export function PegarInvitacion({ cerrar }: { cerrar: () => void }) {
  const [texto, setTexto] = useState('')
  const [mal, setMal] = useState(false)
  const ir = useNavigate()
  const seguir = (e: FormEvent) => {
    e.preventDefault()
    const m = texto.match(/entrar\/([\w-]+)\/([\w-]+)/)
    if (m) ir(`/entrar/${m[1]}/${m[2]}`)
    else setMal(true)
  }
  return (
    <Hoja titulo="Me invitaron a un taller" cerrar={cerrar}>
      <p>Abrí el link que te mandaron o escaneá el código con la cámara. Si ya lo copiaste, pegalo acá.</p>
      <form className="pila" onSubmit={seguir}>
        <Campo rotulo="Link de la invitación" mal={mal ? 'Ese link no parece una invitación. Copialo completo.' : null}>
          <input className="entrada" value={texto} onChange={(e) => { setTexto(e.target.value); setMal(false) }} autoCapitalize="off" autoCorrect="off" />
        </Campo>
        <button className="boton lleno grande" disabled={!texto.trim()}>Entrar al taller</button>
      </form>
    </Hoja>
  )
}
