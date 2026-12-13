import '@fontsource-variable/atkinson-hyperlegible-next'
import './ui/base.css'
import './ui/app.css'
import './ui/instalar'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App'
import { ProveedorSesion } from './datos/sesion'
import { avisar } from './datos/avisador'
import { Tropiezo } from './ui/Tropiezo'

// La versión nueva se aplica cuando la persona quiere: nunca en medio de una carga.
const actualizar = registerSW({
  onNeedRefresh: () => avisar('Hay una versión nueva.', 'ok', { texto: 'Actualizar', hacer: () => void actualizar(true) }),
  onRegisteredSW: (_u, r) => { if (r) setInterval(() => { if (navigator.onLine) void r.update() }, 60 * 60 * 1000) },
})
// Le pide al teléfono que no borre lo guardado sin señal.
void navigator.storage?.persist?.()

createRoot(document.getElementById('raiz')!).render(
  <Tropiezo><BrowserRouter basename="/app"><ProveedorSesion><App /></ProveedorSesion></BrowserRouter></Tropiezo>,
)
