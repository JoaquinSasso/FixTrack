// Recorre la app con un navegador de verdad, en puertos propios: no toca los datos de `npm run emuladores`.
// Uso: npm run pruebas            (todos)
//      SOLO=pc,basico npm run pruebas
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

mkdirSync('capturas', { recursive: true })
const web = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--mode', 'pruebas', '--port', '5299'], { stdio: 'inherit' })
const lista = (process.env.SOLO ?? 'basico,control,equipo,pc,demo').split(',')
let mal = 0
try {
  for (let i = 0; i < 60; i++) {
    if (await fetch('http://127.0.0.1:5299/app/').then((r) => r.ok, () => false)) break
    await new Promise((s) => setTimeout(s, 500))
  }
  for (const r of lista) {
    console.log(`\n=== ${r}`)
    if (spawnSync(process.execPath, [`tests/recorrido/${r}.mjs`], { stdio: 'inherit' }).status) mal++
  }
} finally { web.kill() }
process.exit(mal ? 1 : 0)
