/**
 * Avaliar a redução do rádio distal (Tales, 16/12/2026): "fazer um sistema de radio distal que ele avalia bem se foi
 * reduzido o radio distal para comparar o antes e depois. detalhe que no depois vai ter uma tala gessada que dificulta
 * a visualizacao".
 *
 * Funções puras, sem tela. As contas de cada medida são as do núcleo do rádio distal (`radioDistal.ts`), nunca refeitas
 * aqui. Este arquivo só junta as duas séries (antes e depois), as duas vistas (PA e perfil), a escala de cada imagem,
 * os pontos que a tala esconde ("não dá para ver"), a dúvida em cada ponto ("incerto", com propagação até a medida) e
 * o veredito de cada critério, com o livro e a página.
 *
 * Nada aqui indica conduta: o resultado descreve critérios radiográficos.
 */
import { FONTE_RD } from './condutaRadioDistal'
import { dist, type Vec } from './geometria'
import { alturaRadial, degrauEGapRadioDistal, distanciaAP, inclinacaoRadial, tiltVolar, varianciaUlnar, type Eixo } from './radioDistal'

export type Serie = 'antes' | 'depois'
export type Vista = 'PA' | 'perfil'
export const SERIES: Serie[] = ['antes', 'depois']
export const VISTAS: Vista[] = ['PA', 'perfil']

export type IdPonto =
  | 'calA' | 'calB' | 'larA' | 'larB'
  | 'eixoA' | 'eixoB' | 'estiloide' | 'cantoUlnar' | 'cabecaUlna' | 'degA' | 'degB'
  | 'eixoLA' | 'eixoLB' | 'bordaVolar' | 'bordaDorsal'

/** `incerto`: o ponto pode estar em qualquer lugar dentro de `raio` (px, em 95% das vezes). `invisivel`: a pessoa não vê o ponto. */
export type EstadoPonto = 'ok' | 'incerto' | 'invisivel'
export interface PontoMarcado { p?: Vec; estado: EstadoPonto; raio?: number }

export type Escala =
  | { tipo: 'nenhuma' }
  /** régua ou esfera na própria imagem: calA e calB e a medida real entre eles */
  | { tipo: 'regua'; mm: number }
  /** escala gravada no arquivo (DICOM) */
  | { tipo: 'arquivo'; mmPorPx: number }
  /** estimativa: a largura da diáfise do rádio (larA–larB) no mesmo nível, nesta imagem e na outra série da mesma vista */
  | { tipo: 'transferir' }

export type RespostaIncidencia = 'sim' | 'nao'
export interface ImagemSerie {
  /** há imagem desta série e vista */
  tem: boolean
  pontos: Partial<Record<IdPonto, PontoMarcado>>
  escala: Escala
  /** a incidência é verdadeira pelo critério do livro (ver CRITERIO_INCIDENCIA) */
  incidencia?: RespostaIncidencia
}
export type ChaveImagem = `${Serie}-${Vista}`
export const chaveImg = (s: Serie, v: Vista): ChaveImagem => `${s}-${v}`

export interface CasoReducao {
  imagens: Record<ChaveImagem, ImagemSerie>
  /** fratura sem traço articular: degrau e afastamento não se aplicam */
  extraArticular?: boolean
  /** variância ulnar do outro punho (mm, positiva = ulna mais longa), para o encurtamento relativo */
  varianciaOutroLadoMm?: number
  /** conjunto de critérios escolhido */
  conjunto: IdConjunto
}

export const imagemVazia = (): ImagemSerie => ({ tem: false, pontos: {}, escala: { tipo: 'nenhuma' } })
export const casoVazio = (): CasoReducao => ({
  imagens: { 'antes-PA': imagemVazia(), 'antes-perfil': imagemVazia(), 'depois-PA': imagemVazia(), 'depois-perfil': imagemVazia() },
  conjunto: 'campbell',
})

/* ------------------------------------------------------------------ etapas de marcação */

export interface Etapa {
  id: string
  vista: Vista
  titulo: string
  /** o que fazer, numa frase curta */
  acao: string
  pontos: IdPonto[]
  /** etapa que não impede o resultado (a escala e a largura) */
  opcional?: boolean
}
export const ROTULO_PONTO: Record<IdPonto, string> = {
  calA: 'régua ou esfera, ponta 1', calB: 'régua ou esfera, ponta 2',
  larA: 'diáfise, cortical 1', larB: 'diáfise, cortical 2',
  eixoA: 'eixo, ponto proximal', eixoB: 'eixo, ponto distal',
  estiloide: 'ponta do estiloide radial', cantoUlnar: 'canto ulnar do rádio', cabecaUlna: 'superfície distal da ulna',
  degA: 'borda articular, lado 1 do traço', degB: 'borda articular, lado 2 do traço',
  eixoLA: 'eixo, ponto proximal', eixoLB: 'eixo, ponto distal',
  bordaVolar: 'borda volar (lado da palma)', bordaDorsal: 'borda dorsal (lado do dorso)',
}
export const ETAPAS: Etapa[] = [
  { id: 'pa-escala', vista: 'PA', titulo: 'Escala', acao: 'Marque as duas pontas da régua ou da esfera.', pontos: ['calA', 'calB'], opcional: true },
  { id: 'pa-eixo', vista: 'PA', titulo: 'Eixo do rádio', acao: 'Dois pontos no meio da diáfise, longe do traço.', pontos: ['eixoA', 'eixoB'] },
  { id: 'pa-largura', vista: 'PA', titulo: 'Largura da diáfise', acao: 'As duas corticais do rádio, logo acima do traço, na mesma altura nas duas imagens.', pontos: ['larA', 'larB'], opcional: true },
  { id: 'pa-articular', vista: 'PA', titulo: 'Inclinação radial', acao: 'Ponta do estiloide radial e canto ulnar do rádio.', pontos: ['estiloide', 'cantoUlnar'] },
  { id: 'pa-ulna', vista: 'PA', titulo: 'Ulna', acao: 'Superfície articular distal da cabeça da ulna.', pontos: ['cabecaUlna'] },
  { id: 'pa-degrau', vista: 'PA', titulo: 'Degrau articular', acao: 'A borda articular de cada lado do traço.', pontos: ['degA', 'degB'] },
  { id: 'pf-escala', vista: 'perfil', titulo: 'Escala', acao: 'Marque as duas pontas da régua ou da esfera.', pontos: ['calA', 'calB'], opcional: true },
  { id: 'pf-eixo', vista: 'perfil', titulo: 'Eixo do rádio', acao: 'Dois pontos no meio da diáfise, longe do traço.', pontos: ['eixoLA', 'eixoLB'] },
  { id: 'pf-largura', vista: 'perfil', titulo: 'Largura da diáfise', acao: 'As duas corticais do rádio, logo acima do traço, na mesma altura nas duas imagens.', pontos: ['larA', 'larB'], opcional: true },
  { id: 'pf-bordas', vista: 'perfil', titulo: 'Inclinação no perfil', acao: 'Borda volar e borda dorsal da superfície articular.', pontos: ['bordaVolar', 'bordaDorsal'] },
]

