/**
 * Colo do fêmur: funções puras de medida (sem interface), definidas só pelos pontos marcados.
 *
 * Convenções: pontos em px da imagem (y para baixo); distâncias saem em mm quando recebem `mmPorPx`; ângulos
 * em graus. Entrada degenerada (pontos coincidentes, eixo de comprimento zero, círculo impossível) devolve
 * NaN ou null, nunca lança.
 *
 * Especificação: coordenacao/ESPECIFICACOES/colo-do-femur.md, seção 5.
 * Nenhum valor clínico de referência é decisão aqui: ver REFERENCIAS_COLO_FEMUR (todos "conferir com o Tales").
 * Os limites de `grupoPauwels` são provisórios, só para mostrar o critério; o usuário confirma o grupo.
 */
import { ajustarCirculo, anguloEntre, anguloEntreRetas, cruz, dist, norma, ponto, sub, type Vec } from './geometria'

/**
 * Valores de referência citados na especificação. NÃO são limites de decisão: o app só os mostra ao lado
 * da medida, com a fonte e o selo "conferir". Referência: conferir com o Tales.
 */
export const REFERENCIAS_COLO_FEMUR = {
  gardenApGraus: {
    valor: 160,
    faixa: null,
    fonte: 'Garden 1971, J Bone Joint Surg Br 53-B(2):183-197 (volume e páginas a conferir); faixa 155 a 180 só em fonte secundária',
    revisado: false,
  },
  gardenPerfilGraus: {
    valor: 180,
    faixa: null,
    fonte: 'Garden 1971, J Bone Joint Surg Br 53-B(2):183-197 (volume e páginas a conferir)',
    revisado: false,
  },
  pauwelsGraus: {
    valor: null,
    faixa: [30, 50],
    fonte: 'Pauwels 1935 (grupos I menor que 30, II de 30 a 50, III maior que 50); Bartoníček 2001, J Orthop Trauma 15(5):358-360 (limites exatos a conferir)',
    revisado: false,
  },
  tiltPosteriorPalmGraus: {
    valor: 20,
    faixa: null,
    fonte: 'Palm 2009, Acta Orthop 80(3):303-307 (reoperação em 1 ano: 12/88 abaixo de 20°, 14/25 com 20° ou mais, fig. 2)',
    revisado: false,
  },
  offsetFemoral: {
    valor: null,
    faixa: null,
    fonte: 'Sem fonte confirmada para limiar de encurtamento do colo',
    revisado: false,
  },
  canulados: {
    valor: null,
    faixa: null,
    fonte: 'Rockwood and Green, capítulo de colo do fêmur (página a conferir); AO Surgery Reference 31B; Lindequist 1995, J Orthop Trauma 9(3):215-221 (não confirmado). Limiar de distância à cortical sem fonte',
    revisado: false,
  },
} as const

const NAO_NUM = Number.NaN

/** Vetor unitário ou null se o comprimento é zero ou não finito. */
function unitario(v: Vec): Vec | null {
  const n = norma(v)
  if (!(n > 0) || !Number.isFinite(n)) return null
  return { x: v.x / n, y: v.y / n }
}

/** Ângulo entre dois vetores (graus, 0..180) ou NaN se algum tem comprimento zero. */
function anguloSeguro(a: Vec, b: Vec): number {
  if (!(norma(a) > 0) || !(norma(b) > 0)) return NAO_NUM
  return anguloEntre(a, b)
}

/** Distância não negativa do ponto à reta a-b, em px; NaN se a reta é degenerada. */
function distanciaAReta(p: Vec, a: Vec, b: Vec): number {
  const u = unitario(sub(b, a))
  if (!u) return NAO_NUM
  return Math.abs(cruz(u, sub(p, a)))
}

/** Índice de alinhamento de Garden na AP: trabéculas da cabeça (base para ponta) contra a cortical medial da diáfise. Graus. */
export function indiceGardenAp(trabBase: Vec, trabCabeca: Vec, corticalProximal: Vec, corticalDistal: Vec): number {
  return anguloSeguro(sub(trabCabeca, trabBase), sub(corticalDistal, corticalProximal))
}

