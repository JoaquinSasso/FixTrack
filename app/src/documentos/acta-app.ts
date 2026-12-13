import { armarActa } from './acta'
import { bytesFoto } from '../datos/fotos'
import { milis } from '../datos/ordenes'
import { RUBROS } from '../dominio/rubros'
import { fechaLarga, tituloEquipo, verSerie } from '../dominio/texto'
import type { Foto, Orden, Taller } from '../dominio/tipos'

export async function actaDesdeApp(o: Orden, fotos: Foto[], control: [string, string][], t: Taller) {
  const etapas = { ingreso: 'Ingreso', trabajo: 'Trabajo', entrega: 'Entrega' }
  const orden = ['ingreso', 'trabajo', 'entrega']
  const p = await armarActa({
    taller: t, numero: String(o.numero ?? o.codigo), equipo: tituloEquipo(o.equipo), rotuloSerie: RUBROS[t.rubro].serie, serie: verSerie(o.equipo.serie, t.rubro),
    cliente: o.cliente.nombre, telefono: o.cliente.telefono, fallas: [...o.fallas, o.detalle].filter(Boolean).join(', '), recibida: milis(o.creadaEn),
    ingreso: { cerrado: o.ingreso.selladoEn ? milis(o.ingreso.selladoEn) : null, por: o.ingreso.selladoPor ?? '', control, notas: o.ingreso.notas, firma: o.ingreso.firma, firmante: o.ingreso.firmante, sinControl: o.sinControl },
    conforme: !o.conforme ? '' : o.conforme.valor === 'conforme'
      ? `${o.conforme.nombre} dio el conforme el ${fechaLarga(milis(o.conforme.en))}${o.ingreso.firma ? ' con su firma.' : o.conforme.anotadoPor ? ` en el taller, según anotó ${o.conforme.anotadoPor}.` : ' desde su teléfono.'}`
      : `${o.conforme.nombre} observó el ${fechaLarga(milis(o.conforme.en))}: ${o.conforme.texto}`,
    entrega: o.estado === 'entregado' ? `Entregado el ${fechaLarga(milis(o.cerradaEn))}. ${o.garantiaDias ? `Garantía: ${o.garantiaDias} días.` : 'Sin garantía.'}` : '',
    fotos: [...fotos].sort((a, b) => orden.indexOf(a.etapa) - orden.indexOf(b.etapa) || milis(a.en) - milis(b.en))
      .map((f) => ({ titulo: `${etapas[f.etapa]}: ${f.lugar}`, nota: f.nota, marcas: f.marcas, en: milis(f.en), por: f.porNombre, huella: f.huella, ancho: f.ancho, alto: f.alto, traer: () => bytesFoto(t.id, o.id, f.id) })),
    condiciones: t.condiciones || RUBROS[t.rubro].condiciones,
  })
  p.save(`orden-${o.numero ?? o.codigo}.pdf`)
}
