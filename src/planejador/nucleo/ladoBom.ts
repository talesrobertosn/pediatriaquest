/**
 * "Planeja-se do LADO BOM" (Tales, 14/12/2026): quando o outro lado aparece na imagem (pelve AP, membros inferiores,
 * os dois punhos), o planejar sozinho faz o molde no lado são e transfere (espelhado) para o fraturado: ângulo
 * colo-diáfise e implante de 125, 130 ou 135°, comprimento do elemento cefálico, offset e, no punho, inclinação e
 * altura do rádio. Na mesma imagem a escala é a mesma, então medir no lado são e espelhar é medir lá em mm e usar aqui.
 * A posição reduzida do lado fraturado vira RESERVA, quando o outro lado não aparece ou está cortado.
 *
 * Funções puras, sem tela; reusam as medidas do núcleo (femurProximal) sem mudar nenhuma fórmula.
 * Documentação: docs/planejador/PLANEJAR-SOZINHO.md.
 */
import { cruz, dist, esc, intersecao, medio, ponto, soma, sub, unit, type Vec } from './geometria'
import { anguloColoDiafise } from './femurProximal'
import { direcaoCefalica, type Escolha } from './autoImplante'

/** Fonte da regra (achada no Skeletal Trauma; o Campbell 15 local não traz a frase). */
export const FONTE_LADO_BOM = 'Skeletal Trauma (Browner), cap. 3, técnica do SIGN Hip Construct, p. 67 (pág. PDF 94): o molde do quadril não afetado define o comprimento e o ângulo dos parafusos de compressão e o comprimento da haste; Rockwood and Green 10ª ed., subtrocantérica (pág. PDF 2739; o PDF não traz o número impresso): o quadril não afetado na AP da pelve serve de molde para o ângulo colo-diáfise; Skeletal Trauma, fêmur (pág. PDF 1956): radiografias do quadril e do fêmur do outro lado ajudam a definir comprimento, canal e curvatura'

export type EstadoLadoBom = 'ok' | 'ausente' | 'cortado'

/** Texto curto para a tela quando o plano cai na reserva. */
export function avisoReserva(estado: EstadoLadoBom, oQue = 'o outro lado'): string | null {
  if (estado === 'ok') return null
  return estado === 'cortado'
    ? `${oQue[0].toUpperCase()}${oQue.slice(1)} está cortado na imagem: o molde vai na posição reduzida do lado fraturado (reserva). Confira.`
    : `${oQue[0].toUpperCase()}${oQue.slice(1)} não está marcado: o molde vai na posição reduzida do lado fraturado (reserva). Confira.`
}

/**
 * O lado são pode ser usado? 'ausente' se falta algum marco; 'cortado' se algum cai fora da imagem ou na margem
 * (`margem` em fração do menor lado: o osso que encosta na borda costuma estar cortado).
 */
export function ladoBomNaImagem(pts: (Vec | undefined)[], largura?: number, altura?: number, margem = 0.01): EstadoLadoBom {
  if (!pts.length || pts.some((q) => !q || !Number.isFinite(q.x) || !Number.isFinite(q.y))) return 'ausente'
  if (!largura || !altura) return 'ok'
  const m = Math.min(largura, altura) * margem
  return pts.every((q) => q!.x >= m && q!.y >= m && q!.x <= largura - m && q!.y <= altura - m) ? 'ok' : 'cortado'
}

/* ---------------- quadril: o fêmur do lado são ---------------- */

export interface MarcosFemurSao { cabecaCA: Vec; cabecaCB: Vec; coloCA: Vec; coloCB: Vec; diafCA: Vec; diafCB: Vec }

export interface FemurSao {
  centro: Vec
  raio: number
  /** eixo da diáfise, para distal */
  dDiaf: Vec
  ccdGraus: number
  /** offset femoral: do centro da cabeça ao eixo da diáfise, na perpendicular (mm) */
  offsetMm: number
  diametroCabecaMm: number
}

/** Distância (px) do ponto à reta a→b, na perpendicular. */
function distReta(q: Vec, a: Vec, b: Vec): number {
  const d = unit(sub(b, a))
  return Math.abs(cruz(d, sub(q, a)))
}

/** Offset femoral (mm): do centro da cabeça à reta da diáfise. A mesma conta nos dois lados. */
export function offsetFemoralMm(centro: Vec, diafA: Vec, diafB: Vec, mmPorPx: number): number {
  return distReta(centro, diafA, diafB) * mmPorPx
}

