/**
 * Placa lateral de tíbia proximal de forma aproximada, montada sobre a cortical lateral lida
 * na radiografia (modelo educacional: com referência comercial, comprimento, espessura e número de furos vêm do catálogo).
 *
 * PROJEÇÃO: no AP a placa lateral é vista DE PERFIL. Ela aparece como uma faixa fina (a espessura, poucos
 * mm) encostada POR FORA da cortical lateral e acompanhando a curva dela (cortical amostrada e suavizada),
 * como no pós-operatório real. A face interna apoia na cortical; a externa fica a uma espessura para fora.
 * A largura da placa (cabeça larga, corpo estreito) corre perpendicular ao filme e não aparece no AP.
 *
 * Orifícios: cada um é o ponto da FACE EXTERNA onde a cabeça do parafuso assenta; o parafuso atravessa a
 * espessura da placa, entra na cortical lateral e segue até a cortical oposta.
 * - cabeça (C…): paralelos à linha articular (reta planalto medial → lateral marcada pelo usuário), em
 *   alturas escalonadas de 4 mm (parafusos de 3,5 mm não se sobrepõem na projeção): a jangada;
 * - corpo (D…): perpendiculares ao EIXO DA DIÁFISE (direção média da cortical no trecho do corpo), não à
 *   curva local da metáfise, para o primeiro do corpo não subir em direção à jangada.
 * Regras de comprimento (iguais às de antes, nucleo/placas.ts): medido do orifício até a saída pela cortical
 * oposta (sugerirComprimento) com a margem; na cabeça, menos 5 mm e a margem, mínimo 30 mm; arredondado a
 * 2 mm. Essas regras e as medidas da forma genérica (espessuras, passos, alturas) são regra do modelo
 * educacional, sem fonte, e aguardam revisão de um cirurgião (docs/planejador/INVENTARIO.md).
 */
import { comprimentoComercial } from './comercial'
import type { PlacaTibial } from './implantes/placasPlanalto'
import { cruz, dist, esc, ponto, soma, sub, unit, vec, type Vec } from './geometria'
import {
  COMPRIMENTOS_GENERICOS, alertasParafusos, listaDeMateriais, sugerirComprimento,
  type AlertaParafuso, type GeometriaParafuso, type ItemMaterial, type Parafuso, type PlacaTemplate, type TipoFuro,
} from './placas'

/** Medidas ilustrativas da forma, em mm (regra do modelo educacional, sem fonte). */
export const FORMA_ANATOMICA = {
  /** espessura da placa vista de perfil (bloqueada / convencional) */
  espessuraBloqueadaMm: 3.5,
  espessuraConvencionalMm: 2.5,
  /** folga entre a face interna e a linha da cortical (a placa apoia na superfície do osso) */
  foraDaCorticalMm: 0.2,
  /** jangada: primeiro parafuso a 3 mm abaixo do topo da placa, os outros a cada 4 mm de altura */
  primeiroCabecaMm: 3,
  passoCabecaMm: 4,
  furosCabeca: 4,
  /** passagens de fio (só no meio da espessura; no perfil não se veem) */
  furosDeFio: [2.4, 23.5],
  primeiroCorpoMm: 40,
  passoCorpoMm: 13,
  furosCorpo: 5,
  sobraDistalMm: 7,
  /** diâmetro dos parafusos da cabeça nos dois tipos (a jangada usa 3,5 mm; 6,5 mm é de parafuso isolado) */
  diametroCabecaMm: 3.5,
} as const

export const ID_PLACA_ANATOMICA = {
  bloqueada: 'edu-placa-tibia-proximal-lateral-anatomica-bloqueada',
  convencional: 'edu-placa-tibia-proximal-lateral-anatomica-convencional',
} as const

