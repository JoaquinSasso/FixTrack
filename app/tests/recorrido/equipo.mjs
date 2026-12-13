// Varios teléfonos en el mismo taller: invitaciones, cargas simultáneas, sin señal, bajas y cambio de taller.
import { BASE, admin, cargarOrden, correr, crearTaller, entrarInvitado, fallas, foto, hasta, igual, invitar, leer, limpio, ok, telefono, tocar } from './ayuda.mjs'

await correr('equipo', async () => {
  const d = await telefono('dueño'); await crearTaller(d, { correo: 'duenio@taller.test', nombre: 'Taller El Cruce', persona: 'Roberto' })
  const tid = (await leer('talleres'))[0].id

  console.log('Invitaciones')
  const link = await invitar(d); await foto(d, 'equipo')
  const t1 = await telefono('técnico 1'); await entrarInvitado(t1, link, 'Juan'); await t1.getByText('Todavía no hay trabajos').waitFor(); ok('el técnico entra con el link, sin cuenta')
  const t2 = await telefono('técnico 2'); await t2.goto(link); await t2.getByText('Esta invitación ya se usó').waitFor(); ok('el link no sirve dos veces')
  await entrarInvitado(t2, await invitar(d), 'Marcos'); await t2.getByText('Todavía no hay trabajos').waitFor()
  await d.getByText('3 de 8 personas').waitFor(); ok('el dueño ve a los tres')
  await t1.goto(`${BASE}/app/mas`); await t1.getByText('Juan, en Taller El Cruce').waitFor()
  igual(await t1.getByText('Números').count(), 0, 'el técnico no ve Números'); igual(await t1.getByText('Datos del taller').count(), 0, 'ni los datos del taller')
  await t1.goto(`${BASE}/app/`); await d.goto(`${BASE}/app/`)

  console.log('Los tres cargan a la vez')
  await Promise.all([
    cargarOrden(d, { tel: '2644111111', nombre: 'Ana', patente: 'AA111AA' }),
    cargarOrden(t1, { tel: '2644222222', nombre: 'Beto', patente: 'BB222BB', fotos: 2 }),
    cargarOrden(t2, { tel: '2644333333', nombre: 'Caro', patente: 'CC333CC' }),
  ])
  const nros = async () => (await leer(`talleres/${tid}/ordenes`)).map((o) => o.numero).sort((a, b) => a - b).join()
  await hasta(async () => (await nros()) === '1,2,3', 'los tres números'); ok('números 1, 2 y 3, sin repetir')
  for (const p of [d, t1, t2]) { await p.goto(`${BASE}/app/?ver=todas`); await p.getByText('Todas 3').waitFor() } ok('los tres ven las tres órdenes')

  console.log('Precios ocultos')
  await t1.getByRole('button', { name: /Ana/ }).click(); await t1.getByText('Responsable').waitFor()
  igual(await t1.locator('.dato', { hasText: 'Presupuesto' }).count(), 0, 'el técnico no ve el presupuesto')
  await tocar(t1, 'Empezar a trabajar'); await d.getByText('En trabajo').waitFor(); ok('el cambio de estado llega al dueño en el momento')

  console.log('Sin señal')
  await t1.goto(`${BASE}/app/`); await t1.getByText('Todas 3').waitFor()
  await t1.contexto.setOffline(true); await t2.contexto.setOffline(true)
  await t1.getByText('Sin señal.').waitFor()
  await Promise.all([
    cargarOrden(t1, { tel: '2644555555', nombre: 'Dina', patente: 'DD444DD', fotos: 2 }),
    cargarOrden(t2, { tel: '2644555555', nombre: 'Dina', patente: 'DD444DD' }),
    cargarOrden(d, { tel: '2644666666', nombre: 'Elsa', patente: 'EE555EE' }),
  ])
  await t1.getByLabel('Kilómetros').fill('51000'); await tocar(t1, 'Cerrar el ingreso'); await tocar(t1, 'Cerrar y mandarle el link')
  await t1.getByRole('heading', { name: /^Orden [A-Z2-9]{4}$/ }).waitFor(); await foto(t1, 'sin-senial'); ok('sin señal la orden se nombra con un código')
  igual((await leer(`talleres/${tid}/ordenes`)).length, 4, 'todavía no llegó nada de los que no tienen señal')
  await t1.contexto.setOffline(false); await t2.contexto.setOffline(false)
  await hasta(async () => (await nros()) === '1,2,3,4,5,6', 'numerar al volver la señal', 40000); ok('al volver la señal llegan y se numeran del 1 al 6')
  await t1.getByRole('heading', { name: /^Orden [456]$/ }).waitFor(); ok('el teléfono muestra el número definitivo')
  igual((await leer(`talleres/${tid}/equipos`)).filter((e) => e.serie === 'DD444DD').length, 1, 'el mismo auto cargado dos veces sin señal queda una sola vez')
  const dina = (await leer(`talleres/${tid}/ordenes`)).filter((o) => o.cliente.nombre === 'Dina')
  igual(dina.filter((o) => o.ingreso.selladoEn).length, 1, 'el ingreso cerrado sin señal quedó cerrado'); igual(dina.map((o) => o.fotos).sort().join(), '0,2', 'llegaron las dos fotos')

  console.log('Lo último que se escribe no se pierde')
  await t2.getByLabel('Kilómetros').fill('77123'); await tocar(t2, 'Después')
  await hasta(async () => (await leer(`talleres/${tid}/ordenes`)).some((o) => o.ingreso.km === '77123'), 'los kilómetros escritos justo antes de salir'); ok('se guarda al salir de la pantalla')

  console.log('Baja y vuelta')
  await d.goto(`${BASE}/app/mas/equipo`); await d.getByRole('button', { name: /Marcos/ }).click(); await tocar(d, 'Dar de baja'); await d.getByText('deja de ver el taller').waitFor(); await tocar(d, 'Dar de baja')
  await t2.getByText('Ya no tenés acceso a este taller').waitFor(); await foto(t2, 'de-baja'); ok('pierde el acceso en el momento')
  await entrarInvitado(t2, await invitar(d), 'Marcos'); await t2.getByText('Todas 6').waitFor(); ok('vuelve con otra invitación')

  console.log('Avisos de error')
  // Al volver la señal el teléfono puede mandar dos veces lo mismo, y el servidor rechaza la copia.
  const rechazo = (oid) => d.evaluate(async ([tid, oid]) => {
    // La misma copia del módulo que usa la app: Vite le agrega una marca a la dirección cuando cambia.
    const cargado = (n) => performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.includes(n)).at(-1)
    const [{ guardar }, { refOrden }] = await Promise.all([import(cargado('/datos/avisador.ts')), import(cargado('/datos/ordenes.ts'))])
    guardar(Promise.reject(Object.assign(new Error('rechazo de prueba'), { code: 'permission-denied' })), 'prueba', 'No se pudo guardar la orden.', refOrden(tid, oid))
  }, [tid, oid])
  await rechazo((await leer(`talleres/${tid}/ordenes`))[0].id); await d.waitForTimeout(1000); igual(await d.locator('.cartel.error').count(), 0, 'si lo guardado ya había llegado, no avisa un error')
  await rechazo('no-existe'); await d.locator('.cartel.error').waitFor(); ok('si de verdad no llegó, avisa')
  fallas.splice(0, fallas.length, ...fallas.filter((f) => !f.includes('rechazo de prueba')))

  console.log('Cambio de taller')
  const d2 = await telefono('dueño 2'); await crearTaller(d2, { correo: 'otro@taller.test', nombre: 'Taller Norte', persona: 'Silvia' })
  await t2.goto(await invitar(d2)); await t2.getByText('Ahora estás en Taller El Cruce').waitFor()
  await t2.getByLabel('¿Cómo te llamás?').fill('Marcos'); await tocar(t2, 'Entrar', { exact: true })
  await t2.getByRole('heading', { name: 'Taller Norte' }).waitFor(); await t2.getByText('Todavía no hay trabajos').waitFor(); ok('pasa al otro taller sin mezclar órdenes')
  await d2.goto(`${BASE}/app/`); await cargarOrden(d2, { tel: '2644555555', nombre: 'Nora Vega', patente: 'EE555EE' }); await d2.goto(`${BASE}/app/`); await t2.getByText('Nora Vega').waitFor()
  await d2.goto(`${BASE}/app/mas/equipo`); await d2.getByRole('button', { name: /Marcos/ }).click(); await tocar(d2, 'Dar de baja'); await d2.getByText('deja de ver el taller').waitFor(); await tocar(d2, 'Dar de baja')
  await t2.getByText('Ya no tenés acceso a este taller').waitFor(); await tocar(t2, 'Entrar con otra cuenta'); await t2.getByRole('dialog').getByRole('button', { name: 'Salir', exact: true }).click()
  await t2.getByRole('heading', { name: 'Entrá a tu taller' }).waitFor(); await limpio(t2); ok('dado de baja, al salir no le quedan datos de clientes en el teléfono')

  console.log('Invitación con problemas')
  const t4 = await telefono('técnico 4'); const inv4 = await invitar(d2); await t4.goto(inv4); await t4.getByLabel('¿Cómo te llamás?').fill('Darío')
  await t4.context().setOffline(true); await tocar(t4, 'Entrar', { exact: true }); await t4.getByText('Está tardando').waitFor(); ok('sin señal, avisa que está tardando')
  await t4.context().setOffline(false); await t4.getByText('Nora Vega').waitFor({ timeout: 40000 }); ok('al volver la señal, entra solo')
  // Como si se hubiera cortado después de aceptar y antes de anotar a qué taller entrar.
  const uid4 = (await leer('usuarios')).find((u) => u.nombre === 'Darío').id; await t4.goto(`${BASE}/terminos/`); await admin('DELETE', `usuarios/${uid4}`)
  await t4.goto(`${BASE}/app/`); await t4.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('taller-actual')) localStorage.removeItem(k) })
  await t4.goto(inv4); await t4.getByText('Nora Vega').waitFor(); ok('si se cortó justo al aceptar, el mismo link lo deja entrar')

  console.log('Sesión')
  const n = await telefono('nuevo'); await n.goto(`${BASE}/app/?nueva`); await n.getByLabel('Correo').fill('nuevo@taller.test'); await n.getByLabel('Contraseña').fill('prueba-1234'); await tocar(n, 'Crear cuenta', { exact: true })
  await n.getByText('Contanos de tu taller').waitFor(); await n.waitForTimeout(800); await n.reload(); await n.getByText('Contanos de tu taller').waitFor(); ok('si creó la cuenta y se fue, al volver sigue el alta')
  const uid = (await leer('usuarios')).find((u) => u.nombre === 'Roberto').id
  await d.goto(`${BASE}/app/`); await d.getByText('Todas 6').waitFor()
  await admin('DELETE', `usuarios/${uid}`); await d.waitForTimeout(1500); await d.getByText('Todas 6').waitFor(); ok('si falta el dato de qué taller abrir, la app sigue andando')
  await d.evaluate(() => localStorage.clear()); await d.reload()
  await d.getByText('Contanos de tu taller').waitFor(); await d.getByLabel('Nombre del taller').fill('X'); await d.getByLabel('Tu nombre').fill('Roberto'); await d.getByLabel('Teléfono del taller').fill('264 528-8667'); await tocar(d, 'Empezar a usarlo')
  await d.getByRole('heading', { name: 'Taller El Cruce' }).waitFor(); ok('si el alta se cortó a mitad, vuelve a su taller')
})