/* ------------------------------------------------------------------ medidas */

export type IdMedida = 'inclinacao' | 'altura' | 'variancia' | 'degrau' | 'afastamento' | 'tilt' | 'ap'
type Pts = Partial<Record<IdPonto, Vec>>
interface DefMedida {
  id: IdMedida
  rot: string
  vista: Vista
  un: '°' | 'mm'
  pontos: IdPonto[]
  /** valor a partir dos pontos e da escala (mm por px; NaN sem escala). Sempre pelas funções de radioDistal.ts. */
  f: (p: Required<Pts>, mmPx: number) => number
}
const eixoPA = (p: Required<Pts>): Eixo => ({ prox: p.eixoA, dist: p.eixoB })
const eixoPf = (p: Required<Pts>): Eixo => ({ prox: p.eixoLA, dist: p.eixoLB })
export const MEDIDAS: Record<IdMedida, DefMedida> = {
  inclinacao: { id: 'inclinacao', rot: 'Inclinação radial', vista: 'PA', un: '°', pontos: ['eixoA', 'eixoB', 'estiloide', 'cantoUlnar'], f: (p) => inclinacaoRadial(eixoPA(p), p.cantoUlnar, p.estiloide) },
  altura: { id: 'altura', rot: 'Altura radial', vista: 'PA', un: 'mm', pontos: ['eixoA', 'eixoB', 'estiloide', 'cabecaUlna'], f: (p, k) => alturaRadial(eixoPA(p), p.estiloide, p.cabecaUlna, k).mm },
  variancia: { id: 'variancia', rot: 'Variância ulnar', vista: 'PA', un: 'mm', pontos: ['eixoA', 'eixoB', 'cantoUlnar', 'cabecaUlna'], f: (p, k) => varianciaUlnar(eixoPA(p), p.cantoUlnar, p.cabecaUlna, k).mm },
  degrau: { id: 'degrau', rot: 'Degrau articular', vista: 'PA', un: 'mm', pontos: ['eixoA', 'eixoB', 'degA', 'degB'], f: (p, k) => degrauEGapRadioDistal(eixoPA(p), p.degA, p.degB, k).degrauMm },
  afastamento: { id: 'afastamento', rot: 'Afastamento articular', vista: 'PA', un: 'mm', pontos: ['eixoA', 'eixoB', 'degA', 'degB'], f: (p, k) => degrauEGapRadioDistal(eixoPA(p), p.degA, p.degB, k).gapMm },
  // convenção do núcleo: positivo = volar (o normal), negativo = dorsal
  tilt: { id: 'tilt', rot: 'Inclinação no perfil', vista: 'perfil', un: '°', pontos: ['eixoLA', 'eixoLB', 'bordaVolar', 'bordaDorsal'], f: (p) => tiltVolar(eixoPf(p), p.bordaVolar, p.bordaDorsal) },
  ap: { id: 'ap', rot: 'Distância AP', vista: 'perfil', un: 'mm', pontos: ['bordaVolar', 'bordaDorsal'], f: (p, k) => distanciaAP(p.bordaVolar, p.bordaDorsal, k).mm },
}
export const ORDEM_MEDIDAS: IdMedida[] = ['inclinacao', 'altura', 'variancia', 'degrau', 'afastamento', 'tilt', 'ap']

/* ------------------------------------------------------------------ propagação da dúvida */

/** Uma variável da propagação: um ponto de uma imagem, com o desvio padrão em px (0 = sem dúvida informada). */
interface Variavel { chave: string; p: Vec; sigma: number }
/** O raio do ponto incerto cobre 95% das posições: desvio padrão = raio / 1,96. */
export const Z95 = 1.96
export const sigmaDoRaio = (raio: number) => (raio > 0 ? raio / Z95 : 0)

/**
 * Propagação de primeira ordem (linear): var(f) = Σ (∂f/∂x·σ)² + (∂f/∂y·σ)², com derivadas por diferença central.
 * Cada coordenada de cada ponto varia de forma independente. Devolve o valor e o desvio padrão (0 se nada é incerto).
 */
