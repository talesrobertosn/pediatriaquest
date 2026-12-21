/**
 * De cada ferramenta para o tutorial: a radiografia do caso pronto e os marcos que ele já tem (`inicial` da Config
 * das fraturas, os lados do caso do joelho, o plano A de exemplo da ATQ). Nenhum dado novo de geometria e nenhuma
 * conta nova: as medidas da conferência usam as funções da própria tela.
 */
import { ajustarCirculo, dist, type Vec } from '../../nucleo/geometria'
import { avaliarAlinhamento, type MarcosMembro } from '../../nucleo/membro'
import { avaliar, type Lado, type Plano } from '../../nucleo/plano'
import { desserializar } from '../../nucleo/historico'
import type { Caso as CasoJoelho, ChaveM } from '../../modulos/casoPanoramica'
import { nomeMarco } from '../../modulos/nomesMarcos'
import type { Config } from '../fraturas/Fratura'
import type { Medida } from '../Tela'
import type { Regiao } from '../VisorSvg'
import { fraseDoPonto } from './frases'
import { figuraDoPonto } from './figuraPerfilRD'
import type { FonteTutorial, Livre, PontoTut } from './tipos'

const eCal = (k: string) => k === 'calA' || k === 'calB'
const f1 = (v: number | undefined) => (v !== undefined && Number.isFinite(v) ? v.toFixed(1).replace('.', ',') : '—')

/** a sub-imagem (vista) que contém o ponto */
export function vistaDe(imagens: FonteTutorial['imagens'], p: Vec, altura: number): Regiao {
  const im = imagens.find((i) => p.x >= i.x && p.x <= i.x + i.w) ?? imagens[0]
  return im ? { x: im.x, y: 0, w: im.w, h: Math.min(altura, im.h) } : { x: 0, y: 0, w: 1, h: 1 }
}

/** a região mostrada: a dada (ou a caixa dos pontos), com lado mínimo e dentro da vista do ponto */
export function regiaoComFolga(pts: Vec[], vista: Regiao, dada?: Regiao, minFrac = 0.34): Regiao {
  let r: Regiao
  if (dada) r = { ...dada }
  else {
    const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y)
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    const f = Math.max(x1 - x0, y1 - y0) * 0.35
    r = { x: x0 - f, y: y0 - f, w: x1 - x0 + 2 * f, h: y1 - y0 + 2 * f }
  }
  // a região dada (o foco da etapa) às vezes não contém todos os pontos: estende até eles, com folga
  if (dada && pts.length) {
    const m = Math.max(vista.w, vista.h) * 0.05
    const x0 = Math.min(r.x, ...pts.map((q) => q.x - m)), y0 = Math.min(r.y, ...pts.map((q) => q.y - m))
    const x1 = Math.max(r.x + r.w, ...pts.map((q) => q.x + m)), y1 = Math.max(r.y + r.h, ...pts.map((q) => q.y + m))
    r = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
  }
  // contexto: o recorte nunca cobre menos que ~45 % da menor dimensão da imagem (o osso inteiro em volta do ponto)
  const min = Math.max(Math.max(vista.w, vista.h) * minFrac, Math.min(vista.w, vista.h) * 0.45)
  if (r.w < min) { r.x -= (min - r.w) / 2; r.w = min }
  if (r.h < min) { r.y -= (min - r.h) / 2; r.h = min }
  // dentro da vista (sem cortar o que couber)
  r.w = Math.min(r.w, vista.w); r.h = Math.min(r.h, vista.h)
  r.x = Math.max(vista.x, Math.min(vista.x + vista.w - r.w, r.x))
  r.y = Math.max(vista.y, Math.min(vista.y + vista.h - r.h, r.y))
  return r
}

/** pontos de eixo (meio da diáfise, eixo do osso): o lugar ao longo do eixo é livre dentro do trecho */
const RE_EIXO = /meio d[ao]s? (diáfise|falange)|no eixo d|marque o eixo|marque a diáfise|eixo d[ao] (rádio|fêmur|tálus|calcâneo|úmero|tíbia|metatarso)/i
/** três pontos no contorno: qualquer ponto do círculo serve */
const RE_CONTORNO = /contorno|borda da cabeça/i

