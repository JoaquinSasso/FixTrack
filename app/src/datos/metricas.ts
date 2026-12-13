// Totales por día y por taller. Sirven para los números del taller y para saber
// qué partes de la app se usan, sin guardar nombres, teléfonos ni patentes.
import { doc, increment, setDoc, type WriteBatch } from 'firebase/firestore'
import { auth, db } from './firebase'
import { diaClave } from '../dominio/texto'

export type Metrica =
  | 'creadas' | 'entregadas' | 'anuladas' | 'fotos' | 'notas' | 'dictados' | 'avisos' | 'presupuestos' | 'aprobados'
  | 'rechazados' | 'conformes' | 'actas' | 'segundosAlta' | 'garantias' | 'aperturas'

export function contar(tid: string, m: Partial<Record<Metrica, number>>, lote?: WriteBatch) {
  const uid = auth.currentUser?.uid
  if (!uid) return
  const dia = diaClave(Date.now())
  const datos = {
    dia,
    ...Object.fromEntries(Object.entries(m).map(([k, v]) => [k, increment(v)])),
    personas: { [uid]: increment(Object.values(m).reduce((a, b) => a + b, 0) ? 1 : 0) },
  }
  const ref = doc(db, 'talleres', tid, 'dias', dia)
  if (lote) lote.set(ref, datos, { merge: true })
  else setDoc(ref, datos, { merge: true }).catch(() => {})
}
