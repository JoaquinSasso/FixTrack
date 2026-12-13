// Página que ve el cliente. Es aparte de la app: liviana y sin ingreso.
import '@fontsource-variable/atkinson-hyperlegible-next'
import './seguimiento.css'
import { initializeApp } from 'firebase/app'
import { type Bytes, type Timestamp, connectFirestoreEmulator, doc, getDoc, getFirestore, serverTimestamp, setDoc } from 'firebase/firestore/lite'
import config from '../firebase.config.json'
import marca from '../marca.json'
import { ESTADOS, avance } from '../dominio/estados'
import { RUBROS } from '../dominio/rubros'
import { cuando, plata, verTelefono } from '../dominio/texto'
import type { Publico } from '../dominio/tipos'

const local = import.meta.env.VITE_EMULADORES === '1'
const db = getFirestore(initializeApp(local ? { ...config, projectId: 'demo-taller' } : config))
if (local) connectFirestoreEmulator(db, location.hostname, Number(import.meta.env.VITE_PUERTO_DATOS ?? 8180))

const raiz = document.getElementById('raiz')!
const token = location.pathname.split('/').filter(Boolean)[1] ?? ''
const ms = (t: Timestamp | null | undefined) => (t ? t.toMillis() : 0)

/** Todo texto que entra en la página se escapa; solo `crudo` pasa como HTML. */
class Crudo { constructor(readonly s: string) {} }
const h = (p: TemplateStringsArray, ...v: unknown[]) => new Crudo(p.reduce((a, x, i) => a + x + (i < v.length ? poner(v[i]) : ''), ''))
function poner(v: unknown): string {
  if (v instanceof Crudo) return v.s
  if (Array.isArray(v)) return v.map(poner).join('')
  if (v == null || v === false) return ''
  return String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
}

interface FotoPub { id: string; lugar: string; nota: string; marcas: { x: number; y: number }[]; mini: string; en: number; por: string; huella: string; ancho: number; alto: number }
let p: Publico
let fotos: FotoPub[] = []
let conforme: string | null = null
let decidido: string | null = null

const refFoto = (id: string) => doc(db, 'talleres', p.tid, 'ordenes', p.oid, 'fotos', id)
const bytes = async (id: string) => ((await getDoc(doc(refFoto(id), 'archivo', 'original'))).get('datos') as Bytes).toUint8Array()
const respuesta = (id: string) => doc(db, 'talleres', p.tid, 'respuestas', `${token}_${id}`)

async function cargar() {
  const d = token ? await getDoc(doc(db, 'publico', token)) : null
  if (!d?.exists()) { raiz.innerHTML = poner(h`<main><h1>No encontramos esta orden</h1><p>Puede que el link esté incompleto o haya vencido. Pedile al taller que te lo mande de nuevo.</p></main>`); return }
  p = d.data() as Publico
  const ids = [...p.ingreso.fotos, ...(p.entrega ?? []).map((e) => ({ ...e, nota: '', marcas: [] }))]
  const [metas, ri, rp] = await Promise.all([
    Promise.all(ids.map((f) => (fotos.some((x) => x.id === f.id) ? null : getDoc(refFoto(f.id)).catch(() => null)))),
    p.ingreso.selladoEn && !p.conforme ? getDoc(respuesta('ingreso')).catch(() => null) : null,
    p.presupuesto?.estado === 'enviado' ? getDoc(respuesta(`presupuesto_${p.presupuesto.version}`)).catch(() => null) : null,
  ])
  fotos = ids.flatMap((f, i) => {
    const ya = fotos.find((x) => x.id === f.id); const m = metas[i]
    if (ya) return [ya]
    return m?.exists() ? [{ id: f.id, lugar: f.lugar, nota: f.nota, marcas: f.marcas, mini: m.get('mini'), en: ms(m.get('en')), por: m.get('porNombre'), huella: m.get('huella'), ancho: m.get('ancho'), alto: m.get('alto') }] : []
  })
  conforme = p.conforme ? 'conforme' : ((ri?.get('valor') as string | undefined) ?? null)
  decidido = p.presupuesto && p.presupuesto.estado !== 'enviado' ? p.presupuesto.estado : ((rp?.get('valor') as string | undefined) ?? null)
  pintar()
}