export function propagar(vars: Variavel[], g: (pts: Map<string, Vec>) => number): { valor: number; sigma: number } {
  const base = new Map(vars.map((v) => [v.chave, v.p]))
  const valor = g(base)
  if (!Number.isFinite(valor)) return { valor, sigma: NaN }
  let s2 = 0
  for (const v of vars) {
    if (!(v.sigma > 0)) continue
    const h = Math.max(1e-3, v.sigma * 1e-3)
    for (const eixo of ['x', 'y'] as const) {
      const mais = new Map(base), menos = new Map(base)
      mais.set(v.chave, { ...v.p, [eixo]: v.p[eixo] + h })
      menos.set(v.chave, { ...v.p, [eixo]: v.p[eixo] - h })
      const d = (g(mais) - g(menos)) / (2 * h)
      if (Number.isFinite(d)) s2 += (d * v.sigma) ** 2
    }
  }
  return { valor, sigma: Math.sqrt(s2) }
}

/* ------------------------------------------------------------------ escala */

/** Faixa só para acusar escala impossível (erro de marcação ou de medida), não é referência clínica. */
export const ESCALA_POSSIVEL: [number, number] = [0.02, 2.5]

export interface InfoEscala {
  /** como a escala foi obtida */
  tipo: Escala['tipo'] | 'invalida'
  /** pontos (de qualquer imagem) de que a escala depende, para a propagação */
  dependencias: { serie: Serie; vista: Vista; id: IdPonto }[]
  /** mm por px a partir dos pontos (NaN sem escala) */
  calcular: (ler: (s: Serie, v: Vista, id: IdPonto) => Vec | undefined) => number
  /** frase curta para o painel */
  texto: string
  estimada: boolean
  /** ponto da escala que a tala esconde */
  invisivel?: boolean
}

const pontoOk = (img: ImagemSerie, id: IdPonto) => { const m = img.pontos[id]; return !!m?.p && m.estado !== 'invisivel' }
const outra = (s: Serie): Serie => (s === 'antes' ? 'depois' : 'antes')

/** Escala de uma imagem. A transferência só parte de uma escala própria (régua ou arquivo) da outra série, nunca em cadeia. */
export function escalaDe(caso: CasoReducao, serie: Serie, vista: Vista, permitirTransferir = true): InfoEscala {
  const img = caso.imagens[chaveImg(serie, vista)]
  const nada: InfoEscala = { tipo: 'nenhuma', dependencias: [], calcular: () => NaN, texto: 'Sem escala: os milímetros não são calculados. Os ângulos valem.', estimada: false }
  const e = img.escala
  if (e.tipo === 'arquivo') {
    return e.mmPorPx > 0 ? { tipo: 'arquivo', dependencias: [], calcular: () => e.mmPorPx, texto: `Escala do arquivo: ${fmt(e.mmPorPx, 3)} mm por pixel.`, estimada: false } : nada
  }
  if (e.tipo === 'regua') {
    if (img.pontos.calA?.estado === 'invisivel' || img.pontos.calB?.estado === 'invisivel') return { ...nada, tipo: 'invalida', texto: 'Uma ponta da régua não está visível: sem escala.', invisivel: true }
    if (!(e.mm > 0) || !pontoOk(img, 'calA') || !pontoOk(img, 'calB')) return { ...nada, texto: 'Marque as duas pontas da régua e informe a medida real.' }
    const k = e.mm / dist(img.pontos.calA!.p!, img.pontos.calB!.p!)
    if (!(k >= ESCALA_POSSIVEL[0] && k <= ESCALA_POSSIVEL[1])) return { ...nada, tipo: 'invalida', texto: `A régua dá ${fmt(k, 3)} mm por pixel, fora do possível. Confira as pontas e a medida.` }
    return {
      tipo: 'regua', estimada: false, texto: `Régua desta imagem: ${fmt(k, 3)} mm por pixel.`,
      dependencias: [{ serie, vista, id: 'calA' }, { serie, vista, id: 'calB' }],
      calcular: (ler) => { const a = ler(serie, vista, 'calA'), b = ler(serie, vista, 'calB'); return a && b ? e.mm / dist(a, b) : NaN },
    }
  }
  if (e.tipo === 'transferir') {
    const o = outra(serie)
    const imgO = caso.imagens[chaveImg(o, vista)]
    const base = permitirTransferir && imgO.tem ? escalaDe(caso, o, vista, false) : nada
    if (base.tipo !== 'regua' && base.tipo !== 'arquivo') return { ...nada, texto: `Para transferir, a imagem ${o === 'antes' ? 'do antes' : 'do depois'} (${vista}) precisa de régua própria.` }
    if (img.pontos.larA?.estado === 'invisivel' || img.pontos.larB?.estado === 'invisivel' || imgO.pontos.larA?.estado === 'invisivel' || imgO.pontos.larB?.estado === 'invisivel')
      return { ...nada, tipo: 'invalida', texto: 'Uma cortical da diáfise não está visível: a escala não pode ser transferida.', invisivel: true }
    if (!pontoOk(img, 'larA') || !pontoOk(img, 'larB') || !pontoOk(imgO, 'larA') || !pontoOk(imgO, 'larB'))
      return { ...nada, texto: 'Marque a largura da diáfise, no mesmo nível, nas duas imagens.' }
    const calcular = (ler: (s: Serie, v: Vista, id: IdPonto) => Vec | undefined) => {
      const a = ler(serie, vista, 'larA'), b = ler(serie, vista, 'larB'), ao = ler(o, vista, 'larA'), bo = ler(o, vista, 'larB')
      if (!a || !b || !ao || !bo) return NaN
      return transferirEscala(base.calcular(ler), dist(ao, bo), dist(a, b))
    }
    const k = calcular((s, v, id) => caso.imagens[chaveImg(s, v)].pontos[id]?.p)
    if (!(k >= ESCALA_POSSIVEL[0] && k <= ESCALA_POSSIVEL[1])) return { ...nada, tipo: 'invalida', texto: 'A escala transferida sai impossível. Confira as corticais nas duas imagens.' }
    return {
      tipo: 'transferir', estimada: true, calcular,
      dependencias: [...base.dependencias, { serie, vista, id: 'larA' }, { serie, vista, id: 'larB' }, { serie: o, vista, id: 'larA' }, { serie: o, vista, id: 'larB' }],
      texto: `Escala estimada pela largura da diáfise: ${fmt(k, 3)} mm por pixel. É estimativa: a diáfise precisa estar no mesmo nível e sem rotação.`,
    }
  }
  return nada
}