/** Índice de alinhamento de Garden no perfil: 180 menos o ângulo entre o eixo do colo e o da cabeça. Graus. */
export function indiceGardenPerfil(colo1: Vec, colo2: Vec, cabeca1: Vec, cabeca2: Vec): number {
  return 180 - anguloSeguro(sub(colo2, colo1), sub(cabeca2, cabeca1))
}

export type ReferenciaPauwels = 'perpendicularDiafise' | 'horizontal'

/**
 * Ângulo de Pauwels, 0..90. `refA`-`refB` são 2 pontos da diáfise (tipo `perpendicularDiafise`: o traço contra a
 * perpendicular à diáfise) ou 2 pontos da horizontal (tipo `horizontal`). O app mostra qual convenção usou.
 */
export function anguloPauwels(tracoA: Vec, tracoB: Vec, refA: Vec, refB: Vec, tipo: ReferenciaPauwels): number {
  const traco = sub(tracoB, tracoA)
  const ref = sub(refB, refA)
  if (!(norma(traco) > 0) || !(norma(ref) > 0)) return NAO_NUM
  const a = anguloEntreRetas(traco, ref)
  return tipo === 'perpendicularDiafise' ? 90 - a : a
}

/** Grupo de Pauwels só como critério mostrado (o usuário confirma). Limites provisórios 30 e 50, a conferir. null se NaN. */
export function grupoPauwels(anguloGraus: number): 'I' | 'II' | 'III' | null {
  if (!Number.isFinite(anguloGraus)) return null
  if (anguloGraus < 30) return 'I'
  if (anguloGraus <= 50) return 'II'
  return 'III'
}

/**
 * Tilt posterior de Palm (perfil). A linha média do colo (MCL) passa pelos pontos médios dos `cortes` (2 ou mais);
 * `pontoMcl` é onde ela sai do círculo da cabeça (lado do colo); tilt = ângulo entre centro-ponto e o prolongamento
 * da MCL, positivo se o centro fica do lado posterior. null com menos de 3 pontos na cabeça, menos de 2 cortes,
 * pontos colineares, MCL degenerada ou que não cruza o círculo. Palm 2009, fig. 1, usa 3 cortes.
 */