export function medirFemurSao(m: MarcosFemurSao, mmPorPx: number): FemurSao {
  const centro = medio(m.cabecaCA, m.cabecaCB), raio = dist(m.cabecaCA, m.cabecaCB) / 2
  return {
    centro, raio, dDiaf: unit(sub(m.diafCB, m.diafCA)),
    ccdGraus: anguloColoDiafise(centro, medio(m.coloCA, m.coloCB), m.diafCA, m.diafCB),
    offsetMm: offsetFemoralMm(centro, m.diafCA, m.diafCB, mmPorPx),
    diametroCabecaMm: 2 * raio * mmPorPx,
  }
}

/**
 * O elemento cefálico desenhado no lado são: pelo centro da cabeça (centro-centro), no ângulo do implante contra a
 * diáfise, ponta a `pontaApiceMm` do contorno. A cortical lateral do lado são não é marcada: vai a reta paralela à
 * diáfise na mesma distância do eixo que a cortical lateral marcada no lado fraturado (espelhada). Devolve a entrada
 * na cortical, a ponta e o comprimento.
 */
export function cefalicoNoLadoSao(s: FemurSao, eixo: { a: Vec; b: Vec }, anguloGraus: number, corticalLateralMm: number, pontaApiceMm: number, mmPorPx: number) {
  const px = (mm: number) => mm / mmPorPx
  // a cortical lateral fica do lado oposto ao da cabeça, à distância do eixo medida no lado fraturado
  const n = { x: -s.dDiaf.y, y: s.dDiaf.x }
  const paraCabeca = ponto(sub(s.centro, eixo.a), n) >= 0 ? n : esc(n, -1)
  const pLat = soma(eixo.a, esc(paraCabeca, -px(corticalLateralMm)))
  const w = direcaoCefalica(s.dDiaf, s.centro, pLat, anguloGraus)
  const ponta = soma(s.centro, esc(w, s.raio - px(pontaApiceMm)))
  const lateral = intersecao(s.centro, w, pLat, s.dDiaf)
  return { ponta, lateral, direcao: w, comprimentoMm: lateral ? dist(lateral, ponta) * mmPorPx : Number.NaN }
}

/** Uma linha do cartão "Por que este tamanho" dizendo de onde veio o molde. */
export function escolhaMolde(estado: EstadoLadoBom): Escolha {
  return estado === 'ok'
    ? { rot: 'Molde', valor: 'medido no lado são (espelhado)', fonte: FONTE_LADO_BOM,
      regra: 'geralmente se planeja do lado bom (Tales): o molde é feito no lado são e transferido para o fraturado; na mesma imagem a escala é a mesma' }
    : { rot: 'Molde', valor: 'reserva: lado fraturado reduzido', fonte: FONTE_LADO_BOM,
      regra: `o outro lado ${estado === 'cortado' ? 'está cortado na imagem' : 'não está marcado'}: o molde vai na posição reduzida do próprio lado fraturado` }
}

/** O ângulo do catálogo mais próximo do colo-diáfise do lado são (Tales: "o mais próximo"); no empate, o maior. */
export function anguloMaisProximo(alvo: number, catalogo: readonly number[]): number {
  if (!Number.isFinite(alvo) || !catalogo.length) return catalogo[0] ?? Number.NaN
  return [...catalogo].sort((a, b) => Math.abs(a - alvo) - Math.abs(b - alvo) || b - a)[0]
}

/**
 * Leva um ponto do lado fraturado ao lado são, espelhado: mesma distância ao longo do eixo da diáfise (a partir do
 * ponto alto) e mesma distância perpendicular, do lado oposto ao da cabeça se lá estava oposto. Para marcos que faltam
 * no lado são (ex.: a ponta do trocânter), sem fonte: conferir.
 */
export function espelharParaSao(q: Vec, eixo: { a: Vec; b: Vec; centro: Vec }, eixoSao: { a: Vec; b: Vec; centro: Vec }): Vec {
  const base = (e: { a: Vec; b: Vec; centro: Vec }) => {
    const d = unit(sub(e.b, e.a)), n0 = { x: -d.y, y: d.x }
    return { d, n: ponto(sub(e.centro, e.a), n0) >= 0 ? n0 : esc(n0, -1) }
  }
  const f = base(eixo), s = base(eixoSao), w = sub(q, eixo.a)
  return soma(eixoSao.a, soma(esc(s.d, ponto(w, f.d)), esc(s.n, ponto(w, f.n))))
}