/**
 * Transferência de escala pela largura da diáfise: o mesmo osso tem a mesma largura real nas duas imagens.
 * mm/px desta = (largura em px na outra × mm/px da outra) / largura em px nesta.
 */
export function transferirEscala(mmPxOutra: number, larguraPxOutra: number, larguraPxEsta: number): number {
  if (!(mmPxOutra > 0) || !(larguraPxOutra > 0) || !(larguraPxEsta > 0)) return NaN
  return (larguraPxOutra * mmPxOutra) / larguraPxEsta
}

/* ------------------------------------------------------------------ valor de uma medida numa série */

export type Situacao = 'ok' | 'invisivel' | 'falta' | 'semEscala' | 'semVista'
export interface ValorMedida {
  situacao: Situacao
  valor?: number
  /** desvio padrão propagado (0 sem ponto incerto) */
  sigma?: number
  /** pontos que faltam marcar */
  faltam: IdPonto[]
  /** pontos marcados como "não dá para ver" */
  invisiveis: IdPonto[]
  /** pontos incertos que entram na medida */
  incertos: IdPonto[]
  escalaEstimada?: boolean
  /** frase para quando não há valor */
  motivo?: string
}

const chaveVar = (s: Serie, v: Vista, id: IdPonto) => `${s}.${v}.${id}`

export function medir(caso: CasoReducao, serie: Serie, id: IdMedida): ValorMedida {
  const def = MEDIDAS[id]
  const img = caso.imagens[chaveImg(serie, def.vista)]
  const vazio = { faltam: [], invisiveis: [], incertos: [] }
  if (!img.tem) return { ...vazio, situacao: 'semVista', motivo: `Falta o ${def.vista === 'PA' ? 'PA' : 'perfil'} ${serie === 'antes' ? 'do antes' : 'do depois'}.` }
  const invisiveis = def.pontos.filter((p) => img.pontos[p]?.estado === 'invisivel')
  const faltam = def.pontos.filter((p) => !img.pontos[p]?.p && img.pontos[p]?.estado !== 'invisivel')
  const esc = def.un === 'mm' ? escalaDe(caso, serie, def.vista) : null
  if (esc?.invisivel) invisiveis.push(...(['calA', 'calB', 'larA', 'larB'] as IdPonto[]).filter((p) => caso.imagens[chaveImg(serie, def.vista)].pontos[p]?.estado === 'invisivel'))
  if (invisiveis.length) return { situacao: 'invisivel', faltam, invisiveis, incertos: [], motivo: `Não dá para ver: ${invisiveis.map((p) => ROTULO_PONTO[p]).join(', ')}.` }
  if (faltam.length) return { situacao: 'falta', faltam, invisiveis, incertos: [], motivo: `Falta marcar: ${faltam.map((p) => ROTULO_PONTO[p]).join(', ')}.` }
  if (esc && !(esc.tipo === 'regua' || esc.tipo === 'arquivo' || esc.tipo === 'transferir')) return { ...vazio, situacao: 'semEscala', motivo: esc.texto }
  // variáveis: os pontos da medida e os da escala
  const deps: { serie: Serie; vista: Vista; id: IdPonto }[] = [...def.pontos.map((p) => ({ serie, vista: def.vista, id: p })), ...(esc?.dependencias ?? [])]
  const vars: Variavel[] = []
  const incertos: IdPonto[] = []
  for (const d of deps) {
    const k = chaveVar(d.serie, d.vista, d.id)
    if (vars.some((v) => v.chave === k)) continue
    const m = caso.imagens[chaveImg(d.serie, d.vista)].pontos[d.id]
    if (!m?.p) return { ...vazio, situacao: 'falta', faltam: [d.id], motivo: `Falta marcar: ${ROTULO_PONTO[d.id]}.` }
    const sigma = m.estado === 'incerto' ? sigmaDoRaio(m.raio ?? 0) : 0
    if (sigma > 0 && d.serie === serie && d.vista === def.vista) incertos.push(d.id)
    vars.push({ chave: k, p: m.p, sigma })
  }
  const g = (pts: Map<string, Vec>) => {
    const ler = (s: Serie, v: Vista, i: IdPonto) => pts.get(chaveVar(s, v, i))
    const p = Object.fromEntries(def.pontos.map((i) => [i, ler(serie, def.vista, i)!])) as Required<Pts>
    const k = esc ? esc.calcular(ler) : NaN
    return def.f(p, k)
  }
  const r = propagar(vars, g)
  if (!Number.isFinite(r.valor)) return { ...vazio, situacao: 'falta', motivo: 'Pontos coincidentes ou eixo sem comprimento: confira a marcação.' }
  return { situacao: 'ok', valor: r.valor, sigma: r.sigma, faltam: [], invisiveis: [], incertos, escalaEstimada: esc?.estimada }
}

