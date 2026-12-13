import type { Aviso, Orden, Taller } from './tipos'
import { tituloEquipo } from './texto'
import { RUBROS } from './rubros'

export const AVISOS: Record<Aviso, { nombre: string; boton: string; texto: string }> = {
  recibido: {
    nombre: 'Ingreso', boton: 'Enviar comprobante',
    texto: 'Hola {cliente}, te escribimos de {taller}. Ya recibimos {equipo}. Acá podés ver las fotos del ingreso y seguir el trabajo: {link}',
  },
  presupuesto: {
    nombre: 'Presupuesto', boton: 'Enviar presupuesto',
    texto: 'Hola {cliente}, ya tenemos el presupuesto de {equipo}. Podés verlo y aprobarlo desde acá: {link}',
  },
  demora: {
    nombre: 'Demora', boton: 'Avisar la demora',
    texto: 'Hola {cliente}, estamos esperando un repuesto para {equipo}. Te avisamos apenas llegue. Podés seguirlo acá: {link}',
  },
  listo: {
    nombre: 'Listo para retirar', boton: 'Avisar que está listo',
    texto: 'Hola {cliente}, {equipo} ya está listo para retirar. Te esperamos en {taller}. Más detalles: {link}',
  },
  entregado: {
    nombre: 'Entrega', boton: 'Enviar constancia',
    texto: 'Hola {cliente}, gracias por confiar en {taller}. Acá te queda la constancia con las fotos y la garantía: {link}',
  },
}

export const linkCliente = (token: string, origen = location.origin) => `${origen}/s/${token}`

export function mensaje(aviso: Aviso, o: Orden, t: Taller, link = linkCliente(o.token)): string {
  const plantilla = t.mensajes?.[aviso]?.trim() || AVISOS[aviso].texto
  const generico = RUBROS[t.rubro].equipo.toLowerCase()
  const nombre = tituloEquipo(o.equipo)
  const valores: Record<string, string> = {
    cliente: o.cliente.nombre.split(' ')[0] || '',
    taller: t.nombre,
    equipo: nombre === 'Sin datos' ? `tu ${generico}` : `tu ${nombre}`,
    link,
    numero: String(o.numero ?? o.codigo),
  }
  return plantilla.replace(/\{(\w+)\}/g, (m, k: string) => valores[k] ?? m)
}

export const linkWhatsapp = (tel: string, texto: string) => `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`
