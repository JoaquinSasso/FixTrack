import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import marca from './src/marca.json' with { type: 'json' }
import { DIAS_PRUEBA, PLANES } from './src/planes.ts'

const version = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version
const PAGINAS = ['index.html', 'mecanicos/index.html', 'celulares/index.html', 'terminos/index.html', 'privacidad/index.html', '404.html', 'app/index.html', 's/index.html']

const pesos = (n: number) => `$${n.toLocaleString('es-AR')}`
/** Pone el nombre, los datos de contacto, los precios y las partes repetidas en las páginas. */
const ponerMarca = (): Plugin => ({
  name: 'marca',
  transformIndexHtml: { order: 'pre', handler: (h) => {
    const [taller, equipo] = PLANES.mecanica
    const [unico] = PLANES.celulares
    const v: Record<string, string> = {
      MARCA: marca.nombre, CORTO: marca.corto, BAJADA: marca.bajada, SITIO: marca.sitio, SOPORTE: marca.soporte, CORREO: marca.correo, RESPONSABLE: marca.responsable,
      TALLER: pesos(taller.precio), TALLERN: `${taller.personas}`, EQUIPO: pesos(equipo.precio), EQUIPON: `${equipo.personas}`, UNICO: pesos(unico.precio), UNICON: `${unico.personas}`, DIAS: `${DIAS_PRUEBA}`,
      CABEZA: readFileSync('src/ventas/cabeza.html', 'utf8'), PIE: readFileSync('src/ventas/pie.html', 'utf8'),
    }
    const poner = (t: string) => t.replace(/%([A-Z]+)%/g, (m, k: string) => v[k] ?? m)
    return poner(poner(h))
  } },
})
/** En desarrollo, /app/loquesea y /s/token abren su página, igual que publicado. */
const rutas = (): Plugin => ({
  name: 'rutas',
  configureServer(s) {
    s.middlewares.use((q, _r, sig) => {
      const u = (q.url ?? '').split('?')[0]
      if (!/\.\w+$/.test(u)) { if (/^\/app(\/|$)/.test(u)) q.url = '/app/index.html'; else if (/^\/s\//.test(u)) q.url = '/s/index.html' }
      sig()
    })
  },
})

export default defineConfig({
  define: { __VERSION__: JSON.stringify(version) },
  server: { port: 5199, strictPort: true, host: '127.0.0.1' },
  preview: { port: 5198, strictPort: true, host: '127.0.0.1' },
  build: { target: 'es2022', rollupOptions: { input: Object.fromEntries(PAGINAS.map((p) => [p.replace(/\/?index\.html$/, '') || 'inicio', resolve(import.meta.dirname, p)])) } },
  plugins: [
    react(), ponerMarca(), rutas(),
    VitePWA({
      registerType: 'prompt', injectRegister: false, scope: '/app/',
      manifest: {
        id: '/app/', name: marca.nombre, short_name: marca.corto, description: marca.bajada, lang: 'es-AR', start_url: '/app/', scope: '/app/', display: 'standalone',
        background_color: '#edf0f6', theme_color: '#edf0f6', orientation: 'any',
        icons: [{ src: '/icono-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icono-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icono-512-recortable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
        shortcuts: [{ name: 'Nueva orden', url: '/app/nueva', icons: [{ src: '/icono-192.png', sizes: '192x192' }] }],
      },
      workbox: {
        globPatterns: ['app/index.html', 'assets/*.{js,css,woff2}', 'icono*.{svg,png}'],
        globIgnores: ['**/html2canvas*', '**/purify*', '**/canvg*', '**/Admin-*'],
        navigateFallback: '/app/index.html', navigateFallbackAllowlist: [/^\/app(\/|$)/], cleanupOutdatedCaches: true,
      },
    }),
  ],
})