/* ------------------------------------------------------------------ critérios com fonte */

export interface Fonte { livro: string; pagina: string; url?: string; nota?: string }
export type IdCriterio = 'encurtamento' | 'inclinacao' | 'tilt' | 'degrau' | 'afastamento'
export interface Limite { v: number; inclusivo: boolean }
export interface Criterio {
  id: IdCriterio
  rot: string
  /** medida usada (o encurtamento sai da variância ulnar menos a do outro punho) */
  medida: IdMedida
  un: '°' | 'mm'
  min?: Limite
  max?: Limite
  /** o limite como o livro escreve */
  texto: string
}
export type IdConjunto = 'campbell' | 'aaos'
export interface ConjuntoCriterios {
  id: IdConjunto
  nome: string
  /** livro ou diretriz */
  tipo: 'livro' | 'diretriz'
  fonte: Fonte
  aplicacao: string
  criterios: Criterio[]
}

/**
 * Campbell's Operative Orthopaedics, 15ª ed., cap. 63, tabela 63.4, p. 2886 (conferido no PDF em 16/12/2026):
 * "Radiographic Criteria for Acceptable Healing of Distal Radial Fractures", modificada de Graham (1997).
 * Encurtamento < 5 mm na radioulnar distal comparado com o outro punho; inclinação no PA ≥ 15°; inclinação sagital
 * entre 15° dorsal e 20° volar; incongruência articular ≤ 2 mm.
 */
export const CAMPBELL: ConjuntoCriterios = {
  id: 'campbell', nome: 'Campbell 15ª, tabela 63.4', tipo: 'livro',
  fonte: { livro: "Campbell's Operative Orthopaedics, 15ª ed.", pagina: 'cap. 63, tabela 63.4, p. 2886' },
  aplicacao: 'O livro dá estes números para uma consolidação aceitável (Graham, 1997). Aqui servem de alvo para a redução. O próprio livro diz que são guias: a anatomia de cada um varia.',
  criterios: [
    { id: 'encurtamento', rot: 'Encurtamento radial', medida: 'variancia', un: 'mm', max: { v: 5, inclusivo: false }, texto: 'menos de 5 mm em relação ao outro punho' },
    { id: 'inclinacao', rot: 'Inclinação radial', medida: 'inclinacao', un: '°', min: { v: 15, inclusivo: true }, texto: '15° ou mais' },
    { id: 'tilt', rot: 'Inclinação no perfil', medida: 'tilt', un: '°', min: { v: -15, inclusivo: true }, max: { v: 20, inclusivo: true }, texto: 'entre 15° dorsal e 20° volar' },
    { id: 'degrau', rot: 'Degrau articular', medida: 'degrau', un: 'mm', max: { v: 2, inclusivo: true }, texto: 'incongruência de até 2 mm' },
    { id: 'afastamento', rot: 'Afastamento articular', medida: 'afastamento', un: 'mm', max: { v: 2, inclusivo: true }, texto: 'incongruência de até 2 mm' },
  ],
}
/** AAOS/ASSH 2020, p. 22–23: os mesmos limites de condutaRadioDistal.ts e de laudo/criterios.ts. Igualdade não excede. */
export const AAOS: ConjuntoCriterios = {
  id: 'aaos', nome: 'AAOS/ASSH 2020', tipo: 'diretriz',
  fonte: { livro: FONTE_RD.titulo, pagina: `p. ${FONTE_RD.paginas}`, url: FONTE_RD.url },
  aplicacao: 'Diretriz, não livro. Vale após a redução de fratura aguda em adultos não geriátricos (em geral menos de 65 anos nos estudos).',
  criterios: [
    { id: 'encurtamento', rot: 'Encurtamento radial', medida: 'variancia', un: 'mm', max: { v: 3, inclusivo: true }, texto: 'até 3 mm' },
    { id: 'tilt', rot: 'Inclinação no perfil', medida: 'tilt', un: '°', min: { v: -10, inclusivo: true }, texto: 'até 10° dorsal' },
    { id: 'degrau', rot: 'Degrau articular', medida: 'degrau', un: 'mm', max: { v: 2, inclusivo: true }, texto: 'até 2 mm' },
    { id: 'afastamento', rot: 'Afastamento articular', medida: 'afastamento', un: 'mm', max: { v: 2, inclusivo: true }, texto: 'até 2 mm' },
  ],
}
export const CONJUNTOS: Record<IdConjunto, ConjuntoCriterios> = { campbell: CAMPBELL, aaos: AAOS }

/** Valores normais de referência, para a coluna "referência" (não são critério). */
export const NORMAL: Record<IdMedida, { texto: string; fonte: Fonte }> = {
  inclinacao: { texto: 'média 22 a 23°', fonte: { livro: 'Campbell 15ª', pagina: 'cap. 63, p. 2886' } },
  altura: { texto: 'média 11 a 12 mm', fonte: { livro: 'Campbell 15ª', pagina: 'cap. 63, p. 2886' } },
  variancia: { texto: 'entre −2 e +2 mm', fonte: { livro: 'Campbell 15ª', pagina: 'cap. 63, p. 2886' } },
  tilt: { texto: 'média 11 a 12° volar', fonte: { livro: 'Campbell 15ª', pagina: 'cap. 63, p. 2886' } },
  degrau: { texto: 'sem degrau; objetivo abaixo de 1 mm', fonte: { livro: 'Campbell 15ª', pagina: 'cap. 62, p. 2823' } },
  afastamento: { texto: 'sem afastamento', fonte: { livro: 'regra do modelo, sem fonte', pagina: 'conferir' } },
  ap: { texto: 'cerca de 20 mm (homem) e 18 mm (mulher)', fonte: { livro: "Green's Operative Hand Surgery, 7ª ed.", pagina: 'cap. 15, p. 521' } },
}