function livresDaEtapa(acao: string, marcos: string[], p: Record<string, Vec>): Record<string, Livre> {
  const out: Record<string, Livre> = {}
  const ms = marcos.filter((k) => p[k])
  if (RE_CONTORNO.test(acao) && ms.length >= 3) {
    // "três pontos no contorno" vêm primeiro na etapa; um quarto ponto (ex.: o traço) não é do contorno
    const cont = ms.slice(0, 3), c = ajustarCirculo(cont.map((k) => p[k]))
    for (const k of cont) out[k] = { tipo: 'circulo', c: c.centro, r: c.raio }
  } else if (RE_EIXO.test(acao) && ms.length % 2 === 0) {
    for (let i = 0; i < ms.length; i += 2) {
      const a = p[ms[i]], b = p[ms[i + 1]]
      out[ms[i]] = { tipo: 'reta', a, b }; out[ms[i + 1]] = { tipo: 'reta', a, b }
    }
  }
  return out
}

/** Ferramentas das fraturas (Fratura.tsx): os marcos `inicial` da Config, etapa por etapa. null sem imagem. */
export function fonteDeConfig(chave: string, c: Config, titulo: string): FonteTutorial | null {
  if (c.semImagem || !c.imagens.length) return null
  const rota = chave.split(':')[0]
  const p = c.inicial
  const pontos: PontoTut[] = []
  for (const e of c.etapas.slice(1, -1)) {
    const ms = e.marcos.filter((k) => !eCal(k) && p[k])
    if (!ms.length) continue
    const livres = livresDaEtapa(e.acao, ms, p)
    const vista = vistaDe(c.imagens, p[ms[0]], c.altura)
    const regiao = regiaoComFolga(ms.map((k) => p[k]), vista, c.foco?.(e))
    ms.forEach((k, i) => pontos.push({
      id: k, vista: e.vista, nome: c.rotulos?.[k] ?? `${e.titulo}, ponto ${i + 1}`, frase: fraseDoPonto(rota, k, e.acao), p: p[k], regiao, grupo: e.titulo, livre: livres[k], figura: figuraDoPonto(rota, k),
    }))
  }
  if (!pontos.length) return null
  const temCal = !!(p.calA && p.calB) && dist(p.calA, p.calB) > 0
  const parafuso = !!c.escalaParafuso
  const mm = c.regua?.mm ?? 25
  const mmPorPx = temCal && !parafuso ? mm / dist(p.calA, p.calB) : undefined
  const opc = { ...(c.opcoes ?? {}), ...(c.implante?.opcoes ?? {}) }
  const gabarito = { ...p, ...(c.implante?.inicial ?? {}) }
  const escalaMed = (q: Record<string, Vec>) => (parafuso ? 1 / dist(q.calA, q.calB) : temCal ? mm / dist(q.calA, q.calB) : NaN)
  return {
    ferramenta: chave, titulo, imagens: c.imagens, largura: c.largura, altura: c.altura, pontos, gabarito, mmPorPx, escalaExemplo: !c.regua,
    medidas: (q) => { try { return c.medidas(q, escalaMed(q), false, opc) } catch { return [] } },
    linhas: c.linhas.filter(([a, b]) => !eCal(a) && !eCal(b)).map(([a, b]) => [a, b]),
    credito: c.credito,
  }
}

const ORDEM_JOELHO: ChaveM[] = ['quadril', 'condiloMedial', 'condiloLateral', 'joelhoFemur', 'planaltoMedial', 'planaltoLateral', 'joelhoTibia', 'tornozelo']

