import { Suspense, lazy, useEffect, useState } from 'react'
import { NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { ClipboardList, Menu, Plus, Users } from 'lucide-react'
import { salir } from './datos/salir'
import { useSesion, useTaller } from './datos/sesion'
import { ProveedorVivo, useOrdenes } from './datos/vivo'
import { Carteles, Cargando, Confirmar, useConSenial, useEsPC } from './ui/piezas'
import { Logo } from './ui/Logo'
import { Entrada } from './pantallas/Entrada'
import { CrearTaller } from './pantallas/CrearTaller'
import { Invitacion } from './pantallas/Invitacion'
import { Inicio } from './pantallas/Inicio'
import { NuevaOrden } from './pantallas/NuevaOrden'
import { PantallaIngreso } from './pantallas/Ingreso'
import { MARCA, SOPORTE_TEL } from './marca'
import { linkWhatsapp } from './dominio/mensajes'

const Presupuesto = lazy(() => import('./pantallas/Presupuesto').then((m) => ({ default: m.Presupuesto })))
const Clientes = lazy(() => import('./pantallas/Clientes').then((m) => ({ default: m.Clientes })))
const Services = lazy(() => import('./pantallas/Services').then((m) => ({ default: m.Services })))
const FichaCliente = lazy(() => import('./pantallas/Clientes').then((m) => ({ default: m.FichaCliente })))
const FichaEquipo = lazy(() => import('./pantallas/Clientes').then((m) => ({ default: m.FichaEquipo })))
const Mas = lazy(() => import('./pantallas/Mas').then((m) => ({ default: m.Mas })))
const Equipo = lazy(() => import('./pantallas/Equipo').then((m) => ({ default: m.Equipo })))
const DatosTaller = lazy(() => import('./pantallas/DatosTaller').then((m) => ({ default: m.DatosTaller })))
const Mensajes = lazy(() => import('./pantallas/DatosTaller').then((m) => ({ default: m.Mensajes })))
const Numeros = lazy(() => import('./pantallas/Numeros').then((m) => ({ default: m.Numeros })))
const PlanVer = lazy(() => import('./pantallas/Plan').then((m) => ({ default: m.PlanVer })))
const Quedarmela = lazy(() => import('./pantallas/Plan').then((m) => ({ default: m.Quedarmela })))
const Admin = lazy(() => import('./admin/Admin').then((m) => ({ default: m.Admin })))

export function App() {
  const s = useSesion()
  return (
    <>
      <Suspense fallback={<Cargando />}>
        <Routes>
          <Route path="/entrar/:tid/:inv" element={<Invitacion />} />
          <Route path="/admin/*" element={s.cargando ? <Cargando /> : s.admin ? <Admin /> : s.usuario ? <Navigate to="/" replace /> : <Entrada />} />
          <Route element={<Guardia />}>
            <Route path="/" element={<Inicio />} />
            <Route path="/orden/:oid" element={<Inicio />} />
            <Route path="/nueva" element={<NuevaOrden />} />
            <Route path="/orden/:oid/ingreso" element={<PantallaIngreso />} />
            <Route path="/orden/:oid/presupuesto" element={<Presupuesto />} />
            <Route path="/clientes" element={<Clientes />} />
            <Route path="/services" element={<Services />} />
            <Route path="/clientes/:cid" element={<FichaCliente />} />
            <Route path="/equipo/:eid" element={<FichaEquipo />} />
            <Route path="/mas" element={<Mas />} />
            <Route path="/mas/equipo" element={<Equipo />} />
            <Route path="/mas/taller" element={<DatosTaller />} />
            <Route path="/mas/mensajes" element={<Mensajes />} />
            <Route path="/mas/numeros" element={<Numeros />} />
            <Route path="/mas/plan" element={<PlanVer />} />
            <Route path="/quedarmela" element={<Quedarmela />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
      <Carteles />
    </>
  )
}

function Guardia() {
  const s = useSesion()
  if (s.cargando) return <Cargando />
  if (!s.usuario) return <Entrada />
  if (s.sinAcceso) return <SinAcceso motivo={s.sinAcceso} />
  if (!s.taller || !s.yo) return s.admin && !s.tid ? <Navigate to="/admin" replace /> : <CrearTaller />
  return <ProveedorVivo key={s.taller.id}><Marco /></ProveedorVivo>
}

function SinAcceso({ motivo }: { motivo: 'baja' | 'demo_vencida' }) {
  const [preguntar, setPreguntar] = useState(false)
  return (
    <main className="pagina" style={{ paddingTop: '12dvh', maxWidth: 440, gap: 20 }}>
      <Logo alto={40} />
      <h1>{motivo === 'baja' ? 'Ya no tenés acceso a este taller' : 'Terminó la prueba'}</h1>
      <p className="suave">{motivo === 'baja' ? 'El dueño o el encargado te dio de baja. Si fue un error, pedile una invitación nueva.' : `Si querés seguir con ${MARCA}, escribinos y la reactivamos con lo que cargaste.`}</p>
      {motivo === 'demo_vencida' && <a className="boton lleno grande" href={linkWhatsapp(SOPORTE_TEL, `Hola, quiero seguir con ${MARCA}.`)}>Escribir por WhatsApp</a>}
      <button className="boton" onClick={() => setPreguntar(true)}>Entrar con otra cuenta</button>
      {preguntar && <Confirmar titulo="¿Salir de esta cuenta?" texto="Vas a poder entrar con otra cuenta u otra invitación." boton="Salir" hacer={() => void salir()} cerrar={() => setPreguntar(false)} />}
    </main>
  )
}

const CON_BARRA = /^\/(clientes|mas)?$/

function Marco() {
  const pc = useEsPC()
  const { pathname } = useLocation()
  const { taller } = useTaller()
  const lugar = pc && pathname.startsWith('/orden/') && pathname.split('/').length === 3 ? '/' : pathname
  useEffect(() => { scrollTo(0, 0) }, [lugar])
  useEffect(() => { document.title = `${taller.nombre} · ${MARCA}` }, [taller.nombre])
  return (
    <div className={pc ? 'marco pc' : 'marco'}>
      {pc && <Lateral />}
      <div className="marco-cuerpo">
        <Franjas />
        <Suspense fallback={<Cargando />}><Outlet /></Suspense>
      </div>
      {!pc && CON_BARRA.test(pathname) && (
        <div className="barra"><nav aria-label="Secciones">
          <NavLink to="/" end><ClipboardList size={24} />Órdenes</NavLink>
          <NavLink to="/clientes"><Users size={24} />Clientes</NavLink>
          <NavLink to="/mas"><Menu size={24} />Más</NavLink>
        </nav></div>
      )}
    </div>
  )
}

function Lateral() {
  const { taller, yo, vencido } = useTaller()
  const ir = useNavigate()
  return (
    <aside className="lateral">
      <Logo alto={32} />
      <button className="boton talon grande" disabled={vencido} onClick={() => ir('/nueva')}><Plus size={22} />Nueva orden</button>
      <nav aria-label="Secciones">
        <NavLink to="/" end><ClipboardList size={22} />Órdenes</NavLink>
        <NavLink to="/clientes"><Users size={22} />Clientes</NavLink>
        <NavLink to="/mas"><Menu size={22} />Más</NavLink>
      </nav>
      <div className="lateral-pie"><span className="fuerte corta">{taller.nombre}</span><span className="chico suave corta">{yo.nombre}</span></div>
    </aside>
  )
}

function Franjas() {
  const { taller, vencido } = useTaller()
  const { pendientes } = useOrdenes()
  const senial = useConSenial()
  const ir = useNavigate()
  const { pathname } = useLocation()
  const dias = Math.max(0, Math.ceil((taller.plan.hasta.toMillis() - Date.now()) / 864e5))
  const quedan = dias === 1 ? 'Queda 1 día' : `Quedan ${dias} días`
  return (
    <>
      {!senial && <div className="franja sin-senial" role="status">Sin señal. {pendientes ? `Hay ${pendientes === 1 ? '1 orden guardada' : `${pendientes} órdenes guardadas`} en este teléfono. Se envía solo.` : 'Podés seguir: se guarda en este teléfono.'}</div>}
      {taller.plan.tipo === 'demo' && !vencido && pathname === '/' && <div className="franja"><span>Estás probando la app. {quedan}.</span><button onClick={() => ir('/quedarmela')}>Quedármela</button></div>}
      {taller.plan.tipo === 'prueba' && !vencido && dias <= 5 && pathname === '/' && <div className="franja"><span>{quedan} de prueba.</span><button onClick={() => ir('/mas/plan')}>Ver planes</button></div>}
      {vencido && <div className="franja" role="alert"><span>El plan está vencido. Podés ver todo, pero no cargar cosas nuevas.</span><button onClick={() => ir('/mas/plan')}>Renovar</button></div>}
    </>
  )
}
