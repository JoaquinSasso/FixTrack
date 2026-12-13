import { type DocumentReference, collection, doc, getDocs, query, updateDoc, where, writeBatch } from 'firebase/firestore'
import { auth, db } from './firebase'
import { enDias, recordarTaller } from './equipo'
import { DIAS_PRUEBA, PLANES } from '../marca'
import type { Miembro, Orden, Taller } from '../dominio/tipos'

async function borrar(refs: DocumentReference[]) {
  for (let i = 0; i < refs.length; i += 200) {
    const lote = writeBatch(db)
    refs.slice(i, i + 200).forEach((r) => lote.delete(r))
    await lote.commit()
  }
}

export async function borrarEjemplos(tid: string) {
  const ejemplos = (c: string) => getDocs(query(collection(db, 'talleres', tid, c), where('ejemplo', '==', true)))
  for (const o of (await ejemplos('ordenes')).docs) {
    const [ev, fo, di] = await Promise.all(['eventos', 'fotos', 'dinero'].map((c) => getDocs(query(collection(o.ref, c), where('ejemplo', '==', true)))))
    // Primero los archivos: su permiso se fija en la foto a la que pertenecen.
    await borrar(fo.docs.map((f) => doc(f.ref, 'archivo', 'original')))
    await borrar([...ev.docs, ...fo.docs, ...di.docs].map((d) => d.ref))
    await borrar([doc(db, 'publico', (o.data() as Orden).token), o.ref])
  }
  for (const c of ['clientes', 'equipos']) await borrar((await ejemplos(c)).docs.map((d) => d.ref))
}

export async function quedarseConLaDemo(t: Taller, equipo: Miembro[]) {
  const uid = auth.currentUser!.uid
  if (t.plan.tipo === 'demo') {
    await updateDoc(doc(db, 'talleres', t.id), { plan: { tipo: 'prueba', hasta: enDias(DIAS_PRUEBA), personas: PLANES[t.rubro].at(-1)!.personas }, duenioUid: uid })
  }
  // Salen los técnicos inventados y quien hizo la demostración.
  await Promise.all(equipo.filter((m) => m.activo && m.uid !== uid && (m.vendedor || (m as Miembro & { ejemplo?: boolean }).ejemplo)).map((m) => updateDoc(doc(db, 'talleres', t.id, 'miembros', m.uid), { activo: false })))
  await recordarTaller(t.id, equipo.find((m) => m.uid === uid)?.nombre ?? '')
  await borrarEjemplos(t.id)
  // Los links que ya recibieron clientes reales dejan de tener vencimiento.
  for (const o of (await getDocs(collection(db, 'talleres', t.id, 'ordenes'))).docs) await updateDoc(doc(db, 'publico', (o.data() as Orden).token), { vence: null }).catch(() => {})
}
