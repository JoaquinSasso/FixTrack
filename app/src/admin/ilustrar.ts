// Dibujos simples para las órdenes de ejemplo. Son ilustraciones a propósito:
// nadie tiene que confundirlas con fotos de un trabajo real.
export type Vista = 'frente' | 'atras' | 'lado' | 'tablero' | 'frente_cel' | 'pantalla_rota' | 'dorso' | 'notebook' | 'consola'

const W = 960; const H = 720
export function ilustrar(v: Vista, color: string, patente: string, tipo: string): Promise<Blob> {
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!
  const r = (x: number, y: number, w: number, h: number, rad: number, f: string) => { g.fillStyle = f; g.beginPath(); g.roundRect(x, y, w, h, rad); g.fill() }
  const o = (x: number, y: number, rad: number, f: string) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill() }
  const forma = (p: number[][], f: string) => { g.fillStyle = f; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill() }
  const OSC = '#1b2233'; const VID = '#8fb3d6'; const GOMA = '#22262f'

  const taller = v === 'frente' || v === 'atras' || v === 'lado' || v === 'tablero'
  g.fillStyle = taller ? '#dfe4ee' : '#c9b48f'; g.fillRect(0, 0, W, H)
  if (taller) { g.fillStyle = '#b4bccd'; g.fillRect(0, 560, W, 160); g.fillStyle = '#cfd6e4'; for (let i = 0; i < 6; i++) g.fillRect(i * 170 + 20, 60, 130, 300) }
  const chapa = (x: number, y: number) => { r(x, y, 170, 50, 6, '#fff'); r(x, y, 170, 12, 4, '#17479e'); g.fillStyle = OSC; g.font = '700 30px system-ui'; g.textAlign = 'center'; g.fillText(patente, x + 85, y + 42) }

  if (v === 'frente' || v === 'atras') {
    const luz = v === 'frente' ? '#fff3c4' : '#c8312a'
    r(190, 560, 90, 70, 14, GOMA); r(680, 560, 90, 70, 14, GOMA)
    forma([[290, 190], [670, 190], [745, 380], [215, 380]], color); forma([[312, 212], [648, 212], [706, 370], [254, 370]], VID)
    r(165, 360, 630, 220, 46, color); r(330, 430, 300, 52, 14, OSC)
    r(190, 410, 110, 62, 26, luz); r(660, 410, 110, 62, 26, luz); r(165, 528, 630, 52, 22, '#4a5570'); chapa(395, 505)
  } else if (v === 'lado' && tipo === 'Moto') {
    o(260, 520, 110, GOMA); o(260, 520, 66, '#c3cad9'); o(700, 520, 110, GOMA); o(700, 520, 66, '#c3cad9')
    g.strokeStyle = '#4a5570'; g.lineWidth = 22; g.lineCap = 'round'; g.beginPath(); g.moveTo(260, 520); g.lineTo(480, 480); g.lineTo(700, 520); g.moveTo(700, 520); g.lineTo(630, 250); g.lineTo(560, 230); g.stroke()
    r(330, 330, 250, 60, 30, OSC); forma([[470, 350], [640, 300], [660, 400], [520, 450]], color); r(400, 420, 130, 100, 18, '#6a7490')
  } else if (v === 'lado') {
    const alta = tipo === 'Camioneta'
    forma(alta ? [[330, 230], [560, 230], [640, 390], [280, 390]] : [[320, 230], [610, 230], [730, 390], [220, 390]], color)
    forma(alta ? [[346, 250], [546, 250], [612, 385], [306, 385]] : [[338, 250], [596, 250], [696, 385], [256, 385]], VID); g.fillStyle = color; g.fillRect(456, 240, 20, 150)
    r(90, 375, 790, 165, 44, color); g.strokeStyle = 'rgb(27 34 51 / .35)'; g.lineWidth = 4; g.strokeRect(300, 392, 166, 130); g.strokeRect(466, 392, 170, 130)
    o(250, 540, 80, GOMA); o(250, 540, 44, '#c3cad9'); o(720, 540, 80, GOMA); o(720, 540, 44, '#c3cad9')
    g.strokeStyle = '#f7f8fb'; g.lineWidth = 5; g.beginPath(); g.moveTo(560, 395); g.lineTo(630, 420); g.moveTo(552, 412); g.lineTo(618, 434); g.stroke()
  } else if (v === 'tablero') {
    g.fillStyle = '#12182a'; g.fillRect(0, 0, W, H)
    for (const [x, t] of [[290, 'km/h'], [670, 'rpm']] as const) {
      o(x, 340, 200, '#2a3350'); o(x, 340, 178, '#0c111f'); g.strokeStyle = '#e8ecf6'; g.lineWidth = 6
      for (let a = -220; a <= 40; a += 26) { const k = (a * Math.PI) / 180; g.beginPath(); g.moveTo(x + Math.cos(k) * 150, 340 + Math.sin(k) * 150); g.lineTo(x + Math.cos(k) * 170, 340 + Math.sin(k) * 170); g.stroke() }
      g.strokeStyle = '#ff5b4a'; g.lineWidth = 9; g.beginPath(); g.moveTo(x, 340); g.lineTo(x - 105, 405); g.stroke(); o(x, 340, 18, '#ff5b4a'); g.fillStyle = '#aab3c9'; g.font = '600 28px system-ui'; g.textAlign = 'center'; g.fillText(t, x, 460)
    }
    r(380, 590, 200, 62, 10, '#9fb48a'); g.fillStyle = '#1c2716'; g.font = '700 38px system-ui'; g.fillText('84.200', 480, 634)
  } else if (v === 'notebook') {
    r(190, 110, 580, 390, 20, OSC); r(212, 132, 536, 340, 6, '#31518f'); forma([[130, 600], [190, 500], [770, 500], [830, 600]], color); r(240, 518, 480, 44, 6, OSC)
  } else if (v === 'consola') {
    r(170, 270, 620, 190, 16, color); r(170, 358, 620, 10, 0, '#4a5570'); r(560, 490, 250, 110, 54, '#4a5570'); o(620, 540, 24, OSC); o(750, 540, 24, OSC)
  } else {
    r(310, 50, 340, 620, 46, OSC)
    if (v === 'dorso') { r(320, 60, 320, 600, 40, color); r(345, 85, 110, 170, 30, 'rgb(0 0 0 / .35)'); o(400, 130, 28, '#0c111f'); o(400, 208, 28, '#0c111f') } else {
      r(326, 70, 308, 580, 30, '#31518f'); g.fillStyle = '#fff'; g.font = '300 92px system-ui'; g.textAlign = 'center'; g.fillText('10:24', 480, 240); o(480, 92, 9, '#0c111f')
      if (v === 'pantalla_rota') {
        g.strokeStyle = 'rgb(255 255 255 / .85)'; g.lineWidth = 2.5; const [x, y] = [575, 215]
        for (let i = 0; i < 15; i++) { const a = (i / 15) * 6.283; let [px, py] = [x, y]; g.beginPath(); g.moveTo(px, py); for (let k = 0; k < 4; k++) { px = Math.min(632, Math.max(328, px + Math.cos(a + (((i * 7 + k * 5) % 5) - 2) * 0.16) * 62)); py += Math.sin(a + (((i * 3 + k * 4) % 5) - 2) * 0.16) * 62; g.lineTo(px, py) } g.stroke() }
        for (const q of [34, 78]) { g.beginPath(); for (let i = 0; i <= 15; i++) { const a = (i / 15) * 6.283; g.lineTo(Math.min(632, x + Math.cos(a) * q * (i % 2 ? 1 : 0.82)), y + Math.sin(a) * q * (i % 2 ? 1 : 0.82)) } g.stroke() }
      }
    }
  }
  g.fillStyle = 'rgb(20 29 51 / .72)'; g.fillRect(0, 0, 236, 46); g.fillStyle = '#fff'; g.font = '600 24px system-ui'; g.textAlign = 'left'; g.fillText('Foto de ejemplo', 22, 32)
  return new Promise((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error('sin imagen'))), 'image/jpeg', 0.85))
}
