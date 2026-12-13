// Genera los íconos de instalación a partir del dibujo de la marca.
import sharp from 'sharp'
const svg = (margen) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#ffd93b"/><g transform="translate(20 20) scale(${margen}) translate(-21.5 -20.5)"><path d="M13 21.5l6.5 7 11.5-16" fill="none" stroke="#1a44c8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`)
for (const [n, t, m] of [['icono-180', 180, 1.25], ['icono-192', 192, 1.25], ['icono-512', 512, 1.25], ['icono-512-recortable', 512, 0.95]]) await sharp(svg(m), { density: 1200 }).resize(t, t).png({ compressionLevel: 9 }).toFile(`public/${n}.png`)
