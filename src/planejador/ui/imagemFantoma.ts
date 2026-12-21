import { FANTOMA, alturaPx, larguraPx, mmParaImg, pxPorMmReal } from '../nucleo/fantoma'
import type { Vec } from '../nucleo/geometria'

/**
 * Desenha a radiografia sintética do fantoma (só ilustração: a geometria
 * conhecida é a de FANTOMA). Ossos claros sobre fundo escuro, como numa AP.
 * Nenhum dado de paciente real.
 */
export function gerarImagemFantoma(): HTMLCanvasElement {
  const cv = document.createElement('canvas')
  cv.width = larguraPx
  cv.height = alturaPx
  const g = cv.getContext('2d')!
  const k = pxPorMmReal
  const P = (v: { x: number; y: number }) => mmParaImg(v)

  g.fillStyle = '#0b0d0e'
  g.fillRect(0, 0, cv.width, cv.height)
  // partes moles
  const grad = g.createRadialGradient(cv.width / 2, cv.height * 0.45, 50, cv.width / 2, cv.height * 0.45, cv.width * 0.62)
  grad.addColorStop(0, '#2a2e30')
  grad.addColorStop(1, '#111415')
  g.fillStyle = grad
  g.fillRect(0, 0, cv.width, cv.height)

  const osso = (cor = '#b9bcb7') => {
    g.fillStyle = cor
    g.strokeStyle = '#e6e7e2'
    g.lineWidth = 2.2 * k
  }

  // asas ilíacas e anel pélvico (formas aproximadas)
  for (const lado of [-1, 1]) {
    const cx = (FANTOMA.lagrimaD.x + FANTOMA.lagrimaE.x) / 2
    const base = lado < 0 ? FANTOMA.D : FANTOMA.E
    osso('#8f938f')
    g.beginPath()
    g.moveTo(P({ x: cx + lado * 8, y: 60 }).x, P({ x: cx + lado * 8, y: 60 }).y)
    g.bezierCurveTo(
      P({ x: cx + lado * 80, y: 20 }).x, P({ x: cx + lado * 80, y: 20 }).y,
      P({ x: cx + lado * 175, y: 40 }).x, P({ x: cx + lado * 175, y: 40 }).y,
      P({ x: base.bordaLateral.x + lado * 14, y: 120 }).x, P({ x: base.bordaLateral.x + lado * 14, y: 120 }).y,
    )
    const bl = P(base.bordaLateral)
    g.lineTo(bl.x, bl.y)
    g.quadraticCurveTo(P({ x: base.centro.x, y: base.centro.y - base.raio - 6 }).x, P({ x: base.centro.x, y: base.centro.y - base.raio - 6 }).y, P(lado < 0 ? FANTOMA.lagrimaD : FANTOMA.lagrimaE).x, P(lado < 0 ? FANTOMA.lagrimaD : FANTOMA.lagrimaE).y)
    // ramos isquiopúbicos
    g.lineTo(P({ x: base.centro.x + lado * 5, y: 270 }).x, P({ x: base.centro.x + lado * 5, y: 270 }).y)
    g.quadraticCurveTo(P({ x: cx + lado * 30, y: 300 }).x, P({ x: cx + lado * 30, y: 300 }).y, P({ x: cx + lado * 3, y: 250 }).x, P({ x: cx + lado * 3, y: 250 }).y)
    g.lineTo(P({ x: cx + lado * 3, y: 225 }).x, P({ x: cx + lado * 3, y: 225 }).y)
    g.quadraticCurveTo(P({ x: cx + lado * 30, y: 190 }).x, P({ x: cx + lado * 30, y: 190 }).y, P({ x: cx + lado * 8, y: 60 }).x, P({ x: cx + lado * 8, y: 60 }).y)
    g.fill()
    // forame obturatório
    g.fillStyle = '#1e2224'
    g.beginPath()
    const fo = P({ x: cx + lado * 42, y: 243 })
    g.ellipse(fo.x, fo.y, 19 * k, 26 * k, lado * 0.35, 0, Math.PI * 2)
    g.fill()
  }
  // sacro
  osso('#7d817d')
  g.beginPath()
  const cx = (FANTOMA.lagrimaD.x + FANTOMA.lagrimaE.x) / 2
  g.ellipse(P({ x: cx, y: 120 }).x, P({ x: cx, y: 120 }).y, 42 * k, 70 * k, 0, 0, Math.PI * 2)
  g.fill()

  // lágrimas (U)
  g.strokeStyle = '#eceee9'
  g.lineWidth = 2.5 * k
  for (const l of [FANTOMA.lagrimaD, FANTOMA.lagrimaE]) {
    const p = P(l)
    g.beginPath()
    g.arc(p.x, p.y - 7 * k, 7 * k, 0.1 * Math.PI, 0.9 * Math.PI)
    g.stroke()
  }

  // fêmures
  for (const l of ['D', 'E'] as const) {
    const q = FANTOMA[l]
    const sgn = l === 'D' ? -1 : 1 // lateral na imagem
    const a = P(q.eixoProximal)
    const b = P(q.eixoDistal)
    const d = { x: (b.x - a.x) / Math.hypot(b.x - a.x, b.y - a.y), y: (b.y - a.y) / Math.hypot(b.x - a.x, b.y - a.y) }
    const n = { x: -d.y, y: d.x }
    const largura = 15 * k
    const canal = 7 * k
    const quad = (w: number, de: Vec, ate: Vec) => {
      g.beginPath()
      g.moveTo(de.x + n.x * w, de.y + n.y * w)
      g.lineTo(ate.x + n.x * w, ate.y + n.y * w)
      g.lineTo(ate.x - n.x * w, ate.y - n.y * w)
      g.lineTo(de.x - n.x * w, de.y - n.y * w)
      g.closePath()
      g.fill()
    }
    const topo = { x: a.x - d.x * 40 * k, y: a.y - d.y * 40 * k }
    const fim = { x: b.x + d.x * 60 * k, y: b.y + d.y * 60 * k }
    osso('#d2d4cf')
    quad(largura, topo, fim)
    g.fillStyle = '#6d716d'
    quad(canal, { x: a.x - d.x * 10 * k, y: a.y - d.y * 10 * k }, fim)
    // trocânter maior
    osso('#c4c7c2')
    g.beginPath()
    const tm = { x: topo.x + sgn * 10 * k, y: topo.y + 4 * k }
    g.ellipse(tm.x, tm.y, 15 * k, 22 * k, 0, 0, Math.PI * 2)
    g.fill()
    // colo
    const c = P(q.centro)
    const mc = P(q.meioColo)
    g.strokeStyle = '#c9ccc7'
    g.lineWidth = 26 * k
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(c.x, c.y)
    g.lineTo(mc.x + (mc.x - c.x) * 1.4, mc.y + (mc.y - c.y) * 1.4)
    g.stroke()
    // trocânter menor
    osso('#d8dad5')
    const lt = P(q.trocanterMenor)
    g.beginPath()
    g.ellipse(lt.x - sgn * 4 * k, lt.y - 4 * k, 9 * k, 7 * k, 0.5, 0, Math.PI * 2)
    g.fill()
    // cabeça
    osso('#dfe1dc')
    g.beginPath()
    g.arc(c.x, c.y, q.raio * k, 0, Math.PI * 2)
    g.fill()
    if (l === 'D') {
      // coxartrose: espaço articular pinçado e osteófito
      g.strokeStyle = '#f2f3ef'
      g.lineWidth = 3 * k
      g.beginPath()
      g.arc(c.x, c.y, (q.raio + 1.2) * k, 1.15 * Math.PI, 1.85 * Math.PI)
      g.stroke()
    }
  }

  // esfera de calibração (metálica: muito clara)
  const e = mmParaImg(FANTOMA.esferaCentroMm)
  const r = (FANTOMA.esferaDiametroMm / 2) * k
  const ge = g.createRadialGradient(e.x - r / 3, e.y - r / 3, r / 8, e.x, e.y, r)
  ge.addColorStop(0, '#ffffff')
  ge.addColorStop(1, '#d9dbd6')
  g.fillStyle = ge
  g.beginPath()
  g.arc(e.x, e.y, r, 0, Math.PI * 2)
  g.fill()

  // ruído quântico leve
  const dados = g.getImageData(0, 0, cv.width, cv.height)
  let s = 12345
  for (let i = 0; i < dados.data.length; i += 4) {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    const ru = ((s >> 16) % 17) - 8
    dados.data[i] = Math.max(0, Math.min(255, dados.data[i] + ru))
    dados.data[i + 1] = Math.max(0, Math.min(255, dados.data[i + 1] + ru))
    dados.data[i + 2] = Math.max(0, Math.min(255, dados.data[i + 2] + ru))
  }
  g.putImageData(dados, 0, 0)

  g.fillStyle = 'rgba(244,207,124,0.85)'
  g.font = `${7 * k}px system-ui`
  g.fillText('FANTOMA SINTÉTICO — sem dados de paciente', 12 * k, 20 * k)
  g.fillText('D', 12 * k, 36 * k)
  return cv
}