/**
 * O molde do lado são como UM bloco rígido no lado fraturado: espelhado na perpendicular à reta entre as duas cabeças
 * (corrige a pelve inclinada) e ancorado pelo centro da cabeça reduzida. Vale para todo ponto do molde (haste,
 * elemento cefálico, bloqueio, eixo da diáfise): o desenho fecha igual ao do lado são.
 */
export function espelharNoReduzido(q: Vec, centroSao: Vec, centroFraturado: Vec, centroReduzido: Vec): Vec {
  const u = unit(sub(centroFraturado, centroSao)), v = sub(q, centroSao)
  return soma(centroReduzido, sub(v, esc(u, 2 * ponto(v, u))))
}

/**
 * Quanto a diáfise de hoje precisa ir até o eixo reduzido (o do lado são espelhado), na perpendicular, medido no ponto
 * meio da diáfise marcada. mm com sinal: + = medial (para o lado da cabeça).
 */
export function desvioDiafiseMm(diafA: Vec, diafB: Vec, eixoA: Vec, eixoB: Vec, centroCabeca: Vec, mmPorPx: number): number {
  const d = unit(sub(eixoB, eixoA))
  const meio = medio(diafA, diafB)
  const proj = soma(eixoA, esc(d, ponto(sub(meio, eixoA), d)))
  const mov = sub(proj, meio), n0 = { x: -d.y, y: d.x }
  const medial = ponto(sub(centroCabeca, eixoA), n0) >= 0 ? n0 : esc(n0, -1)
  return ponto(mov, medial) * mmPorPx
}

/**
 * O ângulo entre a diáfise de hoje e o eixo reduzido (o do lado são espelhado), em graus, e se a de hoje está em
 * abdução (a ponta distal dela do lado oposto ao da cabeça, ou seja, para fora) ou em adução. Mede a posição do
 * membro na radiografia, não uma translação no foco.
 */
export function anguloDiafiseHoje(diafA: Vec, diafB: Vec, eixoA: Vec, eixoB: Vec, centroCabeca: Vec): { graus: number; abducao: boolean } {
  let d0 = unit(sub(diafB, diafA)), d1 = unit(sub(eixoB, eixoA))
  if (ponto(d0, d1) < 0) d0 = esc(d0, -1)
  const graus = (Math.acos(Math.min(1, Math.abs(ponto(d0, d1)))) * 180) / Math.PI
  // a ponta distal de hoje (a do lado para onde o eixo desce) comparada ao lado da cabeça
  const distal = ponto(sub(diafB, diafA), d1) >= 0 ? diafB : diafA
  const ladoDistal = cruz(d1, sub(distal, eixoA)), ladoCabeca = cruz(d1, sub(centroCabeca, eixoA))
  return { graus, abducao: Math.sign(ladoDistal) !== Math.sign(ladoCabeca) }
}

/* ---------------- punho: o rádio do outro lado ---------------- */

/** Metas do rádio a partir do outro punho (graus e mm já medidos pelo núcleo do rádio distal). */
export interface RadioSao { inclinacaoGraus?: number; alturaMm?: number; tiltVolarGraus?: number }

/* ---------------- qualquer osso: o molde do lado são levado ao fraturado ---------------- */

/**
 * Ajuste rígido por mínimos quadrados (Procrustes, sem escala: na mesma imagem a escala é a mesma) que leva os marcos
 * do lado são (`origem`) aos mesmos marcos do lado fraturado já reduzido (`destino`). Com `espelhar`, a origem é
 * espelhada antes (lado direito ⇄ esquerdo). Devolve a função que leva qualquer ponto do molde: o molde vai como UM
 * bloco rígido. Com um só par, só espelha e translada.
 */
export function ajusteRigido(origem: Vec[], destino: Vec[], espelhar = true): (q: Vec) => Vec {
  const n = Math.min(origem.length, destino.length)
  const S = (q: Vec): Vec => (espelhar ? { x: -q.x, y: q.y } : q)
  const o = origem.slice(0, n).map(S), d = destino.slice(0, n)
  const media = (v: Vec[]) => esc(v.reduce((s, q) => soma(s, q), { x: 0, y: 0 }), 1 / Math.max(1, v.length))
  const co = media(o), cd = media(d)
  let a = 0, b = 0
  for (let i = 0; i < n; i++) { const u = sub(o[i], co), w = sub(d[i], cd); a += ponto(u, w); b += cruz(u, w) }
  const th = n > 1 && (a || b) ? Math.atan2(b, a) : 0, c = Math.cos(th), s = Math.sin(th)
  return (q: Vec) => { const v = sub(S(q), co); return soma(cd, { x: v.x * c - v.y * s, y: v.x * s + v.y * c }) }
}
