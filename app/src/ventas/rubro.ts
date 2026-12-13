// Al crear el taller ya viene elegido el rubro de la página por la que entró.
import './ventas.css'
try { localStorage.setItem('rubro', location.pathname.startsWith('/celulares') ? 'celulares' : 'mecanica') } catch { /* sin permiso para guardar: lo elige a mano */ }
