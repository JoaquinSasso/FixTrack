// Panel propio, demo en el teléfono del dueño, «Quedármela» y vencimiento. Corre para los dos rubros.
import { BASE, admin, cargarOrden, correr, entrarInvitado, foto, hasta, igual, leer, ok, telefono, tocar } from './ayuda.mjs'

for (const rubro of ['Mecánico', 'Celulares']) await correr(`demo-${rubro}`, async () => {
  console.log(`Demo de ${rubro}`)
  const a = await telefono('vendedor'); await a.goto(`${BASE}/app/?nueva`)
  await a.getByLabel('Correo').fill('admin@taller.test'); await a.getByLabel('Contraseña').fill('prueba-1234'); await tocar(a, 'Crear cuenta', { exact: true })
  await a.getByText('Contanos de tu taller').waitFor()
  const uid = await a.evaluate(() => new Promise((r) => { const q = indexedDB.open('firebaseLocalStorageDb'); q.onsuccess = () => { const g = q.result.transaction('firebaseLocalStorage').objectStore('firebaseLocalStorage').getAll(); g.onsuccess = () => r(g.result[0].value.uid) } }))
  await admin('PATCH', `administradores/${uid}`, { desde: { stringValue: 'prueba' } })
  await a.goto(`${BASE}/app/`); await a.getByRole('heading', { name: 'Panel propio' }).waitFor(); ok('el administrador entra a su panel')

  await tocar(a, 'Nueva demo'); if (rubro === 'Celulares') await a.getByRole('dialog').getByRole('button', { name: 'Celulares' }).click()
  await a.getByLabel('Nombre del taller').fill('Taller Los Andes'); await a.getByLabel('WhatsApp del dueño').fill('264 5288667'); await a.getByLabel('Con quién hablo').fill('Hugo'); await a.getByLabel('Mi nombre').fill('Joaquín')
  const t0 = Date.now(); await tocar(a, 'Armar la demo'); await a.getByText('La demo de Taller Los Andes').waitFor({ timeout: 60000 }); ok(`demo armada en ${Math.round((Date.now() - t0) / 1000)} s`); await foto(a, 'demo-lista')
  const link = decodeURIComponent(await a.getByRole('link', { name: 'Mandársela por WhatsApp' }).getAttribute('href')).match(/https?:\/\/\S+/g).at(-1)
  await tocar(a, 'Entrar yo también'); await a.getByText('Todas 6').waitFor()

  const h = await telefono('dueño'); await h.goto(link); await h.getByText('Esta es la prueba de Taller Los Andes').waitFor(); await foto(h, 'demo-invitacion')
  await entrarInvitado(h, link, 'Hugo'); await h.getByText('Todas 6').waitFor(); await h.getByText('Estás probando la app. Quedan 7 días.').waitFor(); ok('el dueño entra sin cuenta y ve los ejemplos'); await foto(h, 'demo-inicio', true)
  await h.getByRole('button', { name: /Ana Romero/ }).click(); await h.getByText('Historial').waitFor(); await h.waitForTimeout(500); await foto(h, 'demo-orden', true)
  await tocar(h, 'Volver')

  console.log('Lo que carga el dueño')
  await tocar(h, 'Nueva orden'); await h.getByLabel('Teléfono del cliente').fill('2644777777'); await h.getByLabel('Nombre').fill('Cliente Real'); await h.getByLabel('Marca').fill(rubro === 'Celulares' ? 'Samsung' : 'Ford'); await h.getByLabel('Modelo').fill('Propio')
  await foto(h, 'demo-nueva', true); await tocar(h, 'Guardar orden'); await h.getByRole('heading', { name: 'Cómo entró' }).waitFor(); await foto(h, 'demo-ingreso', true)
  await tocar(h, 'Después'); await h.getByRole('heading', { name: 'Orden 8' }).waitFor(); ok('su orden sigue la numeración: 8')

  console.log('Quedármela')
  await h.goto(`${BASE}/app/`); await tocar(h, 'Quedármela'); await h.getByText('Empiezan 14 días gratis').waitFor(); await foto(h, 'quedarmela', true)
  await h.getByLabel('Correo').fill('hugo@taller.test'); await h.getByLabel('Elegí una contraseña').fill('prueba-1234'); await tocar(h, 'Guardar', { exact: true })
  await h.getByText('Todas 1').waitFor({ timeout: 60000 }); ok('quedan solo las órdenes propias'); await foto(h, 'quedarmela-lista')
  const t = (await leer('talleres'))[0]
  igual(t.plan.tipo, 'prueba', 'pasa a prueba'); igual(Math.round((Date.parse(t.plan.hasta) - Date.now()) / 864e5), 14, 'con 14 días')
  await hasta(async () => (await leer(`talleres/${t.id}/clientes`)).length === 1, 'borrar los clientes de ejemplo'); ok('se borraron los clientes de ejemplo')
  igual((await leer(`talleres/${t.id}/equipos`)).length, 1, 'y los equipos'); await hasta(async () => (await leer('publico')).length === 1, 'links'); ok('y los links de los ejemplos')
  await hasta(async () => (await leer('publico'))[0].vence === null, 'el link sin vencimiento'); ok('el link del cliente real ya no vence')
  igual((await leer(`talleres/${t.id}/miembros`)).filter((m) => m.activo).map((m) => m.nombre).join(), 'Hugo', 'salen el vendedor y los técnicos inventados')
  await a.getByText('Ya no tenés acceso a este taller').waitFor(); ok('el vendedor deja de ver el taller')

  console.log('Desde otro teléfono')
  const o = await telefono('otro'); await o.goto(`${BASE}/app/`); await o.getByLabel('Correo').fill('hugo@taller.test'); await o.getByLabel('Contraseña').fill('prueba-1234'); await tocar(o, 'Entrar', { exact: true }); await o.getByText('Todas 1').waitFor(); ok('entra con su cuenta nueva')

  console.log('Vencimiento')
  await admin('PATCH', `talleres/${t.id}?updateMask.fieldPaths=plan.hasta`, { plan: { mapValue: { fields: { hasta: { timestampValue: new Date(Date.now() - 1000).toISOString() } } } } })
  await h.goto(`${BASE}/app/`); await h.getByText('El plan está vencido').waitFor(); igual(await h.getByRole('button', { name: 'Nueva orden' }).isDisabled(), true, 'vencido: se ve todo, no se carga'); await foto(h, 'vencido')
  await tocar(h, 'Renovar'); await h.getByText('Precios por mes').waitFor(); await foto(h, 'plan', true)
})
