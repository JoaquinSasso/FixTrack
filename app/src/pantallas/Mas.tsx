import { useState, useSyncExternalStore } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BarChart3, ChevronRight, CreditCard, Download, LifeBuoy, LogOut, MessageSquareText, ShieldCheck, Smartphone, Store, Users, Wrench } from 'lucide-react'
import { signOut } from 'firebase/auth'
import { clearIndexedDbPersistence, terminate, waitForPendingWrites } from 'firebase/firestore'
import { auth, db } from '../datos/firebase'
import { useTaller } from '../datos/sesion'
import { useOrdenes } from '../datos/vivo'
import { vincularCorreo, vincularGoogle } from '../datos/equipo'
import { exportar } from '../datos/exportar'
import { avisar, registrarError } from '../datos/avisador'
import { explicar } from '../datos/errores-auth'
import { Campo, Confirmar, Encabezado, Hoja } from '../ui/piezas'
import { IconoGoogle } from './Entrada'
import { esIphone, instalada, instalar, sePuedeInstalar, suscribirInstalar } from '../ui/instalar'
import { linkWhatsapp } from '../dominio/mensajes'
import { MARCA, SOPORTE_TEL, VERSION } from '../marca'

export async function salir() {
  await signOut(auth)
  // En un teléfono compartido no tiene que quedar nada del taller anterior.
  try { await terminate(db); await clearIndexedDbPersistence(db) } catch { /* otra pestaña abierta */ }
  for (const k of Object.keys(localStorage)) if (k.startsWith('taller-actual') || k.startsWith('visto:')) localStorage.removeItem(k)
  sessionStorage.clear()
  location.replace('/app/')
}

export function Mas() {
  const { taller, yo, admin, manda } = useTaller()
  const { pendientes } = useOrdenes()
  const ir = useNavigate()
  const puedeInstalar = useSyncExternalStore(suscribirInstalar, sePuedeInstalar)
  const [hoja, setHoja] = useState<'instalar' | 'asegurar' | 'salir' | null>(null)
  const sinCuenta = auth.currentUser?.isAnonymous
  const duenio = yo.rol === 'duenio'

  const bajar = async () => {
    avisar('Juntando los datos…')
    try { await exportar(taller) } catch (e) { registrarError(e, 'exportar'); avisar('No se pudo. Hace falta señal para descargar todo.', 'error') }
  }
  const items: [boolean, typeof Users, string, string, () => void][] = [
    [manda, BarChart3, 'Números', 'Cuánto entra, cuánto sale y cuánto tarda', () => ir('/mas/numeros')],
    [true, Users, 'Equipo', manda ? 'Sumar técnicos y cambiar permisos' : 'Quién trabaja en el taller', () => ir('/mas/equipo')],
    [duenio, Store, 'Datos del taller', 'Nombre, teléfono, condiciones y precios', () => ir('/mas/taller')],
    [duenio, MessageSquareText, 'Mensajes de WhatsApp', 'Lo que le llega al cliente', () => ir('/mas/mensajes')],
    [duenio, CreditCard, 'Plan', 'Vencimiento y precios', () => ir(taller.plan.tipo === 'demo' ? '/quedarmela' : '/mas/plan')],
    [!instalada(), Smartphone, 'Instalar en este dispositivo', 'Para abrirla como una app', () => { if (puedeInstalar) void instalar(); else setHoja('instalar') }],
    [!!sinCuenta && taller.plan.tipo !== 'demo', ShieldCheck, 'Asegurar mi acceso', 'Para no perderlo si cambiás de teléfono', () => setHoja('asegurar')],
    [duenio, Download, 'Descargar mis datos', 'Todas las órdenes en una planilla', bajar],
    [true, LifeBuoy, 'Ayuda', 'Escribinos por WhatsApp', () => open(linkWhatsapp(SOPORTE_TEL, `Hola, soy ${yo.nombre} de ${taller.nombre}. Necesito ayuda con ${MARCA}.`), '_blank', 'noopener')],
    [admin, Wrench, 'Panel propio', 'Demos, talleres y visitas', () => ir('/admin')],
    [true, LogOut, 'Salir', '', () => setHoja('salir')],
  ]
  return (
    <main className="pagina">
      <Encabezado titulo="Más" />
      <p className="suave" style={{ marginTop: -10 }}>{yo.nombre}, en {taller.nombre}</p>
      <ul className="lista">
        {items.filter((x) => x[0]).map(([, Icono, t, sub, hacer]) => (
          <li key={t}><button className="renglon" onClick={hacer}><Icono size={22} aria-hidden="true" /><span className="crece"><span className="fuerte">{t}</span>{sub && <><br /><span className="suave chico">{sub}</span></>}</span><ChevronRight size={20} /></button></li>
        ))}
      </ul>
      <p className="chico suave" style={{ textAlign: 'center' }}>{MARCA} {VERSION} · <a href="/terminos" target="_blank">Términos</a> · <a href="/privacidad" target="_blank">Privacidad</a></p>
      {hoja === 'instalar' && <Instalar cerrar={() => setHoja(null)} />}
      {hoja === 'asegurar' && <Hoja titulo="Asegurar mi acceso" cerrar={() => setHoja(null)}><Vincular alListo={() => { avisar('Listo. Ya podés entrar desde cualquier teléfono.'); setHoja(null) }} /></Hoja>}
      {hoja === 'salir' && <Confirmar titulo="¿Salir de la app?" cerrar={() => setHoja(null)} peligro={sinCuenta || pendientes > 0} boton="Salir"
        texto={pendientes || !navigator.onLine ? 'Hay cosas guardadas en este teléfono que todavía no se enviaron. Si salís ahora, se pierden. Esperá a tener señal.' : sinCuenta ? 'Entraste sin cuenta: para volver vas a necesitar otra invitación.' : 'Los datos del taller se borran de este teléfono y quedan guardados en la nube.'}
        hacer={() => void (async () => { if (navigator.onLine) await Promise.race([waitForPendingWrites(db), new Promise((r) => setTimeout(r, 8000))]); await salir() })()} />}
    </main>
  )
}

