import { readFileSync } from 'node:fs'
import type { TokenOptions } from '@firebase/rules-unit-testing'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  assertFails as no, assertSucceeds as si, initializeTestEnvironment, type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  Bytes, Timestamp, collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, query, runTransaction,
  serverTimestamp, setDoc, updateDoc, where, writeBatch, type Firestore,
} from 'firebase/firestore'

let env: RulesTestEnvironment
const dias = (n: number) => Timestamp.fromMillis(Date.now() + n * 864e5)
const T = 'duenioA'
const TOKEN = 'tokenpublicolargo1234567890'
const FOTO = 'fotosecreta1234567890'

const db = (uid: string, proveedor = 'password') =>
  env.authenticatedContext(uid, { firebase: { sign_in_provider: proveedor, identities: {} } } as TokenOptions).firestore() as unknown as Firestore
const anonimo = () => env.unauthenticatedContext().firestore() as unknown as Firestore

const taller = (uid: string, plan: object = {}) => ({
  nombre: 'Taller', rubro: 'mecanica', telefono: '', duenioUid: uid, creado: serverTimestamp(),
  ajustes: { tecnicoVePrecios: false }, plan: { tipo: 'prueba', hasta: dias(14), personas: 3, ...plan },
})
const miembro = (rol: string, extra: object = {}) => ({ nombre: rol, rol, activo: true, ...extra })
const orden = (uid: string, extra: object = {}) => ({
  numero: null, estado: 'recibido', abierta: true, creadaPor: uid, creadaEn: serverTimestamp(), token: TOKEN,
  ingreso: { selladoEn: null, notas: '' }, cliente: { id: 'c1' }, equipo: { id: 'e1' }, ...extra,
})
const evento = (uid: string, extra: object = {}) => ({ tipo: 'nota', texto: 'hola', por: uid, en: serverTimestamp(), ...extra })
const foto = (uid: string, extra: object = {}) => ({ etapa: 'ingreso', por: uid, en: serverTimestamp(), compartida: true, nota: '', marcas: [], ...extra })
const ruta = (f: Firestore, ...p: string[]) => doc(f, 'talleres', T, ...p)

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-taller',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8180 },
  })
})
afterAll(() => env.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (c) => {
    const f = c.firestore() as unknown as Firestore
    await setDoc(doc(f, 'administradores/admin'), { x: 1 })
    await setDoc(doc(f, 'talleres', T), taller(T))
    await setDoc(ruta(f, 'miembros', T), miembro('duenio'))
    await setDoc(ruta(f, 'miembros', 'encargado'), miembro('encargado'))
    await setDoc(ruta(f, 'miembros', 'tecnico'), miembro('tecnico'))
    await setDoc(ruta(f, 'miembros', 'tecnico2'), miembro('tecnico'))
    await setDoc(ruta(f, 'miembros', 'exempleado'), miembro('encargado', { activo: false }))
    await setDoc(ruta(f, 'ordenes', 'o1'), orden(T))
    await setDoc(ruta(f, 'ordenes', 'o1', 'dinero', 'actual'), { total: 100 })
    await setDoc(ruta(f, 'ordenes', 'o1', 'dinero', 'v1'), { total: 100 })
    await setDoc(ruta(f, 'ordenes', 'o1', 'eventos', 'ev1'), evento(T))
    await setDoc(ruta(f, 'ordenes', 'o1', 'fotos', FOTO), foto('tecnico'))
    await setDoc(ruta(f, 'ordenes', 'o1', 'fotos', FOTO, 'archivo', 'original'), { datos: Bytes.fromUint8Array(new Uint8Array(10)), compartida: true })
    await setDoc(ruta(f, 'clientes', 'c1'), { nombre: 'Ana' })
    await setDoc(doc(f, 'publico', TOKEN), {
      tid: T, oid: 'o1', vence: null, ingreso: { selladoEn: Timestamp.now() }, presupuesto: { version: 1, total: 100, estado: 'enviado' },
    })
    await setDoc(doc(f, 'talleres/otro'), taller('otro'))
    await setDoc(doc(f, 'talleres/otro/miembros/otro'), miembro('duenio'))
    await setDoc(doc(f, 'talleres/vencido'), taller('vencido', { hasta: dias(-1) }))
    await setDoc(doc(f, 'talleres/vencido/miembros/vencido'), miembro('duenio'))
    await setDoc(doc(f, 'talleres/vencido/ordenes/o1'), orden('vencido'))
    await setDoc(doc(f, 'talleres/demo'), taller('admin', { tipo: 'demo', hasta: dias(7) }))
    await setDoc(doc(f, 'talleres/demo/miembros/cliente'), miembro('duenio'))
    await setDoc(doc(f, 'talleres/demo/ordenes/ej'), orden('admin', { ejemplo: true }))
    await setDoc(doc(f, 'talleres/demo/ordenes/real'), orden('cliente'))
    await setDoc(doc(f, 'talleres/demovieja'), taller('admin', { tipo: 'demo', hasta: dias(-1) }))
    await setDoc(doc(f, 'talleres/demovieja/miembros/cliente'), miembro('duenio'))
    await setDoc(doc(f, 'talleres/demovieja/ordenes/o1'), orden('cliente'))
  })
})