/* ------------------------------------------------------------------ veredito */

export type Veredito = 'dentro' | 'fora' | 'incerto' | 'tala' | 'falta' | 'naoSeAplica'
export const ROTULO_VEREDITO: Record<Veredito, string> = {
  dentro: 'dentro', fora: 'fora', incerto: 'não dá para afirmar', tala: 'não avaliável com a tala', falta: 'sem dado', naoSeAplica: 'não se aplica',
}

/** Valor e faixa (95%) já na unidade do critério. */
export interface Faixa { valor: number; min: number; max: number }

const aceita = (v: number, c: Pick<Criterio, 'min' | 'max'>) =>
  (!c.min || (c.min.inclusivo ? v >= c.min.v : v > c.min.v)) && (!c.max || (c.max.inclusivo ? v <= c.max.v : v < c.max.v))

/**
 * Veredito de um valor com faixa contra o critério: "dentro" se a faixa inteira atende, "fora" se a faixa inteira
 * fica de fora, "não dá para afirmar" se a faixa cruza o limite. Sem dúvida, a faixa é o próprio valor.
 */
export function vereditoDaFaixa(f: Faixa, c: Pick<Criterio, 'min' | 'max'>): 'dentro' | 'fora' | 'incerto' {
  const a = aceita(f.min, c), b = aceita(f.max, c), m = aceita(f.valor, c)
  if (a && b) return 'dentro'
  // a região aceita é um intervalo: se nenhuma ponta nem o centro atendem e a faixa não contém a região inteira, está fora
  const contem = (c.min ? f.min <= c.min.v : false) && (c.max ? f.max >= c.max.v : false)
  if (!a && !b && !m && !contem) return 'fora'
  return 'incerto'
}

export const faixaDe = (v: ValorMedida): Faixa | null =>
  v.situacao === 'ok' && v.valor !== undefined ? { valor: v.valor, min: v.valor - Z95 * (v.sigma ?? 0), max: v.valor + Z95 * (v.sigma ?? 0) } : null

export interface LinhaResultado {
  criterio: Criterio
  antes: ValorMedida
  depois: ValorMedida
  /** faixa do depois na unidade do critério (o encurtamento já descontado do outro punho) */
  faixaDepois: Faixa | null
  faixaAntes: Faixa | null
  veredito: Veredito
  motivo?: string
}

/** Encurtamento relativo: variância ulnar desta série menos a do outro punho (positivo = rádio mais curto). */
export function encurtamentoRelativo(varianciaMm: number, outroLadoMm: number): number {
  return varianciaMm - outroLadoMm
}

function faixaCriterio(caso: CasoReducao, c: Criterio, v: ValorMedida): Faixa | null {
  const f = faixaDe(v)
  if (!f || c.id !== 'encurtamento') return f
  const o = caso.varianciaOutroLadoMm
  if (o === undefined || !Number.isFinite(o)) return null
  return { valor: encurtamentoRelativo(f.valor, o), min: encurtamentoRelativo(f.min, o), max: encurtamentoRelativo(f.max, o) }
}

export function avaliarCriterio(caso: CasoReducao, c: Criterio): LinhaResultado {
  const antes = medir(caso, 'antes', c.medida), depois = medir(caso, 'depois', c.medida)
  const faixaDepois = faixaCriterio(caso, c, depois), faixaAntes = faixaCriterio(caso, c, antes)
  const base = { criterio: c, antes, depois, faixaDepois, faixaAntes }
  if (caso.extraArticular && (c.id === 'degrau' || c.id === 'afastamento')) return { ...base, veredito: 'naoSeAplica', motivo: 'Fratura marcada como extra-articular.' }
  // o ponto que a tala esconde nunca vira "normal"
  if (depois.situacao === 'invisivel') return { ...base, veredito: 'tala', motivo: depois.motivo }
  if (depois.situacao !== 'ok') return { ...base, veredito: 'falta', motivo: depois.motivo }
  if (c.id === 'encurtamento' && !faixaDepois) return { ...base, veredito: 'falta', motivo: 'Informe a variância ulnar do outro punho: o encurtamento é comparado com ele.' }
  if (!faixaDepois) return { ...base, veredito: 'falta', motivo: depois.motivo }
  return { ...base, veredito: vereditoDaFaixa(faixaDepois, c) }
}

export interface Resultado {
  conjunto: ConjuntoCriterios
  linhas: LinhaResultado[]
  /** medidas sem critério no conjunto (só referência) */
  outras: { medida: IdMedida; antes: ValorMedida; depois: ValorMedida }[]
  resumo: string
  faltaVista: string[]
}