function Instalar({ cerrar }: { cerrar: () => void }) {
  return (
    <Hoja titulo="Instalar en este dispositivo" cerrar={cerrar}>
      {esIphone() ? <ol className="pila numerada"><li>Abrí esta página en Safari.</li><li>Tocá el botón Compartir (el cuadrado con la flecha).</li><li>Elegí «Agregar a inicio».</li><li>La primera vez te va a pedir entrar de nuevo. Si entraste sin cuenta, antes tocá <Link to="/mas" onClick={cerrar}>Asegurar mi acceso</Link>.</li></ol>
        : <ol className="pila numerada"><li>Abrí el menú del navegador (los tres puntos).</li><li>Tocá «Instalar app» o «Agregar a la pantalla principal».</li></ol>}
      <button className="boton" onClick={cerrar}>Entendido</button>
    </Hoja>
  )
}

/** Convierte una entrada sin cuenta en una cuenta con Google o correo. */
export function Vincular({ alListo }: { alListo: () => void | Promise<void> }) {
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [mal, setMal] = useState<string | null>(null)
  const [yendo, setYendo] = useState(false)
  const probar = async (f: () => Promise<unknown>) => {
    setMal(null); setYendo(true)
    try { await f(); await auth.currentUser!.getIdToken(true); await alListo() } catch (e) { setMal(explicar(e)); if (explicar(e)?.startsWith('Algo')) registrarError(e, 'vincular') }
    setYendo(false)
  }
  return (
    <div className="pila">
      <p>Elegí con qué vas a entrar de ahora en más. Seguís viendo lo mismo.</p>
      <button className="boton grande" disabled={yendo} onClick={() => probar(vincularGoogle)}><IconoGoogle />Continuar con Google</button>
      <div className="fila suave chico"><hr className="separa" />o<hr className="separa" /></div>
      <form className="pila" onSubmit={(e) => { e.preventDefault(); if (clave.length < 8) setMal('La contraseña necesita al menos 8 caracteres.'); else void probar(() => vincularCorreo(correo.trim(), clave)) }}>
        <Campo rotulo="Correo"><input className="entrada" type="email" autoComplete="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} /></Campo>
        <Campo rotulo="Elegí una contraseña" ayuda="Al menos 8 caracteres." mal={mal}><input className="entrada" type="password" autoComplete="new-password" required value={clave} onChange={(e) => setClave(e.target.value)} /></Campo>
        <button className="boton lleno grande" disabled={yendo}>{yendo ? 'Un momento…' : 'Guardar'}</button>
      </form>
    </div>
  )
}