describe('las seis fallas de la versión anterior', () => {
  it('un extraño no puede declararse dueño ni miembro de un taller ajeno', async () => {
    const f = db('extranio')
    await no(setDoc(ruta(f, 'miembros', 'extranio'), miembro('duenio')))
    await no(setDoc(ruta(f, 'miembros', 'extranio'), miembro('tecnico')))
    await no(setDoc(doc(f, 'talleres', T), taller('extranio')))
    await no(updateDoc(doc(f, 'talleres', T), { duenioUid: 'extranio' }))
  })
  it('ni leer, ni cambiar, ni borrar nada de un taller ajeno', async () => {
    for (const f of [db('extranio'), db('otro'), db('exempleado'), db('anon', 'anonymous'), anonimo()]) {
      await no(getDoc(doc(f, 'talleres', T)))
      await no(getDoc(ruta(f, 'ordenes', 'o1')))
      await no(getDocs(collection(f, 'talleres', T, 'ordenes')))
      await no(getDocs(collectionGroup(f, 'ordenes')))
      await no(getDoc(ruta(f, 'clientes', 'c1')))
      await no(getDoc(ruta(f, 'ordenes', 'o1', 'dinero', 'actual')))
      await no(updateDoc(ruta(f, 'ordenes', 'o1'), { estado: 'listo' }))
      await no(deleteDoc(ruta(f, 'ordenes', 'o1')))
      await no(setDoc(ruta(f, 'ordenes', 'x'), orden('extranio')))
    }
  })
  it('un empleado dado de baja no puede volver ni bajar al dueño', async () => {
    const f = db('exempleado')
    await no(updateDoc(ruta(f, 'miembros', 'exempleado'), { activo: true }))
    await no(updateDoc(ruta(f, 'miembros', T), { activo: false }))
  })
  it('nadie borra órdenes reales, ni el dueño', async () => {
    for (const u of [T, 'encargado', 'tecnico', 'admin']) await no(deleteDoc(ruta(db(u), 'ordenes', 'o1')))
    await no(deleteDoc(doc(db('cliente'), 'talleres/demo/ordenes/real')))
  })
  it('la numeración solo avanza de a uno y no se puede reiniciar', async () => {
    const f = db('tecnico')
    const numerar = (oid: string) => runTransaction(f, async (t) => {
      const c = ruta(f, 'contadores', 'ordenes'); const n = ((await t.get(c)).data()?.ultimo ?? 0) + 1
      t.set(c, { ultimo: n }); t.update(ruta(f, 'ordenes', oid), { numero: n }); return n
    })
    expect(await numerar('o1')).toBe(1)
    await si(setDoc(ruta(f, 'ordenes', 'o2'), orden('tecnico')))
    expect(await numerar('o2')).toBe(2)
    await no(setDoc(ruta(f, 'contadores', 'ordenes'), { ultimo: 0 }))
    await no(setDoc(ruta(f, 'contadores', 'ordenes'), { ultimo: 9 }))
    await no(deleteDoc(ruta(f, 'contadores', 'ordenes')))
    await no(updateDoc(ruta(f, 'ordenes', 'o2'), { numero: 1 }))
    await si(setDoc(ruta(f, 'ordenes', 'o3'), orden('tecnico')))
    await no(updateDoc(ruta(f, 'ordenes', 'o3'), { numero: 2 }))
  })
})