function pintar() {
  const pr = p.presupuesto
  const estado = decidido === 'aprobado' && p.estado === 'presupuestado' ? 'aprobado' : p.estado
  const info = ESTADOS[estado]
  const pide = pr && !decidido && p.estado === 'presupuestado'
  const el = RUBROS[p.taller.rubro].equipo.toLowerCase()
  const nFotos = p.ingreso.fotos.length
  const wa = `https://wa.me/${p.taller.telefono}?text=${encodeURIComponent(`Hola, te escribo por ${p.equipo} (orden ${p.numero ?? p.codigo}).`)}`
  const pasos = p.pasos.filter((x, i, l) => i === l.findIndex((y) => y.estado === x.estado && Math.abs(y.en - x.en) < 1000)).sort((a, b) => b.en - a.en)
  document.title = `${p.equipo} · ${p.taller.nombre}`

  raiz.innerHTML = poner(h`<main>
    <header><strong>${p.taller.nombre}</strong><span class="num">Orden ${p.numero ?? p.codigo}</span></header>
    <section class="estado ${info.tono}">
      <p>${p.equipo}${p.serie && ` · ${p.serie}`}</p>
      <h1>${decidido === 'rechazado' && estado === 'presupuestado' ? 'Nos llegó tu respuesta. Te vamos a contactar.' : info.cliente}</h1>
      ${estado !== 'anulado' && h`<div class="pasos" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => h`<i class="${i <= avance(estado) ? 'hecho' : ''}"></i>`)}</div>`}
      ${p.estado === 'entregado' && p.garantia && h`<p><strong>${p.garantia}</strong></p>`}
    </section>

    ${pr && h`<section class="tarjeta ${pide ? 'pide' : ''}" id="presupuesto">
      <h2>Presupuesto</h2>
      <ul class="items">${pr.items.map((i) => h`<li><span>${i.cantidad > 1 ? `${i.cantidad} × ` : ''}${i.detalle}</span><span class="num">${plata(i.cantidad * i.precio)}</span></li>`)}</ul>
      <p class="total"><span>Total</span><span class="num">${plata(pr.total)}</span></p>
      ${pr.nota && h`<p>${pr.nota}</p>`}
      ${pide && h`<form data-tipo="presupuesto"><label>Tu nombre<input name="nombre" required maxlength="80" autocomplete="name" value="${p.cliente}"></label>
        <button class="si" value="aprobado">Aprobar ${plata(pr.total)}</button><button value="rechazado">No lo apruebo</button>
        <label class="extra" hidden>¿Nos contás por qué? (opcional)<textarea name="texto" maxlength="500" rows="3"></textarea></label></form>`}
      ${decidido === 'aprobado' && h`<p class="hecho-ok">Aprobaste este presupuesto.</p>`}
      ${decidido === 'rechazado' && h`<p class="hecho-no">No aprobaste este presupuesto.</p>`}
    </section>`}

    ${p.ingreso.selladoEn ? h`<section class="tarjeta">
      <h2>Cómo entró ${RUBROS[p.taller.rubro].elEquipo}</h2>
      <p class="suave num">${cuando(ms(p.ingreso.selladoEn as unknown as Timestamp))}</p>
      ${nFotos > 0 && galeria(p.ingreso.fotos.map((f) => f.id))}
      ${p.ingreso.control.length > 0 && h`<dl>${p.ingreso.control.map((c) => h`<div><dt>${c.c}</dt><dd>${c.v}</dd></div>`)}</dl>`}
      ${p.ingreso.notas && h`<p>${p.ingreso.notas}</p>`}
      ${conforme === 'conforme' ? h`<p class="hecho-ok">Diste tu conforme.</p>` : conforme === 'observado' ? h`<p class="hecho-no">Le avisamos al taller lo que observaste.</p>`
        : p.estado !== 'entregado' && p.estado !== 'anulado' && h`<form data-tipo="ingreso"><p><strong>¿Está todo como lo dejaste?</strong></p>
        <label>Tu nombre<input name="nombre" required maxlength="80" autocomplete="name" value="${p.cliente}"></label>
        <button class="si" value="conforme">Está todo bien</button><button value="observado">Hay algo distinto</button>
        <label class="extra" hidden>¿Qué ves distinto?<textarea name="texto" maxlength="500" rows="3"></textarea></label></form>`}
    </section>` : !p.sinControl && h`<section class="tarjeta"><p>El taller está terminando de registrar el ingreso. Cuando lo cierre, acá vas a ver las fotos.</p></section>`}

    ${(p.entrega ?? []).length > 0 && h`<section class="tarjeta"><h2>Cómo quedó</h2>${galeria(p.entrega.map((f) => f.id))}</section>`}

    <section class="tarjeta"><h2>Paso a paso</h2><ol>${pasos.map((x) => h`<li><span>${ESTADOS[x.estado].nombre}</span><span class="suave num">${cuando(x.en)}</span></li>`)}</ol></section>

    <section class="contacto">
      ${p.taller.telefono && h`<a class="boton" href="${wa}">Escribir al taller</a><a class="boton" href="tel:+${p.taller.telefono}">Llamar al ${verTelefono(p.taller.telefono)}</a>`}
      ${p.taller.direccion && h`<a class="boton" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.taller.direccion)}" target="_blank" rel="noopener">Cómo llegar: ${p.taller.direccion}</a>`}
      ${p.ingreso.selladoEn && h`<button class="boton" id="pdf">Guardar el acta en PDF</button>`}
    </section>
    ${p.condiciones && h`<details><summary>Condiciones del taller</summary><p>${p.condiciones}</p></details>`}
    <footer>Guardá este link: sirve para ver ${el === 'equipo' ? 'el equipo' : 'el vehículo'} cuando quieras.<br><a href="/?de=link">Hecho con ${marca.nombre}</a></footer>
  </main>`)
}

const galeria = (ids: string[]) => h`<div class="fotos">${ids.flatMap((id) => {
  const f = fotos.find((x) => x.id === id)
  return f ? [h`<button data-foto="${f.id}" aria-label="Ver foto: ${f.lugar}"><img src="${f.mini}" alt=""><span>${f.lugar}</span>${f.marcas.map((m) => h`<i style="left:${m.x * 100}%;top:${m.y * 100}%"></i>`)}</button>`] : []
})}</div>`

async function verFoto(id: string) {
  const f = fotos.find((x) => x.id === id)!
  const d = document.createElement('dialog')
  d.innerHTML = poner(h`<div class="foto-grande"><img src="${f.mini}" style="aspect-ratio:${f.ancho}/${f.alto}" alt="${f.lugar}">${f.marcas.map((m, i) => h`<i style="left:${m.x * 100}%;top:${m.y * 100}%">${i + 1}</i>`)}</div>
    <p><strong>${f.lugar}${f.nota && `: ${f.nota}`}</strong><br><span class="num">${cuando(f.en)}</span></p><button class="boton">Cerrar</button>`)
  document.body.append(d); d.showModal()
  d.addEventListener('close', () => d.remove())
  d.addEventListener('click', (e) => { if (e.target === d || (e.target as HTMLElement).closest('button')) d.close() })
  try { d.querySelector('img')!.src = URL.createObjectURL(new Blob([(await bytes(id)) as BlobPart], { type: 'image/jpeg' })) } catch { /* queda la miniatura */ }
}

const diferido = { valor: '' }
raiz.addEventListener('submit', async (e) => {
  e.preventDefault()
  const f = e.target as HTMLFormElement
  const valor = ((e as SubmitEvent).submitter as HTMLButtonElement | null)?.value || 'aprobado'
  const extra = f.querySelector<HTMLElement>('.extra')!
  const texto = f.querySelector('textarea')!
  // La respuesta negativa pide una explicación antes de mandarse.
  if ((valor === 'rechazado' || valor === 'observado') && diferido.valor !== valor) {
    diferido.valor = valor; extra.hidden = false; f.querySelector<HTMLElement>('.si')!.hidden = true
    f.insertBefore(extra, f.querySelector('button')); texto.required = valor === 'observado'; texto.focus()
    f.querySelector<HTMLButtonElement>('button:not(.si)')!.textContent = 'Enviar'
    return
  }
  const tipo = f.dataset.tipo as 'ingreso' | 'presupuesto'
  const botones = f.querySelectorAll('button')
  botones.forEach((b) => { b.disabled = true })
  try {
    await setDoc(respuesta(tipo === 'ingreso' ? 'ingreso' : `presupuesto_${p.presupuesto!.version}`), {
      token, oid: p.oid, tipo, valor, nombre: f.querySelector('input')!.value.trim().slice(0, 80), texto: texto.value.trim().slice(0, 500), en: serverTimestamp(), aplicadaEn: null,
      ...(tipo === 'presupuesto' ? { version: p.presupuesto!.version, total: p.presupuesto!.total } : {}),
    })
    diferido.valor = ''
    if (tipo === 'ingreso') conforme = valor; else decidido = valor
    pintar()
  } catch {
    botones.forEach((b) => { b.disabled = false })
    f.querySelector('.error')?.remove()
    f.insertAdjacentHTML('beforeend', '<p class="error" role="alert">No se pudo enviar. Puede que el taller haya cambiado algo: recargá la página y probá de nuevo.</p>')
  }
})
raiz.addEventListener('click', async (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-foto], #pdf')
  if (t?.dataset.foto) void verFoto(t.dataset.foto)
  if (t?.id === 'pdf') {
    t.textContent = 'Armando el PDF…'
    try {
      const { armarActa } = await import('../documentos/acta')
      const doc = await armarActa({
        taller: p.taller, numero: String(p.numero ?? p.codigo), equipo: p.equipo, rotuloSerie: RUBROS[p.taller.rubro].serie, serie: p.serie, cliente: p.cliente, telefono: '', fallas: p.fallas,
        recibida: Math.min(...p.pasos.map((x) => x.en)),
        ingreso: { cerrado: ms(p.ingreso.selladoEn as unknown as Timestamp), por: '', control: p.ingreso.control.map((c) => [c.c, c.v]), notas: p.ingreso.notas },
        conforme: conforme === 'conforme' ? 'El cliente dio el conforme.' : '', entrega: p.estado === 'entregado' ? `Entregado. ${p.garantia ?? ''}` : '',
        fotos: fotos.map((f) => ({ ...f, titulo: f.lugar, traer: () => bytes(f.id) })), condiciones: p.condiciones ?? '',
      })
      doc.save(`orden-${p.numero ?? p.codigo}.pdf`)
      t.textContent = 'Guardar el acta en PDF'
    } catch { t.textContent = 'No se pudo armar. Tocá para probar de nuevo' }
  }
})

const fallo = () => { if (!p) raiz.innerHTML = poner(h`<main><h1>No pudimos abrir la página</h1><p>Revisá la conexión y probá de nuevo.</p><button class="boton" onclick="location.reload()">Probar de nuevo</button></main>`) }
cargar().catch(fallo)
// Al volver a la pestaña se actualiza, salvo que esté escribiendo una respuesta.
document.addEventListener('visibilitychange', () => { if (!document.hidden && p && !diferido.valor && !raiz.contains(document.activeElement)) cargar().catch(() => {}) })