/** Joelho (panorâmica em carga): os 8 pontos do lado do caso. */
export function fonteJoelho(caso: CasoJoelho, lado: 'D' | 'E' = 'D', ident: { ferramenta: string; titulo: string } = { ferramenta: 'joelho', titulo: 'Joelho' }): FonteTutorial | null {
  const g = caso.lados[lado]
  if (!g) return null
  const vista: Regiao = { x: 0, y: 0, w: caso.largura, h: caso.altura }
  const xs = [g.planaltoLateral.x, g.planaltoMedial.x, g.condiloLateral.x, g.condiloMedial.x]
  const larg = Math.max(...xs) - Math.min(...xs), j = g.joelhoTibia ?? g.joelhoFemur
  const joelho = regiaoComFolga([], vista, { x: Math.min(...xs) - larg * 0.9, y: j.y - larg * 1.5, w: larg * 2.8, h: larg * 3 }, 0.2)
  const emVolta = (q: Vec) => regiaoComFolga([q], vista, { x: q.x - larg * 1.6, y: q.y - larg * 1.6, w: larg * 3.2, h: larg * 3.2 }, 0.2)
  const pontos: PontoTut[] = ORDEM_JOELHO.filter((k) => g[k]).map((k) => ({
    id: k, vista: 'Panorâmica em carga', nome: nomeMarco(k), frase: fraseDoPonto('joelho', k), p: g[k],
    regiao: k === 'quadril' || k === 'tornozelo' ? emVolta(g[k]) : joelho, grupo: k === 'quadril' ? 'Quadril' : k === 'tornozelo' ? 'Tornozelo' : 'Joelho',
  }))
  const mmPorPx = caso.regua ? caso.regua.mm / dist(caso.regua.a, caso.regua.b) : caso.mmPorPxPadrao
  const medidas = (q: Record<string, Vec>): Medida[] => {
    const x = avaliarAlinhamento(q as unknown as MarcosMembro, mmPorPx)
    return [{ rot: 'Eixo do membro', val: f1(x.hka180), un: '°' }, { rot: 'Linha de carga', val: f1(x.wblPct), un: '%' },
      { rot: 'mLDFA', val: f1(x.mLDFA), un: '°' }, { rot: 'mMPTA', val: f1(x.mMPTA), un: '°' }, { rot: 'JLCA', val: f1(x.JLCA), un: '°' }]
  }
  return {
    ferramenta: ident.ferramenta, titulo: ident.titulo, imagens: [{ url: caso.arquivo, x: 0, w: caso.largura, h: caso.altura }], largura: caso.largura, altura: caso.altura,
    pontos, gabarito: g as Record<string, Vec>, mmPorPx, escalaExemplo: !caso.regua, medidas,
    linhas: [['condiloMedial', 'condiloLateral'], ['planaltoMedial', 'planaltoLateral'], ['quadril', 'joelhoFemur'], ['joelhoTibia', 'tornozelo']],
  }
}

/** O plano de exemplo já informa as dimensões. A imagem só é baixada ao exibir o tutorial ou guia. */
export async function fonteAtq(base: string, arquivo: string, planoArq: string): Promise<FonteTutorial | null> {
  const resposta = await fetch(`${base}casos/${planoArq}`)
  const { planos, imagem } = desserializar(await resposta.text())
  if (!(imagem?.larguraPx > 0 && imagem.alturaPx > 0) || !planos[0]) return null
  return fonteDoPlanoAtq(planos[0], `${base}casos/${arquivo}`, imagem.larguraPx, imagem.alturaPx)
}

