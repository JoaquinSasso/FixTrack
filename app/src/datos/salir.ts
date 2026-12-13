import { signOut } from 'firebase/auth'
import { clearIndexedDbPersistence, terminate } from 'firebase/firestore'
import { auth, db } from './firebase'

/** Sale de la cuenta y borra del teléfono todo lo del taller: puede ser compartido, o de alguien dado de baja. */
export async function salir() {
  await signOut(auth)
  try { await terminate(db); await clearIndexedDbPersistence(db) } catch { /* otra pestaña abierta */ }
  for (const k of Object.keys(localStorage)) if (k.startsWith('taller-actual') || k.startsWith('visto:')) localStorage.removeItem(k)
  sessionStorage.clear()
  location.replace('/app/')
}
