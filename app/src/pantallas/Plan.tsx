import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { MessageCircle } from 'lucide-react'
import { auth } from '../datos/firebase'
import { useTaller } from '../datos/sesion'
import { quedarseConLaDemo } from '../datos/convertir'
import { avisar, registrarError } from '../datos/avisador'
import { explicar } from '../datos/errores-auth'
import { Encabezado } from '../ui/piezas'
import { linkWhatsapp } from '../dominio/mensajes'
import { plata } from '../dominio/texto'
import { DIAS_PRUEBA, MARCA, PLANES, SOPORTE_TEL } from '../marca'
import { Vincular } from './Mas'

const larga = (ms: number) => new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Argentina/Buenos_Aires' }).format(ms)

export function PlanVer() {
  const { taller, yo, vencido } = useTaller()
  if (yo.rol !== 'duenio') return <main className="pagina"><Encabezado titulo="Plan" volver="/mas" /><p>El plan lo maneja el dueño del taller.</p></main>
  const p = taller.plan
  return (
    <main className="pagina">
      <Encabezado titulo="Plan" volver="/mas" />
      <section className={`aviso ${vencido ? 'rojo' : 'azul'}`}>
        <p className="fuerte">{p.tipo === 'pago' ? `Plan ${p.nombre ?? ''}` : 'Prueba gratis'}</p>
        <p>{vencido ? 'Venció' : 'Vence'} el {larga(p.hasta.toMillis())}. Hasta {p.personas} personas.</p>
        {vencido && <p>Tus datos siguen guardados. Podés ver todo y descargarlo, pero no cargar cosas nuevas.</p>}
      </section>
      <section className="pila">
        <h2>Precios por mes</h2>
        {PLANES[taller.rubro].map((x) => (
          <div key={x.id} className="tarjeta">
            <div className="plan"><span><span className="fuerte">{x.nombre}</span><br /><span className="suave">Hasta {x.personas} personas a la vez</span></span><span className="precio num">{plata(x.precio)}</span></div>
            <a className="boton lleno" target="_blank" rel="noopener" href={linkWhatsapp(SOPORTE_TEL, `Hola, soy ${yo.nombre} de ${taller.nombre}. Quiero el plan ${x.nombre} de ${MARCA}.`)}><MessageCircle size={20} />Contratar por WhatsApp</a>
          </div>
        ))}
        <p className="suave">El precio es por taller. Órdenes, clientes y fotos sin límite de cantidad. Pagando el año completo, abonás 10 meses.</p>
      </section>
    </main>
  )
}

/** De demo a cuenta propia: se vincula el acceso y se borran los ejemplos. */
export function Quedarmela() {
  const { taller, yo, equipo } = useTaller()
  const ir = useNavigate()
  const [paso, setPaso] = useState<'acceso' | 'pasando'>('acceso')
  const [mal, setMal] = useState<string | null>(null)
  if (yo.rol !== 'duenio' || (taller.plan.tipo !== 'demo' && paso === 'acceso')) return <Navigate to="/" replace />
  const seguir = async () => {
    setPaso('pasando'); setMal(null)
    try {
      await quedarseConLaDemo(taller, equipo)
      avisar('Listo: el taller ya es tuyo'); ir('/', { replace: true })
    } catch (e) { registrarError(e, 'quedármela'); setMal(explicar(e)); setPaso('acceso') }
  }
  return (
    <main className="pagina" style={{ maxWidth: 480 }}>
      <Encabezado titulo={`Quedarte con ${taller.nombre}`} volver="/" />
      {paso === 'pasando' ? <p role="status" className="aviso azul">Preparando tu taller. Puede tardar un minuto: no cierres la app.</p> : <>
        <p>Empiezan {DIAS_PRUEBA} días gratis, sin tarjeta. Se borran las órdenes de ejemplo y quedan las que cargaste vos.</p>
        {mal && <p className="aviso rojo" role="alert">{mal}</p>}
        {auth.currentUser?.isAnonymous ? <Vincular alListo={seguir} /> : <button className="boton lleno grande" onClick={() => void seguir()}>Empezar la prueba</button>}
      </>}
    </main>
  )
}
