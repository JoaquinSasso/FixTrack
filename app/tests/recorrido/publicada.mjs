// La versión compilada, servida como en línea: direcciones, encabezados y, sobre todo, abrirla sin señal.
// Antes: `npm run probar-publicada` (levanta los emuladores y el sitio en el puerto 5180).
import { correr, entrarInvitado, foto, hasta, igual, leer, ok, telefono, tocar } from './ayuda.mjs'
const SITIO = process.env.BASE ?? 'http://127.0.0.1:5180'

await correr('publicada', async () => {
  console.log('Direcciones')
  for (const [ruta, texto] of [['/', 'queda anotado'], ['/mecanicos/', 'Ese rayón no estaba'], ['/celulares/', 'Cuando te lo dejé'], ['/terminos', 'Términos de uso'], ['/privacidad', 'Ley 25.326'], ['/app/mas/equipo', 'id="raiz"'], ['/s/loquesea', 'Seguí tu reparación']]) {
    const r = await fetch(SITIO + ruta); const t = await r.text()
    if (r.status !== 200 || !t.includes(texto)) throw new Error(`${ruta}: ${r.status}`)
    if (/%[A-Z]+%/.test(t)) throw new Error(`${ruta}: quedó una marca sin reemplazar`)
  }
  ok('abren las siete'); const no = await fetch(`${SITIO}/no-existe`); igual(no.status, 404, 'una dirección que no existe da 404'); igual((await no.text()).includes('No encontramos esa página'), true, 'con una página propia')
  for (const i of ['/compartir.png', '/compartir-cliente.png', '/manifest.webmanifest', '/ventas/mecanicos-foto.webp']) igual((await fetch(SITIO + i)).status, 200, i)
  const s = (await fetch(`${SITIO}/s/x`)).headers; igual(s.get('x-robots-tag'), 'noindex, nofollow', 'el link del cliente no se indexa'); igual(s.get('referrer-policy'), 'no-referrer', 'ni se filtra a otros sitios')
  igual((await fetch(`${SITIO}/sw.js`)).headers.get('cache-control'), 'no-cache', 'las versiones nuevas se ven en el momento')

  console.log('De la página de venta al taller')
  const p = await telefono('dueño'); await p.goto(`${SITIO}/celulares/`); await p.getByRole('link', { name: 'Probarla gratis' }).first().click()
  await p.getByLabel('Correo').fill('publicada@taller.test'); await p.getByLabel('Contraseña').fill('prueba-1234'); await tocar(p, 'Crear cuenta', { exact: true })
  await p.getByText('Contanos de tu taller').waitFor(); igual(await p.getByRole('button', { name: 'Celulares y PC' }).getAttribute('aria-pressed'), 'true', 'viene elegido el rubro de la página')
  await p.getByLabel('Nombre del taller').fill('Servicio Centro'); await p.getByLabel('Tu nombre').fill('Hugo'); await p.getByLabel('Teléfono del taller').fill('264 528-8667'); await tocar(p, 'Empezar a usarlo'); await p.getByText('Todavía no hay trabajos').waitFor()
  const tid = (await leer('talleres'))[0].id; igual((await leer('talleres'))[0].rubro, 'celulares', 'se crea como servicio técnico')

  console.log('Abrir sin señal')
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true)); await hasta(() => p.evaluate(async () => { for (const c of await caches.keys()) if ((await (await caches.open(c)).keys()).length > 20) return true; return false }), 'que se guarde la app en el teléfono')
  await p.reload(); await p.getByText('Todavía no hay trabajos').waitFor(); igual(await p.evaluate(() => !!navigator.serviceWorker.controller), true, 'la app queda guardada en el teléfono')
  await p.context().setOffline(true); await p.reload(); await p.getByText('Todavía no hay trabajos').waitFor(); ok('abre sin señal'); await foto(p, 'publicada-sin-senial')
  await tocar(p, 'Nueva orden'); await p.getByLabel('Teléfono del cliente').fill('2644999999'); await p.getByLabel('Nombre').fill('Sin Señal'); await p.getByLabel('Marca').fill('Motorola'); await p.getByLabel('Modelo').fill('G54')
  await tocar(p, 'Sacar fotos'); await p.waitForTimeout(700); await p.getByRole('button', { name: /^Sacar foto:/ }).click(); await p.waitForTimeout(400); await tocar(p, /^Listo/); await p.locator('.grilla-fotos img').first().waitFor()
  await tocar(p, 'Guardar orden'); await p.getByRole('heading', { name: 'Cómo entró' }).waitFor(); await tocar(p, 'Después'); await p.getByText('Historial').waitFor()
  await p.reload(); await p.getByText('Historial').waitFor(); await p.getByText('Motorola G54').first().waitFor(); ok('la orden cargada sin señal sigue al cerrar y abrir')
  for (const [ruta, texto] of [['/app/clientes', 'Clientes'], ['/app/mas', 'Descargar mis datos'], ['/app/mas/mensajes', 'Listo para retirar'], ['/app/mas/plan', 'Precios por mes']]) { await p.goto(SITIO + ruta); await p.getByText(texto).first().waitFor() }
  ok('abre las demás pantallas sin señal'); igual((await leer(`talleres/${tid}/ordenes`)).length, 0, 'todavía no llegó nada')
  await p.context().setOffline(false); await hasta(async () => (await leer(`talleres/${tid}/ordenes`)).some((o) => o.numero === 1 && o.fotos === 1), 'la orden con su foto', 40000); ok('al volver la señal llega sola, con la foto')

  console.log('Con la versión compilada')
  await p.goto(`${SITIO}/app/mas/equipo`); const t = await telefono('técnico'); await entrarInvitado(t, (await invitarEn(p)), 'Marcos'); await t.getByText('Motorola G54').waitFor(); ok('entra un técnico con invitación')
  const pub = (await leer('publico'))[0]; const c = await telefono('cliente'); await c.goto(`${SITIO}/s/${pub.id}`); await c.getByText('Paso a paso').waitFor(); ok('el cliente ve su orden')
})

async function invitarEn(p) {
  await tocar(p, 'Sumar a alguien'); await tocar(p, 'Mostrar el código')
  const href = await p.getByRole('link', { name: 'Mandarlo por WhatsApp' }).getAttribute('href')
  return decodeURIComponent(href).match(/https?:\/\/\S+\/entrar\/\S+/)[0]
}
