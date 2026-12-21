import { ajustarCirculo, type Vec } from '../../nucleo/geometria'
import type { Lado, Plano } from '../../nucleo/plano'
import { corEtapa } from '../fraturas/coresMarcar'

export const MEDIDAS_ATQ = [
  { id: 'lagrima', titulo: 'Lágrimas', icone: 'linha' },
  { id: 'cabeca', titulo: 'Cabeça', icone: 'circulo' },
  { id: 'trocanter', titulo: 'Trocânter', icone: 'ponto' },
  { id: 'eixo', titulo: 'Eixo', icone: 'linha' },
  { id: 'colo', titulo: 'Colo', icone: 'ponto' },
  { id: 'borda', titulo: 'Teto', icone: 'ponto' },
] as const
export type MedidaAtq = typeof MEDIDAS_ATQ[number]['id']

export function etapaAtq(plano: Plano, lado: Lado, medida: MedidaAtq) {
  const i = MEDIDAS_ATQ.findIndex(e => e.id === medida)
  const m = plano.marcos, q = m[lado]
  const pts: { id: string; nome: string; p?: Vec }[] = []
  switch (medida) {
    case 'lagrima':
      pts.push({ id: 'lagrimaD', nome: 'Lágrima direita', p: m.lagrimaD }, { id: 'lagrimaE', nome: 'Lágrima esquerda', p: m.lagrimaE })
      break
    case 'cabeca':
      for (let j = 0; j < Math.max(3, q.bordaCabeca.length); ++j)
        pts.push({ id: `${lado}.bordaCabeca.${j}`, nome: `Borda da cabeça, ponto ${j + 1}`, p: q.bordaCabeca[j] })
      break
    case 'trocanter':
      pts.push({ id: `${lado}.trocanterMenor`, nome: 'Trocânter menor', p: q.trocanterMenor })
      break
    case 'eixo':
      pts.push({ id: `${lado}.eixoProximal`, nome: 'Centro do canal, proximal', p: q.eixoProximal }, { id: `${lado}.eixoDistal`, nome: 'Centro do canal, distal', p: q.eixoDistal })
      break
    case 'colo':
      pts.push({ id: `${lado}.meioColo`, nome: 'Meio do colo', p: q.meioColo })
      break
    case 'borda':
      pts.push({ id: `${lado}.bordaLateralAcetabulo`, nome: 'Borda lateral do acetábulo', p: q.bordaLateralAcetabulo })
  }
  return { i, ...MEDIDAS_ATQ[i], cor: corEtapa(i), pts }
}

export function desenharEtapaAtq(ctx: CanvasRenderingContext2D, etapa: ReturnType<typeof etapaAtq>, z: number) {
  const { pts, cor } = etapa
  ctx.save()
  ctx.strokeStyle = cor
  ctx.lineWidth = 2.4 / z
  ctx.beginPath()
  if (pts.length === 2 && pts[0].p && pts[1].p) {
    ctx.moveTo(pts[0].p.x, pts[0].p.y)
    ctx.lineTo(pts[1].p.x, pts[1].p.y)
  } else if (etapa.id === 'cabeca' && pts.every(pt => pt.p)) {
    try {
      const c = ajustarCirculo(pts.map(pt => pt.p!))
      ctx.arc(c.centro.x, c.centro.y, c.raio, 0, 2 * Math.PI)
    } catch { /* Pontos colineares. Deixar as alças para correção. */ }
  }
  ctx.stroke()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `bold ${12 / z}px system-ui`
  pts.forEach(({ p }, j) => {
    if (!p) return
    ctx.fillStyle = '#0b1a22'
    ctx.beginPath()
    ctx.arc(p.x, p.y, 10 / z, 0, 2 * Math.PI)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = cor
    ctx.fillText(String(j + 1), p.x, p.y)
  })
  ctx.restore()
}