describe('alta de taller y equipo', () => {
  const alta = (f: Firestore, uid: string, tid = uid, plan: object = {}) => {
    const b = writeBatch(f)
    b.set(doc(f, 'talleres', tid), taller(uid, plan))
    b.set(doc(f, 'talleres', tid, 'miembros', uid), miembro('duenio'))
    return b.commit()
  }
  it('cada cuenta crea su taller, con 14 días de prueba y una sola vez', async () => {
    await si(alta(db('nuevo'), 'nuevo'))
    await no(alta(db('nuevo'), 'nuevo'))
    await no(alta(db('vivo'), 'vivo', 'vivo', { hasta: dias(90) }))
    await no(alta(db('vivo'), 'vivo', 'vivo', { tipo: 'pago' }))
    await no(alta(db('vivo'), 'vivo', 'otroid'))
    await no(alta(db('anon', 'anonymous'), 'anon'))
  })
  it('el dueño no puede extenderse el plan', async () => {
    const f = db(T)
    await no(updateDoc(doc(f, 'talleres', T), { 'plan.hasta': dias(300) }))
    await no(updateDoc(doc(f, 'talleres', T), { 'plan.personas': 99 }))
    await si(updateDoc(doc(f, 'talleres', T), { nombre: 'Otro nombre' }))
    await no(updateDoc(doc(db('encargado'), 'talleres', T), { nombre: 'x' }))
    await si(updateDoc(doc(db('admin'), 'talleres', T), { 'plan.hasta': dias(30) }))
  })
  const INV = 'invitacion1234567890abc'
  const invitar = (f: Firestore, rol: string, vence = dias(1), id = INV) =>
    setDoc(ruta(f, 'invitaciones', id), { rol, vence, usadaPor: null, taller: 'Taller' })
  const entrar = (f: Firestore, uid: string, rol: string, marcar = true) => {
    const b = writeBatch(f)
    b.set(ruta(f, 'miembros', uid), miembro(rol, { invitacion: INV }))
    if (marcar) b.update(ruta(f, 'invitaciones', INV), { usadaPor: uid, usadaEn: serverTimestamp() })
    return b.commit()
  }
  it('se entra con invitación, una sola vez y con el rol que dice', async () => {
    await si(invitar(db(T), 'tecnico'))
    await no(entrar(db('n1'), 'n1', 'encargado'))
    await no(entrar(db('n1'), 'n1', 'tecnico', false))
    await si(entrar(db('n1'), 'n1', 'tecnico'))
    await no(entrar(db('n2'), 'n2', 'tecnico'))
    await si(getDoc(ruta(db('n1'), 'ordenes', 'o1')))
  })
  it('una invitación vencida no sirve', async () => {
    await env.withSecurityRulesDisabled((c) => invitar(c.firestore() as unknown as Firestore, 'tecnico', dias(-1)))
    await no(entrar(db('n1'), 'n1', 'tecnico'))
  })
  it('quien fue dado de baja puede volver con una invitación nueva', async () => {
    await si(invitar(db(T), 'tecnico'))
    const f = db('exempleado'); const b = writeBatch(f)
    b.update(ruta(f, 'miembros', 'exempleado'), { activo: true, rol: 'tecnico', invitacion: INV })
    b.update(ruta(f, 'invitaciones', INV), { usadaPor: 'exempleado', usadaEn: serverTimestamp() })
    await si(b.commit())
  })
  it('quién puede invitar a quién', async () => {
    await no(invitar(db('tecnico'), 'tecnico'))
    await no(invitar(db('encargado'), 'encargado'))
    await no(invitar(db(T), 'duenio'))
    await no(invitar(db(T), 'tecnico', dias(30)))
    await si(invitar(db('encargado'), 'tecnico'))
    await no(getDocs(collection(db('tecnico'), 'talleres', T, 'invitaciones')))
  })
  it('nadie se sube el rol ni toca al dueño', async () => {
    await no(updateDoc(ruta(db('tecnico'), 'miembros', 'tecnico'), { rol: 'duenio' }))
    await no(updateDoc(ruta(db('encargado'), 'miembros', T), { activo: false }))
    await no(updateDoc(ruta(db('encargado'), 'miembros', 'tecnico'), { rol: 'encargado' }))
    await no(updateDoc(ruta(db('tecnico'), 'miembros', 'tecnico2'), { activo: false }))
    await si(updateDoc(ruta(db('encargado'), 'miembros', 'tecnico'), { activo: false }))
    await si(updateDoc(ruta(db(T), 'miembros', 'tecnico2'), { rol: 'encargado' }))
    await no(updateDoc(ruta(db(T), 'miembros', 'tecnico2'), { rol: 'duenio' }))
  })
})