export function avaliar(caso: CasoReducao): Resultado {
  const conjunto = CONJUNTOS[caso.conjunto]
  const linhas = conjunto.criterios.map((c) => avaliarCriterio(caso, c))
  const usadas = new Set(conjunto.criterios.map((c) => c.medida))
  const outras = ORDEM_MEDIDAS.filter((m) => !usadas.has(m) || m === 'variancia').map((m) => ({ medida: m, antes: medir(caso, 'antes', m), depois: medir(caso, 'depois', m) }))
  const faltaVista = SERIES.flatMap((s) => VISTAS.filter((v) => !caso.imagens[chaveImg(s, v)].tem).map((v) => `${v} ${s === 'antes' ? 'do antes' : 'do depois'}`))
  return { conjunto, linhas, outras, resumo: resumir(linhas, faltaVista), faltaVista }
}

/** Frase curta do desvio de um critério fora (o que mais chama atenção na leitura). */
export function fraseFora(l: LinhaResultado): string {
  const f = l.faixaDepois
  if (!f) return ''
  const v = f.valor
  switch (l.criterio.id) {
    case 'tilt': return v < 0 ? `a inclinação no perfil continua dorsal em ${fmt(Math.abs(v), 0)}°` : `a inclinação no perfil ficou volar em ${fmt(v, 0)}°`
    case 'inclinacao': return `a inclinação radial ficou em ${fmt(v, 0)}°`
    case 'encurtamento': return `o rádio ficou ${fmt(v, 1)} mm mais curto que o outro lado`
    case 'degrau': return `o degrau articular ficou em ${fmt(v, 1)} mm`
    case 'afastamento': return `o afastamento articular ficou em ${fmt(v, 1)} mm`
  }
}

/** Resumo de uma frase, por exemplo "4 de 5 critérios atendidos; o tilt continua dorsal em 12°". */
export function resumir(linhas: LinhaResultado[], faltaVista: string[] = []): string {
  const contam = linhas.filter((l) => l.veredito !== 'naoSeAplica')
  const n = (v: Veredito) => contam.filter((l) => l.veredito === v).length
  const partes: string[] = [`${n('dentro')} de ${contam.length} ${contam.length === 1 ? 'critério atendido' : 'critérios atendidos'}`]
  const fora = contam.filter((l) => l.veredito === 'fora').map(fraseFora).filter(Boolean)
  if (fora.length) partes.push(fora.join('; '))
  const resto: string[] = []
  if (n('incerto')) resto.push(`${n('incerto')} sem como afirmar pela dúvida nos pontos`)
  if (n('tala')) resto.push(`${n('tala')} não ${n('tala') === 1 ? 'avaliável' : 'avaliáveis'} com a tala`)
  if (n('falta')) resto.push(`${n('falta')} sem dado`)
  if (resto.length) partes.push(resto.join(', '))
  let frase = partes.join('; ') + '.'
  if (faltaVista.length) frase += ` Faltou: ${faltaVista.join(', ')}.`
  return frase
}

/* ------------------------------------------------------------------ imagens comparáveis */

/**
 * Greenspan, Radiologia Ortopédica, 6ª ed., cap. 7: na PA do punho o pisiforme fica sobreposto ao piramidal
 * (fig. 7.1, PDF p. 401); no perfil, o rádio e a ulna distais ficam sobrepostos (fig. 7.2, PDF p. 402).
 */
export const CRITERIO_INCIDENCIA: Record<Vista, { pergunta: string; fonte: Fonte }> = {
  PA: { pergunta: 'O pisiforme está sobreposto ao piramidal?', fonte: { livro: 'Greenspan, Radiologia Ortopédica, 6ª ed.', pagina: 'cap. 7, fig. 7.1, PDF p. 401' } },
  perfil: { pergunta: 'O rádio e a ulna distais estão sobrepostos?', fonte: { livro: 'Greenspan, Radiologia Ortopédica, 6ª ed.', pagina: 'cap. 7, fig. 7.2, PDF p. 402' } },
}
/** Diferença de largura da diáfise entre as duas séries que levanta o aviso: regra do modelo, sem fonte. */
export const LIMITE_LARGURA_DIFERENTE = 0.1

export function conferirComparaveis(caso: CasoReducao): string[] {
  const avisos: string[] = []
  for (const v of VISTAS) {
    const a = caso.imagens[chaveImg('antes', v)], d = caso.imagens[chaveImg('depois', v)]
    if (!a.tem || !d.tem) continue
    const nomeV = v === 'PA' ? 'No PA' : 'No perfil'
    if (a.incidencia && d.incidencia && a.incidencia !== d.incidencia) avisos.push(`${nomeV}, a incidência mudou entre o antes e o depois (${CRITERIO_INCIDENCIA[v].pergunta.replace('?', '')}: ${a.incidencia} no antes, ${d.incidencia === 'sim' ? 'sim' : 'não'} no depois). As medidas podem mudar só pela posição.`)
    else if (a.incidencia === 'nao' || d.incidencia === 'nao') avisos.push(`${nomeV}, ${a.incidencia === 'nao' && d.incidencia === 'nao' ? 'as duas imagens não estão' : `a imagem ${a.incidencia === 'nao' ? 'do antes' : 'do depois'} não está`} na incidência verdadeira. Compare com cuidado.`)
    // largura da diáfise: só com escala própria nas duas (com a escala transferida a largura é igual por construção)
    const ea = escalaDe(caso, 'antes', v), ed = escalaDe(caso, 'depois', v)
    const proprias = (e: InfoEscala) => e.tipo === 'regua' || e.tipo === 'arquivo'
    if (proprias(ea) && proprias(ed) && pontoOk(a, 'larA') && pontoOk(a, 'larB') && pontoOk(d, 'larA') && pontoOk(d, 'larB')) {
      const ler = (s: Serie, vv: Vista, id: IdPonto) => caso.imagens[chaveImg(s, vv)].pontos[id]?.p
      const la = dist(a.pontos.larA!.p!, a.pontos.larB!.p!) * ea.calcular(ler), ld = dist(d.pontos.larA!.p!, d.pontos.larB!.p!) * ed.calcular(ler)
      const dif = Math.abs(ld - la) / Math.max(la, ld)
      if (dif > LIMITE_LARGURA_DIFERENTE) avisos.push(`${nomeV}, a diáfise mede ${fmt(la, 1)} mm no antes e ${fmt(ld, 1)} mm no depois (${fmt(dif * 100, 0)}% de diferença): pode ser rotação, outro nível ou ampliação diferente. Limite de ${LIMITE_LARGURA_DIFERENTE * 100}%: regra do modelo, sem fonte.`)
    }
    if (ed.tipo === 'transferir') avisos.push(`${nomeV}, a escala do depois foi transferida pela diáfise: os milímetros são estimativa.`)
  }
  return avisos
}

