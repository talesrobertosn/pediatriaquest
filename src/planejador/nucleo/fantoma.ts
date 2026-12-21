import { vec, type Vec } from './geometria'
import type { Marcos } from './plano'

/**
 * Fantoma digital de pelve AP com geometria conhecida (verdade em mm do
 * paciente). Serve para: (1) gerar uma radiografia sintética no PoC;
 * (2) testes automáticos de precisão ponta a ponta.
 *
 * Cenário: coxartrose à DIREITA (operado), centro de rotação 3 mm mais alto
 * e 2 mm mais lateral que o contralateral, membro 5 mm mais curto.
 */
export const FANTOMA = {
  magnificacao: 1.15,
  pixelDetectorMm: 0.2,
  margemMm: 30,
  larguraMm: 380,
  alturaMm: 470,
  esferaDiametroMm: 25,
  esferaCentroMm: vec(45, 300),
  lagrimaD: vec(140, 200),
  lagrimaE: vec(255, 200),
  D: {
    centro: vec(105, 180),
    raio: 23,
    eixoProximal: vec(66, 240),
    eixoDistal: vec(60, 420),
    trocanterMenor: vec(80, 250),
    meioColo: vec(87, 196),
    bordaLateral: vec(84, 158),
  },
  E: {
    centro: vec(292, 183),
    raio: 24,
    eixoProximal: vec(332, 240),
    eixoDistal: vec(337, 420),
    trocanterMenor: vec(318, 255),
    meioColo: vec(310, 199),
    bordaLateral: vec(313, 159),
  },
} as const

/** px de imagem por mm real do paciente */
export const pxPorMmReal = FANTOMA.magnificacao / FANTOMA.pixelDetectorMm
export const larguraPx = Math.round(FANTOMA.larguraMm * pxPorMmReal)
export const alturaPx = Math.round(FANTOMA.alturaMm * pxPorMmReal)

export const mmParaImg = (p: Vec): Vec => vec(p.x * pxPorMmReal, p.y * pxPorMmReal)

/** n pontos sobre um arco de círculo (graus), com ruído uniforme ±ruidoPx. */
export function pontosArco(c: Vec, r: number, n: number, de = 0, ate = 360, ruidoPx = 0, semente = 1): Vec[] {
  let s = semente
  const aleatorio = () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647 - 0.5
  }
  const pts: Vec[] = []
  for (let i = 0; i < n; i++) {
    const a = ((de + ((ate - de) * i) / (ate - de === 360 ? n : n - 1)) * Math.PI) / 180
    const rr = r + 2 * ruidoPx * aleatorio()
    pts.push(vec(c.x + rr * Math.cos(a), c.y + rr * Math.sin(a)))
  }
  return pts
}

export function bordaEsferaPx(n = 8, ruidoPx = 0): Vec[] {
  return pontosArco(mmParaImg(FANTOMA.esferaCentroMm), (FANTOMA.esferaDiametroMm / 2) * pxPorMmReal, n, 0, 360, ruidoPx, 7)
}

/** Marcos "perfeitos" do fantoma, em px da imagem. Cabeça: arco superior (o que se vê na prática). */
export function marcosDoFantoma(ruidoPx = 0): Marcos {
  const lado = (l: 'D' | 'E') => {
    const q = FANTOMA[l]
    return {
      bordaCabeca: pontosArco(mmParaImg(q.centro), q.raio * pxPorMmReal, 7, 160, 380, ruidoPx, l === 'D' ? 3 : 5),
      trocanterMenor: mmParaImg(q.trocanterMenor),
      eixoProximal: mmParaImg(q.eixoProximal),
      eixoDistal: mmParaImg(q.eixoDistal),
      meioColo: mmParaImg(q.meioColo),
      bordaLateralAcetabulo: mmParaImg(q.bordaLateral),
    }
  }
  return { lagrimaD: mmParaImg(FANTOMA.lagrimaD), lagrimaE: mmParaImg(FANTOMA.lagrimaE), D: lado('D'), E: lado('E') }
}