describe('órdenes, historial y plata', () => {
  it('un técnico crea y avanza órdenes, pero no anula', async () => {
    const f = db('tecnico')
    await si(setDoc(ruta(f, 'ordenes', 'n'), orden('tecnico')))
    await no(setDoc(ruta(f, 'ordenes', 'n2'), orden(T)))
    await no(setDoc(ruta(f, 'ordenes', 'n3'), orden('tecnico', { numero: 5 })))
    await si(updateDoc(ruta(f, 'ordenes', 'n'), { estado: 'en_trabajo' }))
    await no(updateDoc(ruta(f, 'ordenes', 'n'), { estado: 'anulado' }))
    await si(updateDoc(ruta(db('encargado'), 'ordenes', 'n'), { estado: 'anulado' }))
    await no(updateDoc(ruta(f, 'ordenes', 'n'), { estado: 'recibido' }))
    await no(updateDoc(ruta(f, 'ordenes', 'o1'), { creadaPor: 'tecnico' }))
    await no(updateDoc(ruta(f, 'ordenes', 'o1'), { token: 'otro' }))
  })
  it('el historial no se edita, no se borra y no se firma por otro', async () => {
    const f = db(T)
    await si(setDoc(ruta(f, 'ordenes', 'o1', 'eventos', 'a'), evento(T)))
    await no(setDoc(ruta(f, 'ordenes', 'o1', 'eventos', 'b'), evento('tecnico')))
    await no(setDoc(ruta(f, 'ordenes', 'o1', 'eventos', 'c'), evento(T, { en: dias(-3) })))
    await no(updateDoc(ruta(f, 'ordenes', 'o1', 'eventos', 'ev1'), { texto: 'otra cosa' }))
    await no(deleteDoc(ruta(f, 'ordenes', 'o1', 'eventos', 'ev1')))
  })
  it('la plata se oculta a los técnicos salvo que el dueño lo habilite', async () => {
    const f = db('tecnico'); const d = ruta(f, 'ordenes', 'o1', 'dinero', 'actual')
    await no(getDoc(d)); await no(setDoc(d, { total: 1 }))
    await si(getDoc(ruta(db('encargado'), 'ordenes', 'o1', 'dinero', 'actual')))
    await si(updateDoc(doc(db(T), 'talleres', T), { 'ajustes.tecnicoVePrecios': true }))
    await si(getDoc(d)); await si(setDoc(d, { total: 1 }))
  })
  it('un presupuesto ya enviado no se puede cambiar', async () => {
    await si(setDoc(ruta(db(T), 'ordenes', 'o1', 'dinero', 'v2'), { total: 5 }))
    await no(setDoc(ruta(db(T), 'ordenes', 'o1', 'dinero', 'v1'), { total: 5 }))
  })
  it('vencido el plan se lee pero no se escribe', async () => {
    const f = db('vencido')
    await si(getDoc(doc(f, 'talleres/vencido/ordenes/o1')))
    await no(updateDoc(doc(f, 'talleres/vencido/ordenes/o1'), { estado: 'listo' }))
    await no(setDoc(doc(f, 'talleres/vencido/ordenes/n'), orden('vencido')))
  })
  it('el administrador de la plataforma no ve las órdenes ni los clientes', async () => {
    const f = db('admin')
    await si(getDocs(collection(f, 'talleres')))
    await no(getDoc(ruta(f, 'ordenes', 'o1')))
    await no(getDoc(ruta(f, 'clientes', 'c1')))
    await no(setDoc(ruta(f, 'miembros', 'admin'), miembro('encargado')))
  })
})