export function tiltPosteriorPalm(
  contornoCabeca: Vec[],
  cortes: { anterior: Vec; posterior: Vec }[],
): { tiltGraus: number; centro: Vec; raio: number; pontoMcl: Vec; eixoDistal: Vec } | null {
  if (contornoCabeca.length < 3 || cortes.length < 2) return null
  let circ
  try {
    circ = ajustarCirculo(contornoCabeca)
  } catch {
    return null
  }
  const { centro, raio } = circ
  if (!(raio > 0) || !Number.isFinite(raio) || !Number.isFinite(centro.x) || !Number.isFinite(centro.y)) return null
  const medios = cortes.map((c) => ({ x: (c.anterior.x + c.posterior.x) / 2, y: (c.anterior.y + c.posterior.y) / 2 }))
  const n = medios.length
  const m = { x: medios.reduce((s, p) => s + p.x, 0) / n, y: medios.reduce((s, p) => s + p.y, 0) / n }
  let sxx = 0
  let syy = 0
  let sxy = 0
  for (const p of medios) {
    sxx += (p.x - m.x) ** 2
    syy += (p.y - m.y) ** 2
    sxy += (p.x - m.x) * (p.y - m.y)
  }
  if (!(sxx + syy > 1e-12)) return null
  const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy)
  let d: Vec = { x: Math.cos(ang), y: Math.sin(ang) }
  const paraColo = ponto(d, sub(m, centro))
  if (!(Math.abs(paraColo) > 1e-12)) return null
  if (paraColo < 0) d = { x: -d.x, y: -d.y }
  const w = sub(m, centro)
  const b = ponto(w, d)
  const disc = b * b - (ponto(w, w) - raio * raio)
  if (!(disc >= 0)) return null
  const t = -b + Math.sqrt(disc)
  const pontoMcl: Vec = { x: m.x + d.x * t, y: m.y + d.y * t }
  const aoCentro = sub(centro, pontoMcl)
  const tiltAbs = anguloSeguro(aoCentro, { x: -d.x, y: -d.y })
  if (!Number.isFinite(tiltAbs)) return null
  const post = { x: 0, y: 0 }
  for (const c of cortes) {
    post.x += c.posterior.x - c.anterior.x
    post.y += c.posterior.y - c.anterior.y
  }
  const perp = { x: post.x - ponto(post, d) * d.x, y: post.y - ponto(post, d) * d.y }
  if (!(norma(perp) > 1e-12)) return null
  // Uma única troca A/P pode ser mascarada pelas demais cordas. Não atribuir sinal nesse caso.
  if (cortes.some(c => !(ponto(sub(c.posterior, c.anterior), perp) > 0))) return null
  const lado = ponto(aoCentro, perp)
  const tiltGraus = lado > 1e-12 ? tiltAbs : lado < -1e-12 ? -tiltAbs : 0
  const comprimento = Math.max(...medios.map(meio => ponto(d, sub(meio, pontoMcl))))
  const eixoDistal = { x: pontoMcl.x + comprimento * d.x, y: pontoMcl.y + comprimento * d.y }
  return { tiltGraus, centro, raio, pontoMcl, eixoDistal }
}

/** Parafuso canulado: entrada na cortical lateral e ponta. */
export interface Parafuso {
  entrada: Vec
  ponta: Vec
}

/**
 * Posição de parafusos canulados (planejados ou pós-operatórios). Campos opcionais só saem se os dados vieram.
 * - `paralelismoMaxGraus`: maior ângulo entre os eixos (NaN com menos de 2 parafusos ou algum de comprimento zero).
 * - `espacamentoMm`: pares (0,1), (0,2), (1,2)...; distância entre as entradas medida perpendicular à direção média.
 * - `eixoCorticalMm` e `bordaCorticalMm`: do parafuso `indiceReferencia` (padrão 0) à reta `corticalRef`; menor
 *   distância entre entrada e ponta; a borda desconta metade do `diametroMm`.
 * - `pontaSubcondralMm`: raio menos a distância da ponta ao centro (negativo = além do contorno).
 * - `entradaAbaixoTrocanterMenorMm`: ao longo da diáfise, do trocânter menor à entrada do parafuso `indiceReferencia`
 *   (padrão: o mais distal); positivo = distal.
 */
