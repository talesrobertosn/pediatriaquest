/**
 * Placas e parafusos em 2D (projeção radiográfica).
 *
 * A placa é um template em mm no SEU referencial (x ao longo do eixo da placa,
 * y na largura), posicionado na imagem por origem (px), rotação e lateralidade
 * (espelhamento), exatamente como a haste femoral: T(origem)·R·S(1/mmPorPx)·S(espelho).
 * Nunca há escala livre: trocar o zoom ou a calibração não muda o tamanho real.
 *
 * Cada orifício tem centro (mm), tipo e direção nominal do parafuso no plano
 * da imagem, com o limite de angulação do tipo:
 *  - 'bloqueado-fixo': ângulo fixo (desvio sempre 0);
 *  - 'bloqueado-variavel': cone de ± limite;
 *  - 'convencional' e 'combinado': cone de ± limite.
 * Os limites e as dimensões dos templates GENÉRICOS daqui são educacionais e
 * não representam nenhum produto comercial.
 *
 * Parafuso vinculado: entrada = centro do orifício transformado; direção =
 * direção nominal do orifício girada pela placa + desvio (limitado ao cone).
 * Ao mover a placa, ele acompanha. Ao mudar o comprimento, a entrada fica e
 * só a ponta se move. Parafuso livre: entrada e ângulo próprios na imagem.
 */
import { CATALOGO_COMERCIAL } from './comercial'
import { aplicar, compor, escala, girar, radianos, rotacao, soma, esc, sub, translacao, unit, dist, cruz, ponto, type Afim, type Vec } from './geometria'
import { dentro } from './fragmentos'

export type TipoFuro = 'bloqueado-fixo' | 'bloqueado-variavel' | 'convencional' | 'combinado'

export interface FuroTemplate {
  id: string
  centroMm: Vec
  tipo: TipoFuro
  /** Direção nominal do parafuso no referencial da placa, em graus a partir do +x da placa. */
  direcaoNominalGraus: number
  /** Meio-ângulo do cone permitido. 0 para ângulo fixo. */
  limiteGraus: number
  diametrosParafusoMm: number[]
}

export interface PlacaTemplate {
  id: string
  nome: string
  procedencia: 'generico-educacional' | 'fabricante-licenciado' | 'importado-pelo-usuario'
  fonte: string
  versao: string
  espessuraMm: number
  contornoMm: Vec[]
  /** Passagens auxiliares de fio na cabeça, sem vínculo com parafusos. */
  furosDeFioMm?: Vec[]
  furos: FuroTemplate[]
}

export interface PosePlaca {
  templateId: string
  origem: Vec
  anguloGraus: number
  espelhar: boolean
}

export type TipoParafuso =
  | 'cortical' | 'esponjoso' | 'bloqueado' | 'canulado' | 'interfragmentario' | 'sem-cabeca'

export interface Parafuso {
  id: string
  tipo: TipoParafuso
  diametroMm: number
  comprimentoMm: number
  /** Vínculo opcional: placa (índice do plano) e orifício. */
  placaId?: string
  furoId?: string
  /** Desvio em relação à direção nominal (vinculado) — limitado ao cone. */
  desvioGraus: number
  /** Parafuso livre: entrada (px) e ângulo absoluto na imagem. */
  entrada?: Vec
  anguloGraus?: number
}

export function matrizPlaca(p: PosePlaca, mmPorPx: number): Afim {
  return compor(translacao(p.origem.x, p.origem.y), compor(rotacao(radianos(p.anguloGraus)), compor(escala(1 / mmPorPx), escala(1, p.espelhar ? -1 : 1))))
}

export function contornoPlacaImg(t: PlacaTemplate, p: PosePlaca, mmPorPx: number): Vec[] {
  const M = matrizPlaca(p, mmPorPx)
  return t.contornoMm.map((q) => aplicar(M, q))
}

export function limitarAoCone(desvio: number, furo: FuroTemplate): number {
  if (furo.tipo === 'bloqueado-fixo') return 0
  return Math.max(-furo.limiteGraus, Math.min(furo.limiteGraus, desvio))
}

export interface GeometriaParafuso {
  entrada: Vec
  direcao: Vec
  ponta: Vec
  desvioAplicadoGraus: number
  limitado: boolean
}