/** (separada para o teste) os pontos da ATQ a partir de um plano */
export function fonteDoPlanoAtq(plano: Plano, url: string, w: number, h: number): FonteTutorial | null {
  const L: Lado = plano.lado, m = plano.marcos, q = m[L]
  if (!m.lagrimaD || !m.lagrimaE || q.bordaCabeca.length < 3) return null
  const vista: Regiao = { x: 0, y: 0, w, h }
  const lagrimas = regiaoComFolga([m.lagrimaD, m.lagrimaE], vista, undefined, 0.3)
  const lado = [...q.bordaCabeca, q.trocanterMenor, q.eixoProximal, q.eixoDistal, q.meioColo, q.bordaLateralAcetabulo].filter((x): x is Vec => !!x)
  const quadril = regiaoComFolga(lado, vista, undefined, 0.3)
  const circ = ajustarCirculo(q.bordaCabeca)
  // três pontos espalhados no contorno (o primeiro, o do meio e o último)
  const bc = q.bordaCabeca, tres = [bc[0], bc[Math.floor(bc.length / 2)], bc[bc.length - 1]]
  const ladoTxt = L === 'D' ? 'direito' : 'esquerdo', ladaTxt = L === 'D' ? 'direita' : 'esquerda'
  const pt = (id: string, nome: string, p: Vec | undefined, regiao: Regiao, grupo: string, livre?: Livre): PontoTut[] =>
    p ? [{ id, vista: 'AP da pelve', nome, frase: fraseDoPonto('quadril', id), p, regiao, grupo, livre }] : []
  const eixo: Livre | undefined = q.eixoProximal && q.eixoDistal ? { tipo: 'reta', a: q.eixoProximal, b: q.eixoDistal } : undefined
  const pontos = [
    ...pt('lagrimaD', 'Lágrima direita', m.lagrimaD, lagrimas, 'Lágrimas'),
    ...pt('lagrimaE', 'Lágrima esquerda', m.lagrimaE, lagrimas, 'Lágrimas'),
    ...tres.flatMap((p, i) => pt(`cabeca${i + 1}`, `Cabeça ${ladaTxt}, borda ${i + 1}`, p, quadril, 'Cabeça', { tipo: 'circulo', c: circ.centro, r: circ.raio })),
    ...pt('trocanterMenor', `Trocânter menor ${ladoTxt}`, q.trocanterMenor, quadril, 'Trocânter'),
    ...pt('eixoProximal', 'Eixo do fêmur, alto', q.eixoProximal, quadril, 'Eixo', eixo),
    ...pt('eixoDistal', 'Eixo do fêmur, baixo', q.eixoDistal, quadril, 'Eixo', eixo),
    ...pt('meioColo', 'Meio do colo', q.meioColo, quadril, 'Colo'),
    ...pt('bordaLateralAcetabulo', 'Teto do acetábulo, borda lateral', q.bordaLateralAcetabulo, quadril, 'Teto'),
  ]
  const gabarito: Record<string, Vec> = Object.fromEntries(pontos.map((x) => [x.id, x.p]))
  // as medidas da conferência: o mesmo avaliar() da tela, com os pontos da pessoa no lugar dos do exemplo
  const medidas = (pp: Record<string, Vec>): Medida[] => {
    const n = structuredClone(plano)
    n.marcos.lagrimaD = pp.lagrimaD; n.marcos.lagrimaE = pp.lagrimaE
    const nq = n.marcos[L]
    nq.trocanterMenor = pp.trocanterMenor; nq.eixoProximal = pp.eixoProximal; nq.eixoDistal = pp.eixoDistal; nq.meioColo = pp.meioColo; nq.bordaLateralAcetabulo = pp.bordaLateralAcetabulo
    const mudou = [1, 2, 3].some((i) => pp[`cabeca${i}`] && dist(pp[`cabeca${i}`], gabarito[`cabeca${i}`]) > 0.01)
    if (mudou) nq.bordaCabeca = [1, 2, 3].map((i) => pp[`cabeca${i}`])
    try {
      const a = avaliar(n)
      return [{ rot: 'Discrepância (pré)', val: f1(a.discrepanciaPreMm), un: 'mm' }]
    } catch { return [] }
  }
  return {
    ferramenta: 'quadril', titulo: 'Prótese do quadril', imagens: [{ url, x: 0, w, h }], largura: w, altura: h, pontos, gabarito,
    mmPorPx: plano.calibracao.mmPorPx, escalaExemplo: true, medidas, linhas: [['lagrimaD', 'lagrimaE'], ['eixoProximal', 'eixoDistal']],
  }
}

/**
 * Fonte simples para as telas com poucos marcos (joelho curto, perfil, planalto): a radiografia do caso pronto e os
 * marcos que ele já traz, agrupados nas etapas do próprio módulo. Sem conta nova: as medidas ficam na tela.
 */
export function fonteDeEtapas(o: {
  ferramenta: string; titulo: string; url: string; largura: number; altura: number
  marcos: Record<string, Vec>
  etapas: { titulo: string; marcos: string[]; frase: string }[]
  nomes?: Record<string, string>
  mmPorPx?: number; escalaExemplo?: boolean; credito?: string
}): FonteTutorial | null {
  const vista: Regiao = { x: 0, y: 0, w: o.largura, h: o.altura }
  const pontos: PontoTut[] = []
  for (const e of o.etapas) {
    const ms = e.marcos.filter((k) => o.marcos[k])
    if (!ms.length) continue
    const regiao = regiaoComFolga(ms.map((k) => o.marcos[k]), vista, undefined, 0.3)
    ms.forEach((k) => pontos.push({ id: k, nome: o.nomes?.[k] ?? nomeMarco(k), frase: fraseDoPonto(o.ferramenta, k, e.frase), p: o.marcos[k], regiao, grupo: e.titulo }))
  }
  if (!pontos.length) return null
  return {
    ferramenta: o.ferramenta, titulo: o.titulo, imagens: [{ url: o.url, x: 0, w: o.largura, h: o.altura }], largura: o.largura, altura: o.altura,
    pontos, gabarito: o.marcos, mmPorPx: o.mmPorPx, escalaExemplo: o.escalaExemplo, credito: o.credito,
  }
}