export function avaliarCanulados(e: {
  parafusos: Parafuso[]
  mmPorPx: number
  diametroMm?: number
  corticalRef?: [Vec, Vec]
  indiceReferencia?: number
  cabeca?: { centro: Vec; raio: number }
  diafAlta?: Vec
  diafBaixa?: Vec
  trocanterMenor?: Vec
}): {
  paralelismoMaxGraus: number
  espacamentoMm: number[]
  eixoCorticalMm?: number
  bordaCorticalMm?: number
  pontaSubcondralMm?: number[]
  entradaAbaixoTrocanterMenorMm?: number
} {
  const mm = e.mmPorPx
  const ps = e.parafusos
  const dirs = ps.map((p) => unitario(sub(p.ponta, p.entrada)))

  let paralelismoMaxGraus = NAO_NUM
  if (ps.length >= 2 && dirs.every((d) => d !== null)) {
    paralelismoMaxGraus = 0
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        paralelismoMaxGraus = Math.max(paralelismoMaxGraus, anguloEntre(dirs[i] as Vec, dirs[j] as Vec))
      }
    }
  }

  const espacamentoMm: number[] = []
  let medio: Vec | null = null
  if (dirs.length > 0 && dirs.every((d) => d !== null)) {
    const soma = dirs.reduce((s, d) => ({ x: s.x + (d as Vec).x, y: s.y + (d as Vec).y }), { x: 0, y: 0 })
    medio = unitario(soma)
  }
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      espacamentoMm.push(medio ? Math.abs(cruz(medio, sub(ps[j].entrada, ps[i].entrada))) * mm : NAO_NUM)
    }
  }

  const saida: ReturnType<typeof avaliarCanulados> = { paralelismoMaxGraus, espacamentoMm }

  if (e.corticalRef && ps.length > 0) {
    const p = ps[e.indiceReferencia ?? 0]
    if (p) {
      const d1 = distanciaAReta(p.entrada, e.corticalRef[0], e.corticalRef[1])
      const d2 = distanciaAReta(p.ponta, e.corticalRef[0], e.corticalRef[1])
      const eixo = Math.min(d1, d2) * mm
      saida.eixoCorticalMm = eixo
      if (e.diametroMm !== undefined) saida.bordaCorticalMm = eixo - e.diametroMm / 2
    }
  }

  if (e.cabeca) {
    const { centro, raio } = e.cabeca
    saida.pontaSubcondralMm = ps.map((p) => (raio - dist(p.ponta, centro)) * mm)
  }

  if (e.diafAlta && e.diafBaixa && e.trocanterMenor && ps.length > 0) {
    const u = unitario(sub(e.diafBaixa, e.diafAlta))
    if (!u) {
      saida.entradaAbaixoTrocanterMenorMm = NAO_NUM
    } else {
      let p: Parafuso | undefined
      if (e.indiceReferencia !== undefined) p = ps[e.indiceReferencia]
      else p = ps.reduce((a, b) => (ponto(b.entrada, u) > ponto(a.entrada, u) ? b : a))
      if (p) saida.entradaAbaixoTrocanterMenorMm = ponto(sub(p.entrada, e.trocanterMenor), u) * mm
    }
  }

  return saida
}

/** Offset femoral com sinal: distância do centro da cabeça ao eixo da diáfise (alta para baixa), em mm. NaN se o eixo é degenerado. */
export function offsetFemoral(centroCabeca: Vec, diafAlta: Vec, diafBaixa: Vec, mmPorPx: number): number {
  const u = unitario(sub(diafBaixa, diafAlta))
  if (!u) return NAO_NUM
  return cruz(u, sub(centroCabeca, diafAlta)) * mmPorPx
}

/**
 * A entrada do parafuso inferior contra o trocânter menor, por extenso (AB-15): "x mm abaixo" ou "x mm acima"
 * (`mm` positivo = distal, como `entradaAbaixoTrocanterMenorMm`). A técnica pede não começar abaixo do trocânter
 * menor (Campbell 15ª, técnica 60.1, p. 2654 a 2655, a conferir): `abaixo` vira alerta.
 */
export function entradaTrocanterMenorTexto(mm: number): { texto: string; abaixo: boolean } {
  if (!Number.isFinite(mm)) return { texto: '—', abaixo: false }
  const v = Math.abs(mm).toFixed(1).replace('.', ',')
  if (Math.abs(mm) < 0.05) return { texto: 'na altura do trocânter menor', abaixo: false }
  return mm > 0 ? { texto: `${v} mm abaixo do trocânter menor`, abaixo: true } : { texto: `${v} mm acima do trocânter menor`, abaixo: false }
}

/** Montagem dos canulados no colo (AB-15): três em triângulo invertido; na AP, o inferior e o par superior sobreposto. */
export const MONTAGEM_CANULADOS = {
  n: 3,
  texto: '3 canulados em triângulo invertido: 1 inferior, junto ao calcar, e 2 superiores (anterior e posterior), que se sobrepõem na AP',
  fonte: 'Campbell 15ª ed., cap. 60, técnica 60.1, p. 2654 a 2655 (a conferir)',
} as const