/** Geometria do parafuso na imagem (px). */
export function geometriaParafuso(
  s: Parafuso,
  mmPorPx: number,
  placas: { pose: PosePlaca & { id: string }; template: PlacaTemplate }[],
): GeometriaParafuso {
  if (s.placaId && s.furoId) {
    const pl = placas.find((x) => x.pose.id === s.placaId)
    if (!pl) throw new Error(`Placa ${s.placaId} não encontrada`)
    const furo = pl.template.furos.find((f) => f.id === s.furoId)
    if (!furo) throw new Error(`Orifício ${s.furoId} não existe na placa`)
    const M = matrizPlaca(pl.pose, mmPorPx)
    const entrada = aplicar(M, furo.centroMm)
    const desvio = limitarAoCone(s.desvioGraus, furo)
    // direção no referencial da placa (nominal + desvio), levada à imagem pela
    // mesma matriz da placa: rotação e espelhamento ficam automaticamente certos
    const local = girar({ x: 1, y: 0 }, radianos(furo.direcaoNominalGraus + desvio))
    const dir = unit(sub(aplicar(M, soma(furo.centroMm, local)), entrada))
    return { entrada, direcao: dir, ponta: soma(entrada, esc(dir, s.comprimentoMm / mmPorPx)), desvioAplicadoGraus: desvio, limitado: desvio !== s.desvioGraus }
  }
  if (!s.entrada || s.anguloGraus === undefined) throw new Error('Parafuso livre precisa de entrada e ângulo')
  const dir = girar({ x: 1, y: 0 }, radianos(s.anguloGraus))
  return { entrada: s.entrada, direcao: dir, ponta: soma(s.entrada, esc(dir, s.comprimentoMm / mmPorPx)), desvioAplicadoGraus: 0, limitado: false }
}

/** Primeira saída do raio (entrada → direção) de dentro do polígono do osso. Distância em px ou null. */
export function saidaDoOsso(entrada: Vec, direcao: Vec, osso: Vec[]): number | null {
  let melhor: number | null = null
  for (let i = 0; i < osso.length; i++) {
    const a = osso[i], b = osso[(i + 1) % osso.length]
    const e = sub(b, a)
    const den = cruz(direcao, e)
    if (Math.abs(den) < 1e-12) continue
    const w = sub(a, entrada)
    const t = cruz(w, e) / den // distância ao longo do raio
    const u = cruz(w, direcao) / den // posição no segmento
    if (t > 1e-9 && u >= 0 && u <= 1) {
      // só conta saída (o raio estava dentro logo antes do ponto)
      const antes = soma(entrada, esc(direcao, t - 1e-6))
      if (dentro(antes, osso) && (melhor === null || t > melhor)) melhor = t
    }
  }
  return melhor
}

/** Comprimentos do catálogo genérico (mm): 10–60 de 2 em 2, 65–100 de 5 em 5. */
export const COMPRIMENTOS_GENERICOS = [...CATALOGO_COMERCIAL.usual]

/**
 * Sugestão de comprimento: distância da entrada até a saída da cortical
 * oposta (convertida para mm) + margem de saída, arredondada PARA BAIXO no
 * catálogo (nunca passar do medido + margem). A margem é CONFIGURÁVEL por contexto e aparece
 * rotulada na tela: a regra "bicortical + 1–2 roscas" não foi achada em fonte
 * primária (nota 16). O padrão 2 mm é só um valor inicial de demonstração.
 */
export function sugerirComprimento(entrada: Vec, direcao: Vec, osso: Vec[], mmPorPx: number, margemMm = 2, catalogo = COMPRIMENTOS_GENERICOS): { medidoMm: number; sugeridoMm: number } | null {
  const t = saidaDoOsso(entrada, direcao, osso)
  if (t === null) return null
  const medido = t * mmPorPx
  const alvo = medido + margemMm
  // arredonda SEMPRE para baixo: o maior comprimento que não passa de medido + margem
  const cabem = catalogo.filter((c) => c <= alvo + 1e-9)
  const sugerido = cabem.length ? cabem[cabem.length - 1] : catalogo[0]
  return { medidoMm: medido, sugeridoMm: sugerido }
}

export interface AlertaParafuso { parafusoId: string; texto: string }

/** Alertas 2D: ponta fora do osso além da margem e cruzamento entre parafusos. Não garantem nada em 3D. */
export function alertasParafusos(geos: { id: string; g: GeometriaParafuso }[], osso: Vec[] | undefined, mmPorPx: number, toleranciaMm = 3): AlertaParafuso[] {
  const al: AlertaParafuso[] = []
  if (osso) {
    for (const { id, g } of geos) {
      if (!dentro(g.ponta, osso)) {
        const t = saidaDoOsso(g.entrada, g.direcao, osso)
        const total = dist(g.entrada, g.ponta)
        const excesso = t === null ? total * mmPorPx : (total - t) * mmPorPx
        if (excesso > toleranciaMm) al.push({ parafusoId: id, texto: `Ponta ${excesso.toFixed(1)} mm além da cortical (na projeção).` })
      }
    }
  }
  for (let i = 0; i < geos.length; i++) for (let j = i + 1; j < geos.length; j++) {
    if (segmentosCruzam(geos[i].g.entrada, geos[i].g.ponta, geos[j].g.entrada, geos[j].g.ponta)) {
      al.push({ parafusoId: geos[i].id, texto: `Cruza o parafuso ${geos[j].id} na projeção (pode não colidir em 3D).` })
    }
  }
  return al
}

export function segmentosCruzam(a: Vec, b: Vec, c: Vec, d: Vec): boolean {
  const o = (p: Vec, q: Vec, r: Vec) => Math.sign(cruz(sub(q, p), sub(r, p)))
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0
}

export interface ItemMaterial { descricao: string; quantidade: number }

