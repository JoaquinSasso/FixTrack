// Control de ingreso opcional, conforme sin firma, versiones del presupuesto, services para ofrecer y el tablero en pantallas chicas.
import { BASE, admin, cargarOrden, correr, crearTaller, foto, hasta, igual, leer, ok, saltear, telefono, tocar } from './ayuda.mjs'

await correr('control', async () => {
  const p = await telefono('dueño'); await crearTaller(p, { correo: 'control@taller.test', nombre: 'Taller El Cruce', persona: 'Roberto' })
  const tid = (await leer('talleres'))[0].id; const orden = async (n) => (await leer(`talleres/${tid}/ordenes`)).find((o) => o.cliente.nombre === n)
  const publico = async (o) => (await leer('publico')).find((x) => x.oid === o.id)

  console.log('Saltear el control')
  await cargarOrden(p, { tel: '2644111111', nombre: 'Ana', patente: 'AA111AA' }); await foto(p, 'control-ingreso', true)
  await tocar(p, 'Saltear el control'); await p.getByText('no vas a tener cómo demostrar').waitFor(); await foto(p, 'control-advertencia'); await tocar(p, 'Seguir sin el control')
  await p.getByText('Se siguió sin hacer el control').waitFor(); await foto(p, 'control-sin', true)
  const [wa] = await Promise.all([p.contexto.waitForEvent('page'), tocar(p, 'Enviar comprobante')]); await wa.waitForTimeout(400); await wa.close(); igual(/fotos/.test(p.whatsapps.at(-1)), false, 'sin fotos, el mensaje no las promete')
  let ana = await orden('Ana'); const c = await telefono('cliente'); await c.goto(`${BASE}/s/${ana.token}`); await c.getByText('Lo recibimos').waitFor(); igual(await c.getByText('terminando de registrar').count(), 0, 'el cliente no queda esperando un control que no viene'); await foto(c, 'control-cliente', true)
  await tocar(p, 'Hacerlo ahora'); await p.getByLabel('Kilómetros').fill('50000'); igual(await p.getByRole('button', { name: 'Saltear el control' }).count(), 0, 'ya salteado, no lo vuelve a ofrecer')

  console.log('Cerrar y mostrarle el código')
  await tocar(p, 'Cerrar el ingreso'); await foto(p, 'control-cerrar'); await tocar(p, 'Cerrar y mostrarle el código'); await p.getByAltText('Código para escanear con la cámara').waitFor(); await foto(p, 'control-codigo')
  await c.reload(); await tocar(c, 'Está todo bien'); await p.getByRole('dialog').getByText('Ana dio el conforme').waitFor(); ok('el código pasa solo a «dio el conforme»'); await tocar(p, 'Seguir'); igual((await orden('Ana')).sinControl, false, 'ya no figura como salteado')

  console.log('Saltear con fotos y conforme en el mostrador')
  await p.goto(`${BASE}/app/`); await cargarOrden(p, { tel: '2644222222', nombre: 'Beto', patente: 'BB222BB', marca: 'Ford', modelo: 'Ka', fotos: 2 }); await p.waitForTimeout(500)
  await tocar(p, 'Saltear el control'); await p.getByText('Las 2 fotos que sacaste quedan fijas').waitFor(); await foto(p, 'control-advertencia-fotos'); await tocar(p, 'Seguir sin el control')
  await hasta(async () => (await orden('Beto')).ingreso.selladoEn, 'fijar las fotos'); igual((await publico(await orden('Beto'))).ingreso.fotos.length, 2, 'el cliente ve las dos fotos')
  await tocar(p, 'Está acá: mostrarle el código'); await tocar(p, /lo vio acá y está de acuerdo/); await p.getByText('estuvo de acuerdo. Lo anotó Roberto').waitFor(); await foto(p, 'control-mostrador', true); igual(!!(await publico(await orden('Beto'))).conforme, false, 'su link sigue esperando que lo confirme él')

  console.log('Versiones del presupuesto')
  const mandar = async (precio, extra) => {
    await p.getByRole('button', { name: /^Presupuesto(?!s)/ }).click(); await p.getByLabel('Precio').first().fill(precio)
    if (extra) { await tocar(p, 'Agregar un renglón'); await p.getByLabel('Detalle').nth(1).fill(extra); await p.getByLabel('Precio').nth(1).fill('30000') }
    await tocar(p, 'Guardar sin mandarlo'); await p.getByText('Historial').waitFor()
  }
  await mandar('40000'); await tocar(p, 'Empezar a trabajar').catch(() => {}); await p.waitForTimeout(300)
  await mandar('55000', 'Filtro de aire'); await p.getByRole('button', { name: /Ver las 2 versiones/ }).click()
  await p.getByText('Versión 2').waitFor(); await p.getByText('Versión 1').waitFor(); await p.getByText('$40.000').first().waitFor(); await p.getByText('(+$45.000)').waitFor(); await p.waitForTimeout(400); await foto(p, 'versiones'); ok('se ven las dos versiones y la diferencia'); await tocar(p, 'Cerrar', { exact: true })
  await p.getByRole('button', { name: /^Presupuesto(?!s)/ }).click(); await tocar(p, 'Ver las 2 versiones'); await p.getByText('Versión 1').waitFor(); ok('también desde el presupuesto'); await tocar(p, 'Cerrar', { exact: true }); await tocar(p, 'Volver')

  console.log('Services')
  await p.goto(`${BASE}/app/orden/${(await orden('Ana')).id}`); await tocar(p, 'Más opciones'); await tocar(p, 'Cerrar', { exact: true })
  await p.getByRole('button', { name: /Cambiar/ }).first().click(); await p.getByRole('dialog').getByRole('button', { name: /Entregado/ }).click(); await tocar(p, 'En 10.000 km'); await p.getByRole('dialog').getByRole('button', { name: 'Entregar', exact: true }).click()
  await p.getByText('a los 60.000 km').waitFor(); ok('la orden entregada muestra el próximo service'); await foto(p, 'service-orden', true)
  ana = await orden('Ana')
  await p.goto(`${BASE}/app/clientes/${ana.cliente.id}`); await p.getByText(/Próximo service \d/).waitFor(); await foto(p, 'service-cliente', true); ok('y la lista de vehículos del cliente')
  await p.goto(`${BASE}/app/services`); await p.getByText('Por ahora no hay').waitFor(); await foto(p, 'services-vacio')
  await p.goto(`${BASE}/app/equipo/${ana.equipo.id}`); await tocar(p, 'Cambiar'); await p.getByLabel('Fecha aproximada').fill('2026-01-10'); await tocar(p, 'Guardar', { exact: true }); await p.getByText('Ya le toca el service').waitFor(); await foto(p, 'service-vehiculo', true)
  await p.goto(`${BASE}/app/clientes`); await p.locator('.cuenta').getByText('1').waitFor(); await foto(p, 'services-aviso'); await tocar(p, /Services para ofrecer/); await p.getByText('Ya les toca').waitFor(); await foto(p, 'services')
  await p.getByRole('button', { name: /Fiat Cronos/ }).click(); await foto(p, 'service-ofrecer')
  const [w] = await Promise.all([p.contexto.waitForEvent('page'), tocar(p, 'Ofrecérselo por WhatsApp')]); await w.waitForTimeout(400); await w.close(); console.log('  ', p.whatsapps.at(-1)); await p.getByText('Ya se lo ofreciste').waitFor(); ok('pasa a «Ya se lo ofreciste»')
  await p.getByRole('button', { name: /Fiat Cronos/ }).click(); await tocar(p, 'Recordarme en un mes'); await p.getByText('En los próximos 30 días').waitFor(); ok('se puede dejar para más adelante')
  await p.getByRole('button', { name: /Fiat Cronos/ }).click(); await tocar(p, 'Sacar de la lista'); await p.getByText('Por ahora no hay').waitFor(); ok('y sacarlo')
  const beto = await orden('Beto'); await admin('PATCH', `talleres/${tid}/equipos/${beto.equipo.id}?updateMask.fieldPaths=proximoService`, { proximoService: { mapValue: { fields: { fecha: { stringValue: '2026-01-10' } } } } }); await p.waitForTimeout(800); igual(await p.getByText('Ford Ka').count(), 0, 'uno que está en el taller no aparece')

  console.log('Sin controles desde la configuración')
  await p.goto(`${BASE}/app/mas/taller`); await p.getByLabel('Hacer el control de ingreso').uncheck(); await foto(p, 'ajuste-control', true); await tocar(p, 'Guardar', { exact: true }); await hasta(async () => (await leer('talleres'))[0].ajustes.sinControl, 'guardar el ajuste')
  const nueva = async (nombre, fotos) => {
    await p.goto(`${BASE}/app/`); await tocar(p, 'Nueva orden'); await p.getByLabel('Nombre').fill(nombre); await p.getByLabel('Marca').fill('Fiat')
    if (fotos) { await tocar(p, 'Sacar fotos'); await p.waitForTimeout(700); await p.getByRole('button', { name: /^Sacar foto:/ }).click(); await p.waitForTimeout(300); await tocar(p, /^Listo/); await p.locator('.grilla-fotos img').first().waitFor() }
    await tocar(p, 'Guardar orden'); await p.getByText('Historial').waitFor()
  }
  await nueva('Caro'); igual(await p.getByText('Cómo entró').count(), 0, 'va derecho a la orden, sin nada del control')
  await nueva('Dina', true); await hasta(async () => (await orden('Dina'))?.ingreso.selladoEn, 'fijar la foto'); await hasta(async () => (await publico(await orden('Dina'))).ingreso.fotos.length === 1, 'foto en el link'); ok('con fotos: quedan fijas y en el link'); await foto(p, 'sin-controles', true)

  console.log('Tablero en pantallas chicas')
  const pc = await telefono('pc', { pc: true }); await pc.goto(`${BASE}/app/`); await pc.getByLabel('Correo').fill('control@taller.test'); await pc.getByLabel('Contraseña').fill('prueba-1234'); await tocar(pc, 'Entrar', { exact: true }); await pc.locator('.columna').first().waitFor()
  const dina = await orden('Dina')
  for (const [i, n] of ['Elsa', 'Fede', 'Gabi', 'Hugo'].entries()) {
    await p.goto(`${BASE}/app/`); await tocar(p, 'Nueva orden'); await p.getByLabel('Nombre').fill(n); await p.getByLabel('Patente').fill(`KKF28${i}`); await p.getByLabel('Marca').fill('Ford'); await p.getByLabel('Modelo').fill('Territory Platinum 1.8'); await p.getByRole('button', { name: 'Frenos' }).click()
    await tocar(p, 'Guardar orden'); await p.getByText('Historial').waitFor()
  }
  await pc.locator('.columna .orden').nth(6).waitFor()
  for (const [w2, h] of [[1920, 950], [1536, 730], [1366, 650], [1093, 520]]) {
    await pc.setViewportSize({ width: w2, height: h })
    for (const abierta of [false, true]) {
      await pc.goto(`${BASE}/app/${abierta ? `orden/${dina.id}` : ''}`); await pc.locator('.columna').nth(5).waitFor(); if (abierta) await pc.locator('.panel h1').waitFor(); await pc.waitForTimeout(300)
      const limite = abierta ? (await pc.locator('.panel').boundingBox()).x : w2
      const cajas = await pc.locator('.columna h2').evaluateAll((l) => l.map((x) => { const r = x.getBoundingClientRect(); return [r.right, r.bottom] }))
      igual(cajas.filter(([d, b]) => d <= limite && b <= h).length, 6, `${w2}×${h}${abierta ? ' con una orden abierta' : ''}: se ven los seis estados`)
      const rotas = await pc.locator('.columna .orden').evaluateAll((l) => l.filter((x) => x.scrollHeight > x.clientHeight + 1 || x.querySelector('.orden-cuerpo').getBoundingClientRect().bottom > x.getBoundingClientRect().bottom).length)
      igual(rotas, 0, '   ninguna tarjeta aplastada')
      await foto(pc, `tablero-${w2}${abierta ? '-abierta' : ''}`)
    }
  }
})
