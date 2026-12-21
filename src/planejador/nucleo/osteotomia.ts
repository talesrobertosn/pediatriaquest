/**
 * Osteotomias e correção de deformidade em 2D (plano coronal).
 *
 * Modelo: a osteotomia divide o osso em dois segmentos rígidos; o segmento
 * distal gira em torno do eixo de correção (ACA, "angulation correction axis";
 * na osteotomia em cunha, a dobradiça/hinge). Nada muda de tamanho.
 *
 * - Miniaci (HTO): o tornozelo gira em torno da dobradiça até que o novo eixo
 *   mecânico (quadril → tornozelo girado) passe pelo ponto-alvo escolhido no
 *   planalto. O alvo é parâmetro do usuário (Fujisawa é só uma opção).
 * - Altura da cunha: corda entre as duas bordas da osteotomia no córtex de
 *   entrada, h = 2·L·sen(θ/2), onde L é o comprimento da osteotomia
 *   (córtex de entrada → dobradiça). A aproximação L·tan θ fica registrada para
 *   comparação e não é usada no resultado.
 * - CORA: interseção do eixo do segmento proximal com o do distal; magnitude =
 *   ângulo entre eles. Regras de Paley: osteotomia e ACA no CORA → corrige sem
 *   translação (regra 1); ACA no CORA e osteotomia em outro nível → angula e
 *   translada (regra 2); ACA fora do CORA → cria translação (regra 3).
 */
import type { MarcosMembro } from './membro'
import { wblPct } from './membro'
import { cruz, dist, esc, girar, graus, intersecao, ponto, radianos, soma, sub, unit, type Vec } from './geometria'

/** Gira `p` em torno de `c` por `graus` (positivo = horário na tela, y para baixo). */
export function girarEmTorno(p: Vec, c: Vec, g: number): Vec {
  return soma(c, girar(sub(p, c), radianos(g)))
}

/** Ângulo orientado de a para b em graus, (−180, 180], positivo = horário na tela. */
export function anguloOrientado(a: Vec, b: Vec): number {
  return graus(Math.atan2(cruz(a, b), ponto(a, b)))
}

/** Ponto na linha do planalto a uma fração (0 = borda medial, 1 = lateral). */
export function pontoNoPlanalto(medial: Vec, lateral: Vec, fracao: number): Vec {
  return soma(medial, esc(sub(lateral, medial), fracao))
}

export interface ResultadoMiniaci {
  /** Ângulo de correção (graus, sempre positivo) e sentido da rotação na tela. */
  anguloGraus: number
  sentido: 1 | -1
  tornozeloNovo: Vec
}

/**
 * Construção de Miniaci: interseção da reta quadril→alvo com o círculo de
 * centro na dobradiça e raio dobradiça→tornozelo; escolhe a solução mais
 * próxima do tornozelo atual (a outra é a rotação de ~180°).
 */
export function miniaci(quadril: Vec, tornozelo: Vec, dobradica: Vec, alvo: Vec): ResultadoMiniaci {
  const r = dist(dobradica, tornozelo)
  const d = unit(sub(alvo, quadril))
  const f = sub(quadril, dobradica)
  const b = 2 * ponto(f, d)
  const c = ponto(f, f) - r * r
  const disc = b * b - 4 * c
  if (disc < 0) throw new Error('O eixo desejado não alcança o círculo do tornozelo (dobradiça mal posicionada)')
  const ts = [(-b + Math.sqrt(disc)) / 2, (-b - Math.sqrt(disc)) / 2]
  const candidatos = ts.map((t) => soma(quadril, esc(d, t)))
  const novo = candidatos.sort((p, q) => dist(p, tornozelo) - dist(q, tornozelo))[0]
  const ang = anguloOrientado(sub(tornozelo, dobradica), sub(novo, dobradica))
  return { anguloGraus: Math.abs(ang), sentido: ang >= 0 ? 1 : -1, tornozeloNovo: novo }
}

export interface Cunha {
  comprimentoOsteotomiaPx: number
  alturaPx: number
  alturaTanPx: number
}