/** Lista de materiais planejados (estimativa pré-operatória). */
export function listaDeMateriais(placas: { template: PlacaTemplate }[], parafusos: Parafuso[]): ItemMaterial[] {
  const mapa = new Map<string, number>()
  for (const p of placas) mapa.set(`Placa: ${p.template.nome}`, (mapa.get(`Placa: ${p.template.nome}`) ?? 0) + 1)
  for (const s of parafusos) {
    const k = `Parafuso ${s.tipo} ${s.diametroMm.toFixed(1).replace('.', ',')} × ${s.comprimentoMm} mm`
    mapa.set(k, (mapa.get(k) ?? 0) + 1)
  }
  return [...mapa.entries()].sort((a, b) => a[0].localeCompare(b[0], 'pt')).map(([descricao, quantidade]) => ({ descricao, quantidade }))
}

// --------------------------------------------------------------- templates genéricos

/**
 * Placa lateral de tíbia proximal GENÉRICA (educacional): cabeça alargada com
 * fileira de orifícios para parafusos subcondrais em jangada e diáfise com
 * orifícios a cada 13 mm. Referencial: x ao longo da diáfise (distal +),
 * y para o lado ósseo (medial +, antes do espelhamento). Medidas ilustrativas.
 */
function placaTibiaProximal(bloqueada: boolean): PlacaTemplate {
  const furosDiafise = 5
  const contorno: Vec[] = [
    { x: -32, y: -3 }, { x: -36, y: 2 }, { x: -34, y: 6 }, { x: -8, y: 6 }, { x: 0, y: 4 },
    { x: 15 + 13 * (furosDiafise - 1), y: 4 }, { x: 19 + 13 * (furosDiafise - 1), y: 0 },
    { x: 15 + 13 * (furosDiafise - 1), y: -4 }, { x: 0, y: -4 }, { x: -8, y: -6 },
  ]
  const tipoCabeca: TipoFuro = bloqueada ? 'bloqueado-fixo' : 'convencional'
  const tipoDiafise: TipoFuro = bloqueada ? 'combinado' : 'convencional'
  const cabeca: FuroTemplate[] = [-30, -24, -18, -12].map((x, i) => ({
    id: `C${i + 1}`, centroMm: { x, y: 0 }, tipo: tipoCabeca,
    // parafusos subcondrais: paralelos à linha articular ≈ perpendiculares à diáfise
    direcaoNominalGraus: 90, limiteGraus: bloqueada ? 0 : 20, diametrosParafusoMm: [3.5, 5.0],
  }))
  const diafise: FuroTemplate[] = Array.from({ length: furosDiafise }, (_, i) => ({
    id: `D${i + 1}`, centroMm: { x: 15 + 13 * i, y: 0 }, tipo: tipoDiafise,
    direcaoNominalGraus: 90, limiteGraus: bloqueada ? 0 : 25, diametrosParafusoMm: [3.5, 5.0],
  }))
  return {
    id: bloqueada ? 'edu-placa-tibia-proximal-lateral-bloqueada' : 'edu-placa-tibia-proximal-lateral-convencional',
    nome: bloqueada ? 'Placa lateral de tíbia proximal bloqueada (genérica educacional)' : 'Placa lateral de tíbia proximal convencional em L (genérica educacional)',
    procedencia: 'generico-educacional',
    fonte: 'Geometria ilustrativa do OrtoQuestões; não corresponde a produto comercial.',
    versao: '0.1.0',
    espessuraMm: bloqueada ? 3.5 : 2.5,
    contornoMm: contorno,
    furosDeFioMm: [{ x: -32, y: 3.5 }, { x: -10, y: -3.6 }],
    furos: [...cabeca, ...diafise],
  }
}

export const PLACAS_GENERICAS: PlacaTemplate[] = [placaTibiaProximal(false), placaTibiaProximal(true)]

export function templatePlaca(id: string): PlacaTemplate {
  const t = PLACAS_GENERICAS.find((p) => p.id === id)
  if (!t) throw new Error(`Template de placa desconhecido: ${id}`)
  return t
}

export const projetar = (p: Vec, a: Vec, d: Vec) => ponto(sub(p, a), d)

/**
 * Quanto do contorno da placa (em mm) passa da borda inferior da radiografia. O trecho fora do campo
 * não é desenhado nem extrapolado: a tela só sinaliza o limite. Retorna também o intervalo em x da
 * placa na borda, para a marcação.
 */
export function placaForaDoCampo(t: PlacaTemplate, p: PosePlaca, mmPorPx: number, alturaImg: number): { mm: number; x0: number; x1: number } | null {
  const c = contornoPlacaImg(t, p, mmPorPx)
  const fora = c.filter((q) => q.y > alturaImg)
  if (!fora.length) return null
  const mm = (Math.max(...fora.map((q) => q.y)) - alturaImg) * mmPorPx
  const perto = c.filter((q) => q.y > alturaImg - 40)
  return { mm, x0: Math.min(...perto.map((q) => q.x)), x1: Math.max(...perto.map((q) => q.x)) }
}
