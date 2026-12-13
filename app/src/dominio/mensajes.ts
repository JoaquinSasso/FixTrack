import type { Aviso, Equipo, Orden, Taller } from './tipos'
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

/** El comprobante cuando no se sacaron fotos: no hay que prometerle lo que no va a encontrar. */
const RECIBIDO_SIN_FOTOS = 'Hola {cliente}, te escribimos de {taller}. Ya recibimos {equipo}. Podés seguir el trabajo desde acá: {link}'

export const linkCliente = (token: string, origen = location.origin) => `${origen}/s/${token}`

export function mensaje(aviso: Aviso, o: Orden, t: Taller, link = linkCliente(o.token)): string {
  const plantilla = t.mensajes?.[aviso]?.trim() || (aviso === 'recibido' && o.fotos === 0 ? RECIBIDO_SIN_FOTOS : AVISOS[aviso].texto)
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

export const mensajeService = (e: Equipo, t: Taller) => {
  const nombre = tituloEquipo(e)
  return `Hola ${e.clienteNombre.split(' ')[0]}, te escribimos de ${t.nombre}. Según lo que anotamos la última vez, a tu ${nombre === 'Sin datos' ? 'vehículo' : nombre} ya le toca el service. ¿Querés que te reservemos un turno?`
}

export const linkWhatsapp = (tel: string, texto: string) => `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`