/** Altura da cunha no córtex de entrada para um ângulo θ. */
export function alturaCunha(entrada: Vec, dobradica: Vec, anguloGraus: number): Cunha {
  const L = dist(entrada, dobradica)
  const t = radianos(anguloGraus)
  return { comprimentoOsteotomiaPx: L, alturaPx: 2 * L * Math.sin(t / 2), alturaTanPx: L * Math.tan(t) }
}

export interface Cora {
  ponto: Vec
  magnitudeGraus: number
}

/** CORA pela interseção dos eixos proximal (p1→p2) e distal (d1→d2). */
export function cora(p1: Vec, p2: Vec, d1: Vec, d2: Vec): Cora | null {
  const u = sub(p2, p1)
  const v = sub(d2, d1)
  const x = intersecao(p1, u, d1, v)
  if (!x) return null
  return { ponto: x, magnitudeGraus: Math.abs(anguloOrientado(u, v)) }
}

/**
 * Translação produzida no nível da osteotomia quando o segmento distal gira
 * `g` graus em torno do ACA: deslocamento do ponto da osteotomia (centro do osso
 * naquele nível). Zero se o ACA coincide com o ponto (regra 1).
 */
export function translacaoNaOsteotomia(pontoOsteotomia: Vec, aca: Vec, g: number): Vec {
  return sub(girarEmTorno(pontoOsteotomia, aca, g), pontoOsteotomia)
}

/** Aplica a rotação do segmento distal a uma lista de pontos (marcos distais). */
export function moverSegmentoDistal(pontos: Vec[], aca: Vec, g: number): Vec[] {
  return pontos.map((p) => girarEmTorno(p, aca, g))
}

// ------------------------------------------------------------------ correção geral pela linha de carga

export type NivelOsteotomia = 'tibia' | 'femur'

export interface CorrecaoAlvo {
  /** Rotação aplicada ao segmento distal (graus; sinal na convenção de girarEmTorno). */
  rotacaoGraus: number
  anguloGraus: number
  marcos: MarcosMembro
  wblPct: number
}

/**
 * Gira o segmento distal à osteotomia em torno da dobradiça até que a linha de carga
 * cruze o planalto na fração pedida (0 = borda medial, 1 = lateral).
 * - Tíbia (HTO): só o tornozelo se move; planalto fica parado (Miniaci clássico).
 * - Fêmur distal (DFO): joelho inteiro (côndilos, planalto, centros) e tornozelo se movem,
 *   então o alvo no planalto se move junto; o Miniaci de alvo fixo não serve e a raiz é
 *   achada numericamente (varredura + bissecção, tolerância 1e-9 °).
 */
export function corrigirPorLinhaDeCarga(m: MarcosMembro, dobradica: Vec, fracaoAlvo: number, nivel: NivelOsteotomia): CorrecaoAlvo {
  const aplicar = (g: number): MarcosMembro => {
    const R = (p: Vec) => girarEmTorno(p, dobradica, g)
    if (nivel === 'tibia') return { ...m, tornozelo: R(m.tornozelo) }
    return {
      ...m,
      joelhoFemur: R(m.joelhoFemur), joelhoTibia: m.joelhoTibia ? R(m.joelhoTibia) : undefined,
      condiloMedial: R(m.condiloMedial), condiloLateral: R(m.condiloLateral),
      planaltoMedial: R(m.planaltoMedial), planaltoLateral: R(m.planaltoLateral), tornozelo: R(m.tornozelo),
    }
  }
  const f = (g: number) => wblPct(aplicar(g)) / 100 - fracaoAlvo
  // varre de dentro para fora para achar a menor rotação que resolve
  let a = 0, fa = f(0)
  if (Math.abs(fa) < 1e-12) return { rotacaoGraus: 0, anguloGraus: 0, marcos: m, wblPct: fracaoAlvo * 100 }
  let achou: [number, number] | null = null
  for (let k = 1; k <= 400 && !achou; k++) {
    for (const s of [1, -1]) {
      const g0 = s * (k - 1) * 0.1, g1 = s * k * 0.1
      const f0 = f(g0), f1v = f(g1)
      if (Number.isFinite(f0) && Number.isFinite(f1v) && f0 * f1v <= 0) { achou = [g0, g1]; break }
    }
  }
  if (!achou) throw new Error('Nenhuma rotação até 40° leva a linha de carga ao alvo')
  ;[a] = achou
  let b = achou[1]
  fa = f(a)
  for (let i = 0; i < 200 && Math.abs(b - a) > 1e-9; i++) {
    const c = (a + b) / 2, fc = f(c)
    if (fa * fc <= 0) b = c; else { a = c; fa = fc }
  }
  const g = (a + b) / 2
  const marcos = aplicar(g)
  return { rotacaoGraus: g, anguloGraus: Math.abs(g), marcos, wblPct: wblPct(marcos) }
}

