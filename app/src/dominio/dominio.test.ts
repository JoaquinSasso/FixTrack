import { describe, expect, it } from 'vitest'
import { caracteristica, codigoCorto, dia, diaClave, leerPlata, plata, telefono, verSerie, verTelefono } from './texto'
import { mensaje } from './mensajes'
import { siguiente } from './estados'
import type { Orden, Taller } from './tipos'

describe('teléfonos', () => {
  it.each([
    ['264 528-8667', ''], ['0264 15 528 8667', ''], ['+54 9 264 528 8667', ''], ['5492645288667', ''],
    ['542645288667', ''], ['02645288667', ''], ['5288667', '264'], ['15 528 8667', '264'], ['264155288667', ''],
  ])('%s', (crudo, area) => expect(telefono(crudo, area)).toBe('5492645288667'))
  it('Buenos Aires y pueblos con característica de 4', () => {
    expect(telefono('011 15 2345 6789')).toBe('5491123456789')
    expect(telefono('02920 15 451234')).toBe('5492920451234')
    expect(caracteristica('5492920451234')).toBe('2920')
    expect(caracteristica('5491123456789')).toBe('11')
  })
  it('incompletos y extranjeros', () => {
    expect(telefono('528')).toBeNull()
    expect(telefono('5288667')).toBeNull()
    expect(telefono('')).toBeNull()
    expect(telefono('+56 9 8765 4321')).toBe('56987654321')
  })
  it('se muestran legibles', () => {
    expect(verTelefono('5492645288667')).toBe('264 528-8667')
    expect(verTelefono('5491123456789')).toBe('11 2345-6789')
  })
})
describe('patentes', () => {
  it.each([['ab123cd', 'AB 123 CD'], ['abc-123', 'ABC 123'], ['a123bcd', 'A 123 BCD'], ['123abc', '123 ABC'], ['raro99', 'RARO99']])(
    '%s', (a, b) => expect(verSerie(a, 'mecanica')).toBe(b))
})
it('plata', () => {
  expect(plata(45000)).toBe('$45.000')
  expect(leerPlata('$ 45.000')).toBe(45000)
  expect(leerPlata('45.000,50')).toBe(45000)
  expect(leerPlata('')).toBe(0)
})
it('el día se cuenta en hora argentina', () => expect(diaClave(Date.UTC(2026, 11, 14, 1, 0))).toBe('20261213'))
it('códigos sin letras confusas', () => { for (let i = 0; i < 200; i++) expect(codigoCorto()).toMatch(/^[A-HJKMNP-Z2-9]{4}$/) })
it('siempre hay un paso siguiente hasta entregar', () => {
  let e = siguiente('recibido'); const vistos = []
  while (e) { vistos.push(e.estado); e = siguiente(e.estado) }
  expect(vistos).toEqual(['en_trabajo', 'listo', 'entregado'])
})
it('mensajes', () => {
  const o = { cliente: { nombre: 'Ana Ruiz' }, equipo: { marca: 'Fiat', modelo: 'Cronos', tipo: 'Auto' }, numero: 7, token: 't' } as Orden
  const t = { nombre: 'El Cruce', rubro: 'mecanica' } as Taller
  expect(mensaje('listo', o, t, 'L')).toBe('Hola Ana, tu Fiat Cronos ya está listo para retirar. Te esperamos en El Cruce. Más detalles: L')
  expect(mensaje('listo', o, { ...t, mensajes: { listo: 'Orden {numero} {inventado}' } }, 'L')).toBe('Orden 7 {inventado}')
})

it('a la noche sigue siendo hoy, aunque en UTC ya sea mañana', () => {
  const alas22 = Date.parse('2026-12-14T01:00:00Z')
  expect(dia(alas22)).toBe('2026-12-13')
  expect(diaClave(alas22)).toBe('20261213')
})