export interface FuroAnatomico {
  id: string
  /** ponto da face externa onde a cabeça do parafuso assenta (entrada do parafuso) */
  centro: Vec
  /** onde o parafuso passa pela face interna (sobre a cortical) */
  interno: Vec
  /** direção do parafuso na imagem (unitária, para dentro do osso) */
  direcao: Vec
  /** eixo local da placa no orifício (unitário, para distal) */
  eixo: Vec
  cabeca: boolean
  tipo: TipoFuro
}

export interface PlacaAnatomica {
  template: PlacaTemplate
  /** contorno fechado do perfil em px da imagem */
  contorno: Vec[]
  /** faces (px), do topo ao fim: externa (longe do osso) e interna (sobre a cortical) */
  bordaFora: Vec[]
  bordaDentro: Vec[]
  /** linha do brilho (fração 0,35 da espessura a partir da face externa), para o sombreado */
  linhaBrilho: Vec[]
  espessuraMm: number
  furos: FuroAnatomico[]
  furosDeFio: Vec[]
}

/** Comprimento acumulado de uma polilinha (px). */
function acumulado(l: Vec[]): number[] {
  const a = [0]
  for (let i = 1; i < l.length; i++) a.push(a[i - 1] + dist(l[i - 1], l[i]))
  return a
}

/** Ponto a s px do início da polilinha; além das pontas, segue a direção do segmento extremo. */
export function pontoNaPolilinha(l: Vec[], s: number, ac = acumulado(l)): Vec {
  if (s <= 0) return soma(l[0], esc(unit(sub(l[1], l[0])), s))
  const n = l.length
  if (s >= ac[n - 1]) return soma(l[n - 1], esc(unit(sub(l[n - 1], l[n - 2])), s - ac[n - 1]))
  let i = 1
  while (ac[i] < s) i++
  const t = (s - ac[i - 1]) / (ac[i] - ac[i - 1] || 1)
  return soma(l[i - 1], esc(sub(l[i], l[i - 1]), t))
}

/** Comprimento (px) ao longo da polilinha até a primeira passagem pela altura y. */
export function arcoNaAltura(l: Vec[], y: number): number {
  const ac = acumulado(l)
  if (y <= l[0].y) return -(l[0].y - y) / Math.max(0.2, Math.abs(unit(sub(l[1], l[0])).y))
  for (let i = 1; i < l.length; i++) {
    if (y <= l[i].y) { const t = (y - l[i - 1].y) / (l[i].y - l[i - 1].y || 1); return ac[i - 1] + t * (ac[i] - ac[i - 1]) }
  }
  const n = l.length
  return ac[n - 1] + (y - l[n - 1].y) / Math.max(0.2, Math.abs(unit(sub(l[n - 1], l[n - 2])).y))
}

/** Espessura da placa no perfil (mm). */
export function espessuraDaPlaca(bloqueada: boolean): number {
  return bloqueada ? FORMA_ANATOMICA.espessuraBloqueadaMm : FORMA_ANATOMICA.espessuraConvencionalMm
}

export interface EntradaPlaca {
  /** cortical lateral (px), de proximal para distal */
  cortical: Vec[]
  /** um ponto do lado de dentro do osso (ex.: o marco do planalto medial): define o lado das normais */
  ladoDoOsso: Vec
  mmPx: number
  /** altura (px da imagem) do topo da placa sobre a cortical */
  topoY: number
  /** direção dos parafusos da cabeça na imagem (paralela à linha articular, para medial) */
  direcaoCabeca: Vec
  bloqueada: boolean
  referencia?: PlacaTibial
}

