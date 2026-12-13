// Lo corre `firebase deploy` antes de compilar. Frena si la app quedaría apuntando a otra base que la que se publica.
import { readFileSync } from 'node:fs'
const { projectId, apiKey } = JSON.parse(readFileSync('src/firebase.config.json', 'utf8'))
const destino = process.env.GCLOUD_PROJECT
const mal = projectId.startsWith('demo-') || apiKey === 'local'
  ? 'src/firebase.config.json todavía tiene los valores locales. Copiá los del proyecto nuevo.'
  : destino && destino !== projectId ? `Estás por publicar en «${destino}», pero la app usa la base de «${projectId}».` : ''
if (mal) { console.error(`\nNo se publica: ${mal}\n`); process.exit(1) }