describe('fotos', () => {
  const subir = (f: Firestore, uid: string, id: string, extra: object = {}, bytes = 1000) => {
    const b = writeBatch(f)
    b.set(ruta(f, 'ordenes', 'o1', 'fotos', id), foto(uid, extra))
    b.set(ruta(f, 'ordenes', 'o1', 'fotos', id, 'archivo', 'original'), { datos: Bytes.fromUint8Array(new Uint8Array(bytes)), compartida: true })
    return b.commit()
  }
  it('se suben hasta sellar el ingreso; después quedan fijas', async () => {
    const f = db('tecnico')
    await si(subir(f, 'tecnico', 'f1'))
    await no(subir(f, T, 'f2'))
    await no(subir(f, 'tecnico', 'f3', {}, 900000))
    await si(updateDoc(ruta(f, 'ordenes', 'o1', 'fotos', 'f1'), { marcas: [{ x: 0.5, y: 0.5 }], nota: 'rayón' }))
    await no(updateDoc(ruta(f, 'ordenes', 'o1', 'fotos', 'f1'), { por: 'otro' }))
    await si(updateDoc(ruta(f, 'ordenes', 'o1'), { ingreso: { selladoEn: serverTimestamp(), notas: 'ok' } }))
    await no(subir(f, 'tecnico', 'f4'))
    for (const u of [T, 'tecnico']) {
      await no(updateDoc(ruta(db(u), 'ordenes', 'o1', 'fotos', 'f1'), { nota: 'otra' }))
      await no(deleteDoc(ruta(db(u), 'ordenes', 'o1', 'fotos', 'f1')))
      await no(deleteDoc(ruta(db(u), 'ordenes', 'o1', 'fotos', 'f1', 'archivo', 'original')))
      await no(updateDoc(ruta(db(u), 'ordenes', 'o1'), { 'ingreso.notas': 'cambiado' }))
      await no(updateDoc(ruta(db(u), 'ordenes', 'o1'), { 'ingreso.selladoEn': null }))
    }
    await si(subir(f, 'tecnico', 'f5', { etapa: 'trabajo' }))
  })
  it('el cliente abre una foto con su id, pero nadie de afuera las lista', async () => {
    const f = anonimo()
    await si(getDoc(ruta(f, 'ordenes', 'o1', 'fotos', FOTO)))
    await si(getDoc(ruta(f, 'ordenes', 'o1', 'fotos', FOTO, 'archivo', 'original')))
    await no(getDocs(collection(f, 'talleres', T, 'ordenes', 'o1', 'fotos')))
    await no(getDocs(collectionGroup(f, 'fotos')))
    await no(getDocs(collectionGroup(f, 'archivo')))
  })
})

