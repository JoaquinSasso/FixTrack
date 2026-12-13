// Saca las pantallas que muestran las páginas de venta. Son de la app de verdad, con los datos de la demo.
// Hace falta tener corriendo `npm run emuladores` y `npm run dev`. Deja los archivos en public/ventas/.
import sharp from 'sharp'
import { BASE, abrir, admin, entrarInvitado, leer, limpiar, telefono, tocar } from '../tests/recorrido/ayuda.mjs'

const guardar = async (origen, nombre, ancho) => sharp(origen).resize({ width: ancho }).webp({ quality: 82 }).toFile(`public/ventas/${nombre}.webp`)
const campo = (v) => ({ mapValue: { fields: v } })

for (const rubro of ['mecanicos', 'celulares']) {
  await limpiar(); const b = await abrir()
  const cel = rubro === 'celulares'
  const a = await telefono('vendedor'); await a.goto(`${BASE}/app/?nueva`)
  await a.getByLabel('Correo').fill('admin@taller.test'); await a.getByLabel('Contraseña').fill('prueba-1234'); await tocar(a, 'Crear cuenta', { exact: true }); await a.getByText('Contanos de tu taller').waitFor()
  const uid = await a.evaluate(() => new Promise((r) => { const q = indexedDB.open('firebaseLocalStorageDb'); q.onsuccess = () => { const g = q.result.transaction('firebaseLocalStorage').objectStore('firebaseLocalStorage').getAll(); g.onsuccess = () => r(g.result[0].value.uid) } }))
  await admin('PATCH', `administradores/${uid}`, { desde: { stringValue: 'capturas' } })
  await a.goto(`${BASE}/app/`); await tocar(a, 'Nueva demo'); if (cel) await a.getByRole('dialog').getByRole('button', { name: 'Celulares' }).click()
  await a.getByLabel('Nombre del taller').fill(cel ? 'Servicio técnico Centro' : 'Taller Los Andes'); await a.getByLabel('WhatsApp del dueño').fill('264 5550100'); await a.getByLabel('Mi nombre').fill('Demo')
  await tocar(a, 'Armar la demo'); await a.getByText(/^La demo de/).waitFor({ timeout: 60000 })
  const link = decodeURIComponent(await a.getByRole('link', { name: 'Mandársela por WhatsApp' }).getAttribute('href')).match(/https?:\/\/\S+/g).at(-1)
  await tocar(a, 'Entrar yo también'); await a.getByText('Todas 6').waitFor()
  const t = (await leer('talleres'))[0]
  // Sin la franja de «estás probando»: se muestra lo que ve quien ya la usa.
  await admin('PATCH', `talleres/${t.id}?updateMask.fieldPaths=plan.tipo`, { plan: campo({ tipo: { stringValue: 'pago' } }) })

  const h = await telefono('dueño'); await entrarInvitado(h, link, 'Hugo'); await h.getByText('Todas 6').waitFor(); await h.waitForTimeout(1200)
  await guardar(await h.screenshot(), `${rubro}-lista`, 780)
  await h.context().setOffline(true); await h.getByText('Sin señal.').waitFor(); await h.waitForTimeout(400)
  await guardar(await h.screenshot(), `${rubro}-sin-senial`, 780); await h.context().setOffline(false); await h.waitForTimeout(800)

  await h.getByRole('button', { name: /Ana Romero/ }).click(); await h.getByText('Historial').waitFor(); await h.waitForTimeout(1200)
  await h.getByRole('button', { name: cel ? /Frente/ : /Lado derecho/ }).first().click(); await h.setViewportSize({ width: 390, height: 620 }); await h.waitForTimeout(1500)
  await guardar(await h.screenshot(), `${rubro}-foto`, 780); await h.setViewportSize({ width: 390, height: 844 })

  await h.goto(`${BASE}/app/`); await h.getByRole('button', { name: /Diego Vega/ }).click(); await tocar(h, 'Entregar'); await h.getByLabel('Cuánto pagó').fill('60000'); await h.getByText(/^Queda debiendo/).waitFor(); await h.waitForTimeout(500)
  await guardar(await h.screenshot(), `${rubro}-entregar`, 780)

  const publico = await leer('publico'); const de = (n) => publico.find((p) => p.cliente.startsWith(n) && p.estado !== 'entregado')
  const c = await telefono('cliente')
  await c.goto(`${BASE}/s/${de('Marcelo').id}`); await c.getByText('Paso a paso').waitFor(); await c.waitForTimeout(800)
  await guardar(await c.screenshot(), `${rubro}-cliente`, 780)
  await c.goto(`${BASE}/s/${de('Ana').id}`); await c.getByText('Paso a paso').waitFor(); await c.getByRole('heading', { name: /Cómo entró/ }).evaluate((x) => x.closest('section').scrollIntoView()); await c.waitForTimeout(800)
  await guardar(await c.screenshot(), `${rubro}-cliente-ingreso`, 780)
  // El dibujo suelto, sin el cartel de «Foto de ejemplo», para las puertas de la página de inicio.
  await c.locator('[data-foto]', { hasText: cel ? 'Frente' : 'Lado derecho' }).click(); await c.locator('dialog img[src^="blob:"]').waitFor()
  const dibujo = Buffer.from(await c.locator('dialog img').evaluate(async (i) => { const l = document.createElement('canvas'); l.width = i.naturalWidth; l.height = i.naturalHeight; l.getContext('2d').drawImage(i, 0, 0); return l.toDataURL('image/png').split(',')[1] }), 'base64')
  const { width, height } = await sharp(dibujo).metadata(); const alto = Math.round(height * 0.8); const ancho = Math.min(width, Math.round(alto * 1.6))
  await sharp(dibujo).extract({ left: Math.round((width - ancho) / 2), top: height - alto, width: ancho, height: alto }).resize({ width: 900, height: 563, fit: 'cover' }).webp({ quality: 85 }).toFile(`public/ventas/puerta-${rubro}.webp`)

  const g = await telefono('pc', { pc: true }); await g.setViewportSize({ width: 1440, height: 720 }); await g.goto(`${BASE}/app/`)
  await g.getByLabel('Correo').fill('admin@taller.test'); await g.getByLabel('Contraseña').fill('prueba-1234'); await tocar(g, 'Entrar', { exact: true })
  await g.getByRole('region', { name: 'En trabajo', exact: true }).getByText('Ana Romero').waitFor(); await g.waitForTimeout(1200)
  await guardar(await g.screenshot(), `${rubro}-pc`, 1440)
  await b.close()
}