// ------------------------------------------------------------------ segmento distal sobre a imagem real

export interface CaixaImagem { xMin: number; xMax: number; yMax: number }

/**
 * Contorno do segmento distal de uma osteotomia em cunha, para recortar a própria radiografia:
 * da borda da caixa, pela linha de osteotomia (entrada → dobradiça, prolongada para o lado da entrada),
 * até a dobradiça; dali, horizontal até o outro lado da caixa; depois o fundo. Tudo abaixo disso gira
 * junto; o resto da imagem fica parado. A caixa limita o recorte ao membro operado.
 */
export function contornoSegmentoDistal(entrada: Vec, dobradica: Vec, caixa: CaixaImagem): Vec[] {
  const dx = dobradica.x - entrada.x
  if (Math.abs(dx) < 1e-9) throw new Error('A linha de osteotomia não pode ser vertical')
  const paraLado = Math.sign(dx)
  const xEntrada = paraLado > 0 ? caixa.xMin : caixa.xMax
  const xLado = paraLado > 0 ? caixa.xMax : caixa.xMin
  const yEntrada = Math.min(caixa.yMax, entrada.y + ((xEntrada - entrada.x) * (dobradica.y - entrada.y)) / dx)
  return [
    { x: xEntrada, y: yEntrada }, dobradica, { x: xLado, y: dobradica.y },
    { x: xLado, y: caixa.yMax }, { x: xEntrada, y: caixa.yMax },
  ]
}

/**
 * Limites que BLOQUEIAM o plano da osteotomia tibial alta (auditoria AB-01, 15/12/2026).
 * - Correção acima de 20°: contraindicação citada no laudo do joelho (Campbell 15ª, osteotomia proximal da tíbia,
 *   p. 499, PDF 604, a conferir).
 * - mMPTA final acima de 95°: cenário de simulação de Feucht, tabelas 4–5. O bloqueio é uma regra do
 *   modelo, sem fonte. O valor isolado não define a técnica.
 */
export const HTO_CORRECAO_MAX_GRAUS = 20
export const HTO_MPTA_MAX_GRAUS = 95

export interface BloqueioHto { bloqueado: boolean; motivos: string[] }

export function bloqueioHto(correcaoGraus: number, mMPTADepois: number): BloqueioHto {
  const motivos: string[] = []
  const f = (v: number) => v.toFixed(1).replace('.', ',')
  if (!Number.isFinite(correcaoGraus) || !Number.isFinite(mMPTADepois)) return { bloqueado: true, motivos: ['correção não calculada'] }
  if (correcaoGraus > HTO_CORRECAO_MAX_GRAUS) motivos.push(`correção de ${f(correcaoGraus)}°, acima de ${HTO_CORRECAO_MAX_GRAUS}° (contraindicação citada no Campbell 15ª, p. 499)`)
  if (mMPTADepois > HTO_MPTA_MAX_GRAUS) motivos.push(`mMPTA final de ${f(mMPTADepois)}°, acima de ${HTO_MPTA_MAX_GRAUS}° no cenário de Feucht, tabelas 4 e 5 (bloqueio por regra do modelo, sem fonte · conferir)`)
  return { bloqueado: motivos.length > 0, motivos }
}