export function montarPlacaAnatomica(e: EntradaPlaca): PlacaAnatomica {
  const f = FORMA_ANATOMICA
  const { cortical, mmPx } = e
  const px = (mm: number) => mm / mmPx
  const ref = e.bloqueada ? e.referencia : undefined
  const esp = ref?.linha.espessuraMm ?? espessuraDaPlaca(e.bloqueada)
  const ac = acumulado(cortical)
  // Duas pontas semicirculares somam uma espessura no comprimento do perfil.
  const s0 = arcoNaAltura(cortical, e.topoY) + (ref ? px(esp / 2) : 0)
  const fimMm = ref ? ref.comprimentoMm - esp : f.primeiroCorpoMm + f.passoCorpoMm * (f.furosCorpo - 1) + f.sobraDistalMm
  // amostra a cortical a cada 1 mm, com sobra para a média móvel, e suaviza (janela de ±4 mm)
  const J = 4
  const bruto: Vec[] = []
  for (let u = -J; u <= fimMm + J; u++) bruto.push(pontoNaPolilinha(cortical, s0 + px(u), ac))
  const suave: Vec[] = []
  for (let i = J; i < bruto.length - J; i++) {
    let x = 0, y = 0
    for (let k = -J; k <= J; k++) { x += bruto[i + k].x; y += bruto[i + k].y }
    suave.push(vec(x / (2 * J + 1), y / (2 * J + 1)))
  }
  // a média desloca a curva nas regiões curvas; devolve o topo exatamente na altura pedida
  const ajuste = sub(pontoNaPolilinha(cortical, s0, ac), suave[0])
  const centro = suave.map((p) => soma(p, ajuste))
  const tangente = (i: number) => unit(sub(centro[Math.min(centro.length - 1, i + 2)], centro[Math.max(0, i - 2)]))
  // normais para DENTRO do osso
  const normais = centro.map((p, i) => {
    const t = tangente(i)
    const n = vec(-t.y, t.x)
    return ponto(n, sub(e.ladoDoOsso, p)) >= 0 ? n : esc(n, -1)
  })
  const interna = centro.map((p, i) => soma(p, esc(normais[i], -px(f.foraDaCorticalMm))))
  const externa = interna.map((p, i) => soma(p, esc(normais[i], -px(esp))))
  const naPlaca = (u: number, fr: number) => {
    // fr = 0 na face externa, 1 na interna
    const i = Math.max(0, Math.min(centro.length - 1, Math.round(u)))
    const t = u - Math.round(u)
    const base = soma(externa[i], esc(tangente(i), px(t)))
    return soma(base, esc(normais[i], px(esp * fr)))
  }
  const us = centro.map((_, u) => u)
  const bordaFora = us.map((u) => naPlaca(u, 0))
  const bordaDentro = us.map((u) => naPlaca(u, 1))
  const linhaBrilho = us.map((u) => naPlaca(u, 0.35))
  // pontas arredondadas (meia-volta da espessura)
  const ult = centro.length - 1
  const meiaVolta = (u: number, sentido: 1 | -1, t: Vec) => Array.from({ length: 7 }, (_, k) => {
    const a = Math.PI * (k + 1) / 8
    const fr = 0.5 - 0.5 * Math.cos(a)
    return soma(naPlaca(u, sentido > 0 ? fr : 1 - fr), esc(t, sentido * px(esp / 2) * Math.sin(a)))
  })
  const ponta = meiaVolta(ult, 1, tangente(ult))
  const topo = meiaVolta(0, -1, esc(tangente(0), 1))
  const contorno = [...bordaFora, ...ponta, ...[...bordaDentro].reverse(), ...topo]

  const tipoCabeca: TipoFuro = e.bloqueada ? 'bloqueado-fixo' : 'convencional'
  const tipoCorpo: TipoFuro = e.bloqueada ? 'combinado' : 'convencional'
  const dirCabeca = unit(e.direcaoCabeca)
  // altura medida perpendicular aos parafusos da cabeça (cresce para distal)
  let nAltura = vec(-dirCabeca.y, dirCabeca.x)
  if (ponto(nAltura, tangente(0)) < 0) nAltura = esc(nAltura, -1)
  const altura = (p: Vec) => ponto(sub(p, bordaFora[0]), nAltura)
  /** ponto da face externa (u contínuo) cuja altura é h px abaixo do topo */
  const uNaAltura = (h: number) => {
    for (let i = 1; i < bordaFora.length; i++) {
      const a = altura(bordaFora[i - 1]), b = altura(bordaFora[i])
      if (b >= h) return i - 1 + (h - a) / (b - a || 1)
    }
    return bordaFora.length - 1
  }
  // eixo da diáfise: direção média da cortical no trecho do corpo
  const iCorpo0 = Math.min(ult, f.primeiroCorpoMm), iCorpo1 = ult
  const eixoDiafise = unit(sub(centro[iCorpo1], centro[iCorpo0]))
  let dirCorpo = vec(-eixoDiafise.y, eixoDiafise.x)
  if (ponto(dirCorpo, normais[iCorpo0]) < 0) dirCorpo = esc(dirCorpo, -1)
  const furo = (id: string, u: number, direcao: Vec, cabeca: boolean, tipo: TipoFuro): FuroAnatomico => {
    const i = Math.max(0, Math.min(ult, Math.round(u)))
    const c = naPlaca(u, 0)
    // atravessa a espessura ao longo do parafuso até a face interna
    const cos = Math.max(0.3, ponto(direcao, normais[i]))
    return { id, centro: c, interno: soma(c, esc(direcao, px(esp) / cos)), direcao, eixo: tangente(i), cabeca, tipo }
  }
  // Três orifícios principais visíveis na cabeça (catálogo p. 14). No AP eles se
  // sobrepõem. O escalonamento e a distribuição no corpo são apenas ilustrativos.
  const nCorpo = ref?.furos ?? f.furosCorpo
  const passoCorpo = ref ? (fimMm - f.sobraDistalMm - f.primeiroCorpoMm) / (nCorpo - 1) : f.passoCorpoMm
  const furos: FuroAnatomico[] = [
    ...Array.from({ length: ref ? 3 : f.furosCabeca }, (_, i) =>
      furo(`C${i + 1}`, uNaAltura(px(f.primeiroCabecaMm + f.passoCabecaMm * i)), dirCabeca, true, tipoCabeca)),
    ...Array.from({ length: nCorpo }, (_, i) =>
      furo(`D${i + 1}`, f.primeiroCorpoMm + passoCorpo * i, dirCorpo, false, tipoCorpo)),
  ]
  const template: PlacaTemplate = {
    id: ref ? `traumedica-${ref.codigo}` : e.bloqueada ? ID_PLACA_ANATOMICA.bloqueada : ID_PLACA_ANATOMICA.convencional,
    nome: ref ? `Traumédica ${ref.rotulo} (forma aproximada)` : e.bloqueada ? 'Placa lateral anatômica de tíbia proximal bloqueada (genérica educacional)' : 'Placa lateral anatômica de tíbia proximal convencional (genérica educacional)',
    procedencia: 'generico-educacional',
    fonte: ref ? `Traumédica, catálogo p. ${ref.linha.pagina}. Posição e direção dos parafusos genéricas.` : 'Geometria ilustrativa do OrtoQuestões, moldada na cortical lida na imagem; não corresponde a produto comercial.',
    versao: '2.0.0',
    espessuraMm: esp,
    contornoMm: [],
    furos: furos.map((h) => ({ id: h.id, centroMm: vec(0, 0), tipo: h.tipo, direcaoNominalGraus: 90, limiteGraus: 0, diametrosParafusoMm: [3.5, 5.0] })),
  }
  return {
    template, contorno, bordaFora, bordaDentro, linhaBrilho, espessuraMm: esp, furos,
    furosDeFio: ref ? [] : f.furosDeFio.map((u) => naPlaca(u, 0.5)),
  }
}