/* ------------------------------------------------------------------ fatores de instabilidade (lembrete) */

/**
 * Lafontaine: cinco parâmetros na radiografia inicial. Green's Operative Hand Surgery, 7ª ed., cap. 15, p. 530
 * (PDF p. 608); a mesma lista em Rockwood and Green's Fractures in Adults, 10ª ed., cap. 43, PDF p. 1830, que acrescenta
 * a validação de Nesbitt (só a idade foi significativa) e a revisão de Walenkamp. Lembrete separado, não é critério de redução.
 */
export const LAFONTAINE = {
  itens: [
    { id: 'dorsal20', texto: 'Inclinação dorsal acima de 20° na radiografia inicial' },
    { id: 'cominuicao', texto: 'Cominuição dorsal' },
    { id: 'articular', texto: 'Traço articular radiocarpal' },
    { id: 'ulna', texto: 'Fratura da ulna associada' },
    { id: 'idade', texto: 'Idade acima de 60 anos' },
  ],
  fontes: [
    { livro: "Green's Operative Hand Surgery, 7ª ed.", pagina: 'cap. 15, p. 530' },
    { livro: "Rockwood and Green's Fractures in Adults, 10ª ed.", pagina: 'cap. 43, PDF p. 1830', nota: 'Três ou mais se associaram a novo desvio apesar da redução correta. Na validação de Nesbitt, só a idade foi significativa.' },
  ] as Fonte[],
} as const

/* ------------------------------------------------------------------ texto */

export function fmt(v: number, casas = 1): string {
  if (!Number.isFinite(v)) return '—'
  const r = Number(v.toFixed(casas))
  return (Object.is(r, -0) ? 0 : r).toFixed(casas).replace('.', ',')
}
/** "12° dorsal", "5° volar"; o restante com a unidade. */
export function textoValor(medida: IdMedida, v: number, comSinal = false): string {
  const un = MEDIDAS[medida].un
  if (medida === 'tilt') return `${fmt(Math.abs(v), 0)}° ${v < 0 ? 'dorsal' : 'volar'}`
  if (un === '°') return `${fmt(v, 0)}°`
  return `${comSinal && v > 0 ? '+' : ''}${fmt(v, 1)} mm`
}
export function textoFaixa(medida: IdMedida, f: Faixa): string {
  const meio = (f.max - f.min) / 2
  if (!(meio > 0.05)) return textoValor(medida, f.valor, medida === 'variancia')
  return `${textoValor(medida, f.valor, medida === 'variancia')} (± ${fmt(meio, MEDIDAS[medida].un === '°' ? 0 : 1)}${MEDIDAS[medida].un === '°' ? '°' : ' mm'})`
}
export const textoFonte = (f: Fonte) => `${f.livro}, ${f.pagina}`

export function textoProntuario(caso: CasoReducao, r: Resultado = avaliar(caso)): string {
  const l: string[] = ['Rádio distal: avaliação da redução (antes e depois com tala).', `Resumo: ${r.resumo}`, `Critérios: ${r.conjunto.nome} (${textoFonte(r.conjunto.fonte)}).`]
  const val = (v: ValorMedida, m: IdMedida) => v.situacao === 'ok' && v.valor !== undefined ? textoFaixa(m, faixaDe(v)!) : v.situacao === 'invisivel' ? 'não visível' : '—'
  for (const x of r.linhas) {
    const ant = x.criterio.id === 'encurtamento' && x.faixaAntes ? `${fmt(x.faixaAntes.valor, 1)} mm` : val(x.antes, x.criterio.medida)
    const dep = x.criterio.id === 'encurtamento' && x.faixaDepois ? `${fmt(x.faixaDepois.valor, 1)} mm` : val(x.depois, x.criterio.medida)
    l.push(`- ${x.criterio.rot}: antes ${ant}; depois ${dep}; critério ${x.criterio.texto}; ${ROTULO_VEREDITO[x.veredito]}${x.motivo && x.veredito !== 'dentro' && x.veredito !== 'fora' ? ` (${x.motivo})` : ''}.`)
  }
  for (const o of r.outras) if (o.antes.situacao === 'ok' || o.depois.situacao === 'ok') l.push(`- ${MEDIDAS[o.medida].rot}: antes ${val(o.antes, o.medida)}; depois ${val(o.depois, o.medida)}; referência ${NORMAL[o.medida].texto} (${textoFonte(NORMAL[o.medida].fonte)}).`)
  const av = conferirComparaveis(caso)
  if (av.length) l.push(...av.map((a) => `Atenção: ${a}`))
  l.push('Critérios radiográficos, sem indicação de conduta. A decisão é clínica.')
  return l.join('\n')
}
