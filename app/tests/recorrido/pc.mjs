// Tablero de PC: arrastrar, abrir el detalle al costado, buscar y filtrar. Y el resto de las pantallas.
import { BASE, cargarOrden, correr, crearTaller, foto, hasta, igual, leer, limpio, ok, telefono, tocar } from './ayuda.mjs'

await correr('pc', async () => {
  const p = await telefono('pc', { pc: true }); await crearTaller(p, { correo: 'pc@taller.test', nombre: 'Taller El Cruce', persona: 'Roberto' })
  const tid = (await leer('talleres'))[0].id; await foto(p, 'pc-vacio')
  await cargarOrden(p, { tel: '2644111111', nombre: 'Ana Romero', patente: 'AA111AA', modelo: 'Cronos' }); await foto(p, 'pc-ingreso'); await tocar(p, 'Después')
  await p.getByRole('heading', { name: 'Orden 1' }).waitFor()
  await cargarOrden(p, { tel: '2644222222', nombre: 'Beto Díaz', patente: 'BB222BB', marca: 'Ford', modelo: 'Ka' }); await tocar(p, 'Después')
  await cargarOrden(p, { tel: '2644333333', nombre: 'Caro Paz', patente: 'CC333CC', marca: 'Renault', modelo: 'Clio' }); await tocar(p, 'Después')
  await p.getByRole('heading', { name: 'Orden 3' }).waitFor(); await foto(p, 'pc-panel')
  await tocar(p, 'Cerrar el detalle'); const col = (n) => p.getByRole('region', { name: n, exact: true }); const estado = async (n) => (await leer(`talleres/${tid}/ordenes`)).find((o) => o.cliente.nombre === n).estado
  await col('Recibido').getByText('Caro Paz').waitFor(); igual(await col('Recibido').locator('.orden').count(), 3, 'tres en Recibido')

  await col('Recibido').locator('.orden', { hasText: 'Ana' }).dragTo(col('En trabajo')); await col('En trabajo').getByText('Ana Romero').waitFor()
  await hasta(async () => (await estado('Ana Romero')) === 'en_trabajo', 'arrastrar'); ok('arrastrar cambia el estado')
  await col('Recibido').locator('.orden', { hasText: 'Beto' }).dragTo(col('Esperando respuesta')); await p.getByRole('heading', { name: /Presupuesto · Ford Ka/ }).waitFor(); ok('arrastrar a Presupuestado abre el presupuesto')
  await p.getByLabel('Precio').fill('85000'); await foto(p, 'pc-presupuesto'); await tocar(p, 'Guardar sin mandarlo'); await p.getByText('$85.000 esperando respuesta').waitFor()
  await tocar(p, 'Cerrar el detalle'); await col('Esperando respuesta').locator('.orden', { hasText: 'Beto' }).dragTo(col('Aprobado')); await hasta(async () => (await leer(`talleres/${tid}/ordenes`)).find((o) => o.numero === 2).presupuesto.estado === 'aprobado', 'aprobar'); ok('arrastrar a Aprobado anota la aprobación')
  await p.getByLabel('Buscar órdenes').fill('cc333'); await p.waitForTimeout(400); igual(await p.locator('.columna .orden').count(), 1, 'buscar por patente'); await p.getByLabel('Buscar órdenes').fill('')
  await p.getByLabel('Responsable').selectOption({ label: 'Mis órdenes' }); await p.waitForTimeout(200); igual(await p.locator('.columna .orden').count(), 0, 'filtrar por responsable'); await p.getByLabel('Responsable').selectOption('')
  await foto(p, 'pc-tablero')

  console.log('Entregar, deuda y garantía')
  await col('Aprobado').locator('.orden').click(); await tocar(p, 'Empezar a trabajar'); await tocar(p, 'Marcar como listo'); await tocar(p, 'Entregar')
  await p.getByRole('dialog').getByLabel('Cuánto pagó').fill('50000'); await p.getByText('Queda debiendo $35.000').waitFor(); await p.getByRole('button', { name: 'En 10.000 km' }).click(); await foto(p, 'pc-entregar'); await p.getByRole('dialog').getByRole('button', { name: 'Entregar', exact: true }).click()
  await p.getByText('debe $35.000').waitFor(); ok('queda la deuda')
  await p.getByRole('link', { name: 'Beto Díaz' }).click(); await p.getByText('Debe $35.000').waitFor(); ok('la deuda está en la ficha del cliente'); await foto(p, 'pc-cliente')
  await p.getByRole('button', { name: /Ford Ka/ }).first().click(); await p.getByText('Próximo service').waitFor(); await foto(p, 'pc-vehiculo')
  await p.locator('.pie').getByRole('button', { name: 'Nueva orden' }).click(); await p.getByText('Ya vino una vez').waitFor(); await p.getByLabel('Vuelve por garantía').check(); igual(await p.getByLabel('Nombre').inputValue(), 'Beto Díaz', 'trae al cliente solo'); await foto(p, 'pc-garantia')
  await tocar(p, 'Guardar orden'); await tocar(p, 'Después'); await p.getByRole('link', { name: /Volvió por garantía/ }).waitFor(); ok('la orden nueva queda atada a la anterior')

  console.log('Clientes, números y ajustes')
  await p.goto(`${BASE}/app/clientes`); await p.getByLabel('Buscar clientes').fill('caro'); await p.waitForTimeout(700); igual(await p.locator('.lista .renglon').count(), 1, 'buscar cliente por nombre')
  await p.getByLabel('Buscar clientes').fill('264411'); await p.getByRole('button', { name: /Ana Romero/ }).waitFor(); ok('por teléfono'); await p.getByLabel('Buscar clientes').fill('BB222'); await p.getByRole('button', { name: /Ford Ka/ }).waitFor(); ok('por patente')
  await p.goto(`${BASE}/app/mas/numeros`); await p.getByText('Entraron').waitFor(); await p.waitForTimeout(500); await foto(p, 'pc-numeros'); igual(await p.locator('.cifras div', { hasText: 'Entraron' }).locator('dd').innerText(), '4', 'entraron 4')
  await p.goto(`${BASE}/app/mas/taller`); await p.getByLabel('Dirección').fill('Mitre 450'); await p.getByLabel('Los técnicos ven los precios').check(); await foto(p, 'pc-datos'); await tocar(p, 'Guardar', { exact: true }); await hasta(async () => { const t = (await leer('talleres'))[0]; return t.direccion === 'Mitre 450' && t.ajustes.tecnicoVePrecios }, 'datos del taller'); ok('datos del taller')
  await p.goto(`${BASE}/app/mas/mensajes`); await p.getByLabel('Listo para retirar').fill('Hola {cliente}, pasá a buscar {equipo}. {link}'); await p.getByText('Así le llega: Hola Ana, pasá a buscar tu Fiat Cronos. link').waitFor(); await foto(p, 'pc-mensajes'); await tocar(p, 'Guardar', { exact: true }); await hasta(async () => (await leer('talleres'))[0].mensajes?.listo, 'mensajes'); ok('mensajes propios')
  await p.goto(`${BASE}/app/mas`); await foto(p, 'pc-mas'); const [csv] = await Promise.all([p.waitForEvent('download'), tocar(p, /Descargar mis datos/)]); await csv.saveAs('capturas/ordenes.csv'); ok('planilla con los datos')
  await tocar(p, 'Salir'); await p.getByRole('dialog').getByRole('button', { name: 'Salir', exact: true }).click(); await p.getByRole('heading', { name: 'Entrá a tu taller' }).waitFor({ timeout: 20000 }); await limpio(p); ok('al salir no queda nada del taller')
  await p.getByLabel('Correo').fill('pc@taller.test'); await p.getByLabel('Contraseña').fill('prueba-1234'); await tocar(p, 'Entrar', { exact: true }); await col('En trabajo').getByText('Ana Romero').waitFor(); ok('vuelve a entrar y está todo')
})