describe('link del cliente', () => {
  const resp = (extra: object = {}) => ({ token: TOKEN, oid: 'o1', tipo: 'presupuesto', valor: 'aprobado', version: 1, total: 100, nombre: 'Ana', texto: '', en: serverTimestamp(), aplicadaEn: null, ...extra })
  const r = (f: Firestore, id: string) => ruta(f, 'respuestas', id)
  it('se abre con el token y no se puede listar ni modificar', async () => {
    const f = anonimo()
    await si(getDoc(doc(f, 'publico', TOKEN)))
    await no(getDocs(collection(f, 'publico')))
    await no(updateDoc(doc(f, 'publico', TOKEN), { tid: 'otro' }))
    await no(updateDoc(doc(db('otro'), 'publico', TOKEN), { tid: 'otro' }))
    await no(setDoc(doc(db('otro'), 'publico', 'x'.repeat(24)), { tid: T, oid: 'o1', vence: null }))
    await si(updateDoc(doc(db('tecnico'), 'publico', TOKEN), { estado: 'listo' }))
  })
  it('el cliente responde una vez y sobre el monto que vio', async () => {
    const f = anonimo(); const id = `${TOKEN}_presupuesto_1`
    await no(setDoc(r(f, id), resp({ total: 1 })))
    await no(setDoc(r(f, id), resp({ valor: 'gratis' })))
    await no(setDoc(r(f, `${TOKEN}_presupuesto_2`), resp({ version: 2 })))
    await no(setDoc(r(f, 'cualquiera'), resp()))
    await si(setDoc(r(f, id), resp()))
    await no(setDoc(r(f, id), resp({ valor: 'rechazado' })))
    await no(updateDoc(r(db(T), id), { valor: 'rechazado' }))
    await si(updateDoc(r(db('tecnico'), id), { aplicadaEn: serverTimestamp(), aplicadaPor: 'tecnico' }))
    await si(getDocs(query(collection(db(T), 'talleres', T, 'respuestas'), where('aplicadaEn', '==', null))))
    await no(getDocs(collection(f, 'talleres', T, 'respuestas')))
  })
  it('puede dar conforme al ingreso', async () => {
    await si(setDoc(r(anonimo(), `${TOKEN}_ingreso`), { token: TOKEN, oid: 'o1', tipo: 'ingreso', valor: 'conforme', nombre: 'Ana', texto: '', en: serverTimestamp(), aplicadaEn: null }))
  })
})

describe('demos', () => {
  it('solo el administrador las crea', async () => {
    const armar = (f: Firestore, uid: string) => {
      const b = writeBatch(f)
      b.set(doc(f, 'talleres/demonueva'), taller(uid, { tipo: 'demo', hasta: dias(7) }))
      b.set(doc(f, 'talleres/demonueva/miembros', uid), miembro('encargado'))
      b.set(doc(f, 'talleres/demonueva/invitaciones/' + 'i'.repeat(24)), { rol: 'duenio', vence: dias(7), usadaPor: null })
      b.set(doc(f, 'talleres/demonueva/contadores/ordenes'), { ultimo: 8 })
      b.set(doc(f, 'talleres/demonueva/ordenes/e1'), orden(uid, { numero: 8, estado: 'listo', ejemplo: true, creadaEn: dias(-2) }))
      b.set(doc(f, 'talleres/demonueva/ordenes/e1/eventos/x'), { texto: 'a', por: 'inventado', en: dias(-2), ejemplo: true })
      return b.commit()
    }
    await no(armar(db('extranio'), 'extranio'))
    await si(armar(db('admin'), 'admin'))
    // El dueño escanea el QR sin crear cuenta.
    const f = db('visita', 'anonymous'); const b = writeBatch(f)
    b.set(doc(f, 'talleres/demonueva/miembros/visita'), miembro('duenio', { invitacion: 'i'.repeat(24) }))
    b.update(doc(f, 'talleres/demonueva/invitaciones/' + 'i'.repeat(24)), { usadaPor: 'visita', usadaEn: serverTimestamp() })
    await si(b.commit())
    await si(getDocs(collection(f, 'talleres/demonueva/ordenes')))
    await no(getDoc(ruta(f, 'ordenes', 'o1')))
  })
  it('vencida no abre más, y la de ejemplo se puede limpiar', async () => {
    await no(getDoc(doc(db('cliente'), 'talleres/demovieja/ordenes/o1')))
    await si(deleteDoc(doc(db('cliente'), 'talleres/demo/ordenes/ej')))
  })
  it('se convierte en cuenta propia solo con una cuenta real y por 14 días', async () => {
    const pasar = (f: Firestore, n: number) => updateDoc(doc(f, 'talleres/demo'), { plan: { tipo: 'prueba', hasta: dias(n), personas: 3 }, duenioUid: 'cliente' })
    await no(pasar(db('cliente', 'anonymous'), 14))
    await no(pasar(db('cliente'), 60))
    await si(pasar(db('cliente'), 14))
    await no(pasar(db('cliente'), 14))
  })
})