export interface ParafusoNaPlaca { s: Parafuso; g: GeometriaParafuso; medidoMm: number | null; cabeca: boolean }

/** Parafusos dos orifícios dentro da imagem, com as regras de tipo, diâmetro e comprimento do módulo. */
export function parafusosDaPlaca(placa: PlacaAnatomica, o: {
  tipo: 'convencional' | 'bloqueada'; osso: Vec[]; mmPx: number; margemMm: number; alturaImg: number
}): { geos: ParafusoNaPlaca[]; alertas: AlertaParafuso[]; bom: ItemMaterial[] } {
  const { tipo, osso, mmPx, margemMm: margem } = o
  const geos = placa.furos.filter((h) => h.centro.y < o.alturaImg - 30).map((h) => {
    const cabeca = h.id.startsWith('C')
    const s: Parafuso = {
      id: h.id, tipo: tipo === 'bloqueada' ? 'bloqueado' : 'cortical',
      diametroMm: cabeca ? FORMA_ANATOMICA.diametroCabecaMm : 3.5, comprimentoMm: 60, placaId: 'P1', furoId: h.id, desvioGraus: 0,
    }
    // medido do orifício (face externa, onde a cabeça assenta) até a saída pela cortical oposta
    const sug = sugerirComprimento(soma(h.centro, esc(h.direcao, 0.5)), h.direcao, osso, mmPx, margem)
    const comp = sug ? (cabeca ? Math.max(30, sug.sugeridoMm - 5 - margem) : sug.sugeridoMm) : 40
    // comprimento comercial (2 em 2 até 60, 5 em 5 depois; AB-07): nunca 64 ou 68 mm
    const s2 = { ...s, comprimentoMm: comprimentoComercial(comp, 'usual', 'baixo') }
    const g: GeometriaParafuso = { entrada: h.centro, direcao: h.direcao, ponta: soma(h.centro, esc(h.direcao, s2.comprimentoMm / mmPx)), desvioAplicadoGraus: 0, limitado: false }
    return { s: s2, g, medidoMm: sug?.medidoMm ?? null, cabeca }
  }).filter(x => x.medidoMm !== null || !placa.template.id.startsWith('traumedica-'))
  return {
    geos,
    alertas: alertasParafusos(geos.map((x) => ({ id: x.s.id, g: x.g })), osso, mmPx),
    bom: listaDeMateriais([{ template: placa.template }], geos.map((x) => x.s)),
  }
}

