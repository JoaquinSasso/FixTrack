import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import {
  connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
} from 'firebase/firestore'
import config from '../firebase.config.json'

const local = import.meta.env.VITE_EMULADORES === '1'
const app = initializeApp(local ? { ...config, projectId: 'demo-taller', apiKey: 'local' } : config)

export const auth = getAuth(app)
auth.languageCode = 'es'
// Todo se guarda primero en el teléfono y se envía solo cuando hay señal.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager(), cacheSizeBytes: 300 * 1024 * 1024 }),
})
if (local) {
  connectAuthEmulator(auth, `http://${location.hostname}:${import.meta.env.VITE_PUERTO_CUENTAS ?? 9199}`, { disableWarnings: true })
  connectFirestoreEmulator(db, location.hostname, Number(import.meta.env.VITE_PUERTO_DATOS ?? 8180))
}