/** Trecho do contorno além da borda inferior da imagem (mm aproximados) e o intervalo em x na borda. */
export function anatomicaForaDoCampo(contorno: Vec[], mmPx: number, alturaImg: number): { mm: number; x0: number; x1: number } | null {
  const fora = contorno.filter((q) => q.y > alturaImg)
  if (!fora.length) return null
  const mm = (Math.max(...fora.map((q) => q.y)) - alturaImg) * mmPx
  const perto = contorno.filter((q) => q.y > alturaImg - 40)
  return { mm, x0: Math.min(...perto.map((q) => q.x)), x1: Math.max(...perto.map((q) => q.x)) }
}

/** No caso traçado à mão, só há evidência da cortical oposta entre A e B.
 * Não usar o fechamento do polígono ou prolongar a cortical para obter uma medida. */
export function medirNaCorticalMarcada(placa: PlacaAnatomica, fimLateral: Vec, a: Vec, b: Vec, mmPx: number, margem: number) {
  const oposta = sub(b, a)
  return placa.furos.map(({ centro: entrada, direcao: dir, cabeca: jangada }, i) => {
    const semMedida = { i, entrada, dir, s: null, jangada }
    const den = cruz(dir, oposta)
    if (entrada.y > fimLateral.y || Math.abs(den) < 1e-12) return semMedida
    const v = sub(a, entrada)
    const u = cruz(v, dir) / den
    const medidoMm = cruz(v, oposta) / den * mmPx
    if (u < 0 || u > 1 || !(medidoMm > 0)) return semMedida
    const alvo = medidoMm + (jangada ? -5 : margem)
    const sugeridoMm = comprimentoComercial(alvo, COMPRIMENTOS_GENERICOS, 'baixo')
    return Number.isFinite(sugeridoMm) ? { i, entrada, dir, s: { medidoMm, sugeridoMm }, jangada } : semMedida
  })
}
