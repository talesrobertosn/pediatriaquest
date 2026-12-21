/**
 * Motor de "Medir sozinho" por ATLAS (sem GPU, puro: roda no WebWorker do celular e nos testes do Node).
 *
 * Cada ferramenta tem casos reais com os marcos postos à mão (os atlas). Para uma radiografia nova, cada atlas da
 * mesma ferramenta é registrado a ela (registro.ts: global em pirâmide e local por marco); os atlas que encaixam
 * bem votam e cada marco sai pela mediana das propostas. A confiança de cada marco junta três coisas:
 *   - o encaixe global do melhor atlas (correlação da região dos marcos);
 *   - o casamento local da janela do marco (pico e o quanto ele se destaca do segundo pico);
 *   - a concordância entre os atlas (com um atlas só não há concordância: a confiança fica abaixo de "alta").
 * Depois, a plausibilidade da forma (o padrão de plausibilidadeMarcos.ts, aqui genérico): o conjunto de marcos
 * propostos é comparado à forma de cada atlas por um ajuste de semelhança; o marco que foge da forma perde
 * confiança. Marco abaixo de 0,45 não é colocado: fica "para você marcar".
 */
import { conferirTornozelo } from './tornozelo'
import type { Vec } from '../geometria'
import type { MarcoSugerido, ResultadoMotor } from './contrato'
import { linhaDoMarco } from './linhas'
import { preparar, type Cinza, type Preparada } from './cinza'
import { aplicar, casarLocal, escalaAfim, espelhada, registrar, registrarRegiao, type Caixa, type RegistroGlobal } from './registro'

export const VERSAO_MOTOR_ATLAS = 'atlas-3'

export interface AtlasPronto {
  id: string
  ferramenta: string
  prep: Preparada
  /** marcos do atlas em px originais da imagem do atlas */
  marcos: Record<string, Vec>
  roi: Caixa
}

/**
 * Grupos de marcos próximos (ligação simples, limiar de 22% da diagonal da região): cada grupo ganha o seu
 * registro regional. Pura; exportada para os testes.
 */
export function gruposDeMarcos(marcos: Record<string, Vec>, roi: Caixa): { ids: string[]; roi: Caixa }[] {
  const ids = Object.keys(marcos), D = Math.hypot(roi.w, roi.h), lim = 0.22 * D
  const pai = ids.map((_, i) => i), raiz = (i: number): number => (pai[i] === i ? i : (pai[i] = raiz(pai[i])))
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++)
    if (Math.hypot(marcos[ids[i]].x - marcos[ids[j]].x, marcos[ids[i]].y - marcos[ids[j]].y) < lim) pai[raiz(i)] = raiz(j)
  const g = new Map<number, string[]>()
  ids.forEach((id, i) => { const r = raiz(i); g.set(r, [...(g.get(r) ?? []), id]) })
  return [...g.values()].map((gi) => {
    const xs = gi.map((k) => marcos[k].x), ys = gi.map((k) => marcos[k].y)
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    const px = Math.max((x1 - x0) * 0.35, 0.1 * D), py = Math.max((y1 - y0) * 0.35, 0.1 * D)
    const bx0 = Math.max(roi.x, x0 - px), by0 = Math.max(roi.y, y0 - py), bx1 = Math.min(roi.x + roi.w, x1 + px), by1 = Math.min(roi.y + roi.h, y1 + py)
    return { ids: gi, roi: { x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 } }
  })
}

export interface OpcoesMotor {
  /** 'livre': tenta as duas orientações; 'nao': só a do atlas; 'sim': só espelhado (o lado de interesse trocou) */
  espelho?: 'livre' | 'nao' | 'sim'
  /** desliga o refinamento por marco (para testes e diagnóstico) */
  semLocal?: boolean
}

export interface RegistroDoAtlas { id: string; escore: number; espelho: boolean; escala: number; usado: boolean }
/** Medidas por marco que entram na confiança (para a avaliação e o diagnóstico) */
export interface DiagMarco { n: number; g: number; pico: number; distintivo: number; espalh: number; D: number; residuo?: number }
export interface ResultadoAtlas extends ResultadoMotor { porAtlas: RegistroDoAtlas[]; escoreGlobal: number; diag: Record<string, DiagMarco> }

/** Região de interesse do atlas: a caixa dos marcos com folga de 12% (mínimo de 6% da imagem de cada lado). */
export function roiDosMarcos(marcos: Record<string, Vec>, w: number, h: number): Caixa {
  const v = Object.values(marcos)
  const xs = v.map((p) => p.x), ys = v.map((p) => p.y)
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  const fx = Math.max((x1 - x0) * 0.12, w * 0.06), fy = Math.max((y1 - y0) * 0.12, h * 0.06)
  x0 = Math.max(0, x0 - fx); x1 = Math.min(w, x1 + fx); y0 = Math.max(0, y0 - fy); y1 = Math.min(h, y1 + fy)
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const mediana = (v: number[]) => { const s = [...v].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2 }

/** Ajuste de semelhança (com ou sem espelho) de `src` para `dst`, por mínimos quadrados ponderados. */
export function ajusteSemelhanca(src: Vec[], dst: Vec[], peso: number[], espelho: boolean): (p: Vec) => Vec {
  const W = peso.reduce((a, b) => a + b, 0) || 1
  const sg = espelho ? -1 : 1
  const s2 = src.map((p) => ({ x: sg * p.x, y: p.y }))
  const ms = { x: 0, y: 0 }, md = { x: 0, y: 0 }
  s2.forEach((p, i) => { ms.x += (p.x * peso[i]) / W; ms.y += (p.y * peso[i]) / W; md.x += (dst[i].x * peso[i]) / W; md.y += (dst[i].y * peso[i]) / W })
  let a = 0, b = 0, n = 0
  s2.forEach((p, i) => {
    const u = p.x - ms.x, v = p.y - ms.y, x = dst[i].x - md.x, y = dst[i].y - md.y
    a += peso[i] * (u * x + v * y); b += peso[i] * (u * y - v * x); n += peso[i] * (u * u + v * v)
  })
  const ca = n > 0 ? a / n : 1, cb = n > 0 ? b / n : 0
  return (p: Vec) => { const u = sg * p.x - ms.x, v = p.y - ms.y; return { x: md.x + ca * u - cb * v, y: md.y + cb * u + ca * v } }
}

/**
 * Resíduo de cada marco proposto em relação à forma de um atlas (em px do alvo), por ajuste de semelhança nos
 * marcos de confiança razoável. Pura; exportada para os testes.
 */
export function residuosForma(propostos: Record<string, Vec>, peso: Record<string, number>, formaAtlas: Record<string, Vec>, espelho: boolean): Record<string, number> {
  const ids = Object.keys(propostos).filter((k) => formaAtlas[k])
  if (ids.length < 3) return {}
  const T = ajusteSemelhanca(ids.map((k) => formaAtlas[k]), ids.map((k) => propostos[k]), ids.map((k) => Math.max(0.05, peso[k] ?? 0.5)), espelho)
  const out: Record<string, number> = {}
  for (const k of ids) { const q = T(formaAtlas[k]); out[k] = Math.hypot(q.x - propostos[k].x, q.y - propostos[k].y) }
  return out
}

/** Escore global mínimo para um atlas votar; e a distância dele ao melhor. */
export const LIMITES_MOTOR = {
  escoreMinimo: 0.22,
  margemDoMelhor: 0.12,
  /**
   * "Alta" DESLIGADA (14/12/2026): na avaliação deixar-um-de-fora, nenhuma combinação de encaixe, janela e
   * concordância separou os marcos com erro abaixo de 5 mm dos com 7 a 15 mm. Enquanto for assim, todo marco
   * colocado sai como "média: confira" (teto abaixo de 0,75), e alta exige 3 casos modelo concordando.
   */
  altaLiberada: false,
  tetoSemAlta: 0.74,
  /** resíduo de forma (fração da diagonal da região) acima do qual o marco perde metade da confiança */
  residuoForma: 0.06,
  /** espalhamento entre atlas (fração da diagonal) que derruba a concordância */
  espalhamento: 0.03,
  /**
   * CONFIRMAÇÃO LOCAL (PC, 14/12/2026). Regra de sanidade do modelo educacional, calibrada em 42 radiografias (26
   * da ferramenta certa com gabarito manual e 16 de outra região, em que nenhum ponto deveria aparecer) do rádio
   * distal (PA e perfil), tornozelo, pé AP e panorâmica. Antes dela, 92 dos 123 pontos colocados estavam errados:
   * o encaixe global ficava alto (até 0,85) com o atlas inteiro deslocado (eixo do rádio no 3º metacarpo, rádio
   * trocado pela ulna, pontos na borda branca do filme), e nem o encaixe, nem a concordância, nem o resíduo de forma
   * separavam acerto de erro. O único sinal que separou foi a JANELA do próprio ponto: o pico da correlação local e
   * o quanto ele se destaca do segundo pico. Um ponto só é colocado (≥ 0,45) se a janela confirmar; senão fica
   * "marque você" (teto 0,40). Validação cruzada (metade A calibra, metade B confere): 0 falso aceito em B. Conferido
   * também, sem recalibrar, no "deixa um de fora" das ferramentas com 2 ou mais casos modelo (transtrocantérica, pé
   * em perfil, quadril infantil): colocados com erro > 10 mm caíram de 42 para 5 (todos entre 10 e 11,4 mm); com os casos novos do Mac
   * (transtrocantérica 8, colo AP 3) e o perfil 1D: 36 → 6 (todos entre 10 e 12,3 mm). Custo nas 42: quase tudo
   * vira "marque você" (5 de 25 acertos continuam colocados). Melhor do que ponto errado.
   * Relatório: coordenacao/REVISOES/2026-12-14-medir-sozinho.md.
   */
  picoConfirma: 0.7,
  /** acima de 1 a correlação está numericamente errada (janela cortada pela borda): não confirma */
  picoMaximo: 1.0,
  distintivoConfirma: 0.07,
  tetoSemConfirmacao: 0.4,
  /**
   * Um ponto confirmado sozinho não basta: na avaliação, o único falso aceito que sobrou depois da janela era um
   * ponto isolado (a cabeça do 1º metatarso "achada" numa radiografia de tornozelo). Com menos de 2 pontos
   * confirmados na mesma leitura, nada é colocado.
   */
  confirmadosMinimos: 2,
  /**
   * Pontos sobre linha (eixos de diáfise, linhas.ts, ideia do Mac): encaixe local só na perpendicular (perfil 1D).
   * No deixa-um-de-fora com a regra de confirmação, a transtrocantérica passou de 32 para 69 pontos colocados (27
   * para 63 certos) e o colo AP de 2 para 5, sem falso aceito novo na régua das 42. Mas o ponto sobre linha não
   * conta para "a leitura se confirmou" (confirmadosMinimos): sem isso, o perfil do rádio confirmava num perfil
   * de joelho e o pé AP numa radiografia de tornozelo (7 falsos aceitos).
   */
  perfilPerpendicular: true,
}

/**
 * A janela local confirma o ponto? Pico da correlação entre `picoConfirma` e 1, destacado do segundo pico por
 * `distintivoConfirma`, fora da borda da busca. Sem refinamento local (diagnóstico), nunca confirma. Pura.
 */
export function janelaConfirma(pico: number, distintivo: number, borda: boolean, semLocal = false): boolean {
  const L = LIMITES_MOTOR
  return !semLocal && !borda && pico >= L.picoConfirma && pico <= L.picoMaximo && distintivo >= L.distintivoConfirma
}

/**
 * Detecta os marcos de uma radiografia nova a partir dos atlas de UMA ferramenta (todos com o mesmo conjunto
 * de marcos, ou subconjuntos dele).
 */
export function detectarPorAtlas(alvo: Preparada, atlas: AtlasPronto[], op: OpcoesMotor = {}): ResultadoAtlas {
  const t0 = Date.now()
  const flips = op.espelho === 'sim' ? [true] : op.espelho === 'nao' ? [false] : [false, true]
  const regs: { at: AtlasPronto; r: RegistroGlobal }[] = []
  const porAtlas: RegistroDoAtlas[] = []
  for (const at of atlas) {
    const r = registrar(at.prep, at.roi, alvo, { flips })
    porAtlas.push({ id: at.id, escore: r?.escore ?? -1, espelho: r ? espelhada(r.A) : false, escala: r ? escalaAfim(r.A) : 0, usado: false })
    if (r) regs.push({ at, r })
  }
  const ids = [...new Set(atlas.flatMap((a) => Object.keys(a.marcos)))]
  const melhor = Math.max(-1, ...regs.map((x) => x.r.escore))
  const avisos: string[] = []
  const vazio = (motivo: string): ResultadoAtlas => ({ marcos: ids.map((id) => ({ id, p: null, confianca: 0, motivo })), avisos, ms: Date.now() - t0, porAtlas, escoreGlobal: melhor, diag: {} })
  if (melhor < LIMITES_MOTOR.escoreMinimo) {
    avisos.push('A imagem não se parece com os casos desta ferramenta (outra incidência ou região?). Marque você.')
    return vazio('nenhum caso modelo encaixou')
  }
  const bons = regs.filter((x) => x.r.escore >= LIMITES_MOTOR.escoreMinimo && x.r.escore >= melhor - LIMITES_MOTOR.margemDoMelhor)
  // o espelho que a maioria dos bons escolheu (um atlas que votou com o outro espelho sai)
  const esp = bons.filter((x) => espelhada(x.r.A)).length * 2 > bons.length
  // atlas que levam os marcos para lugares muito diferentes do melhor não votam (a mediana de dois encaixes
  // discordantes cairia no meio, num lugar errado)
  const mesmos = bons.filter((x) => espelhada(x.r.A) === esp)
  const lider = mesmos.reduce((a, b) => (b.r.escore > a.r.escore ? b : a))
  const Dl = Math.hypot(lider.at.roi.w, lider.at.roi.h) * escalaAfim(lider.r.A)
  const votantes = mesmos.filter((x) => {
    if (x === lider) return true
    const ks = Object.keys(x.at.marcos).filter((k) => lider.at.marcos[k])
    if (!ks.length) return false
    const d = ks.reduce((s, k) => { const a = aplicar(x.r.A, x.at.marcos[k]), b = aplicar(lider.r.A, lider.at.marcos[k]); return s + Math.hypot(a.x - b.x, a.y - b.y) }, 0) / ks.length
    return d < 0.1 * Dl
  })
  if (votantes.length < mesmos.length) avisos.push('Os casos modelo discordaram entre si: valeu o que encaixou melhor.')
  for (const v of votantes) { const pa = porAtlas.find((p) => p.id === v.at.id); if (pa) pa.usado = true }
  if (esp && op.espelho === 'livre') avisos.push('Lado oposto ao dos casos modelo: a leitura foi espelhada.')

  // diagonal da região no alvo (escala das tolerâncias)
  const ref = votantes.reduce((a, b) => (b.r.escore > a.r.escore ? b : a))
  const D = Math.hypot(ref.at.roi.w, ref.at.roi.h) * escalaAfim(ref.r.A)
  const rp = Math.max(5, Math.round(0.045 * D * alvo.niveis[alvo.niveis.length - 1].f))
  const rs = Math.max(4, Math.round(0.05 * D * alvo.niveis[alvo.niveis.length - 1].f))

  // propostas de cada atlas votante, com a qualidade do casamento local
  interface Prop { p: Vec; pico: number; dist: number; borda: boolean; g: number; conferir?: (p: Vec) => { pico: number; dist: number; borda: boolean } }
  const props: Record<string, Prop[]> = {}
  for (const { at, r: rg } of votantes) for (const gr of gruposDeMarcos(at.marcos, at.roi)) {
    const r = op.semLocal ? rg : registrarRegiao(at.prep, gr.roi, alvo, rg)
    for (const id of gr.ids) {
    const q = at.marcos[id]
    const prev = aplicar(r.A, q)
    let prop: Prop = { p: prev, pico: 0, dist: 0, borda: false, g: Math.max(rg.escore, Math.min(r.escore, rg.escore + 0.15)) }
    if (!op.semLocal) {
      const par = LIMITES_MOTOR.perfilPerpendicular ? linhaDoMarco(id, Object.keys(at.marcos)) : null
      let normal: Vec | undefined
      if (par) {
        const a = aplicar(r.A, at.marcos[par[0]]), b = aplicar(r.A, at.marcos[par[1]]), n = Math.hypot(b.x - a.x, b.y - a.y)
        if (n > 1e-6) normal = { x: -(b.y - a.y) / n, y: (b.x - a.x) / n }
      }
      // A mediana pode cair entre duas bordas: confirme a janela na posição efetivamente devolvida,
      // em vez de emprestar o pico de uma proposta que ficou em outro lugar.
      prop.conferir = (final) => {
        const A = { ...r.A, tx: r.A.tx + final.x - prev.x, ty: r.A.ty + final.y - prev.y }
        const teste = casarLocal(at.prep, alvo, A, q, rp, rs, normal)
        const f = alvo.niveis[alvo.niveis.length - 1].f
        const mesmaCelula = teste && Math.round(teste.p.x * f) === Math.round(final.x * f) && Math.round(teste.p.y * f) === Math.round(final.y * f)
        return mesmaCelula ? { pico: teste.pico, dist: teste.distintivo, borda: teste.borda } : { pico: 0, dist: 0, borda: true }
      }
      const c = casarLocal(at.prep, alvo, r.A, q, rp, rs, normal)
      if (c && c.pico >= 0.35 && !c.borda) prop = { ...prop, p: c.p, pico: c.pico, dist: c.distintivo, borda: false }
      else if (c) prop = { ...prop, pico: c.pico, dist: c.distintivo, borda: c.borda }
    }
    if (prev.x < -0.05 * alvo.w || prev.y < -0.05 * alvo.h || prev.x > 1.05 * alvo.w || prev.y > 1.05 * alvo.h) continue
    ;(props[id] ??= []).push(prop)
    }
  }

  const marcos: MarcoSugerido[] = []
  const diag: Record<string, DiagMarco> = {}
  const pos: Record<string, Vec> = {}, conf: Record<string, number> = {}
  const confirmados: string[] = []
  for (const id of ids) {
    const L = props[id]
    if (!L?.length) { marcos.push({ id, p: null, confianca: 0, motivo: 'fora da imagem ou sem caso modelo' }); continue }
    const p = { x: mediana(L.map((q) => q.p.x)), y: mediana(L.map((q) => q.p.y)) }
    // espalhamento: distância média entre as propostas, duas a duas
    let soma = 0, np = 0
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { soma += Math.hypot(L[i].p.x - L[j].p.x, L[i].p.y - L[j].p.y); np++ }
    const espalh = np ? soma / np : NaN
    const g = Math.max(...L.map((q) => q.g))
    const cg = clamp01((g - 0.3) / 0.3)
    const locais = L.map((proposta) => proposta.p.x === p.x && proposta.p.y === p.y
      ? proposta // esta coordenada já foi medida pela janela original, sem novo arredondamento
      : proposta.conferir?.(p) ?? { pico: 0, dist: 0, borda: true })
    const melhorLocal = locais.reduce((a, b) => (b.pico > a.pico ? b : a))
    const cl = op.semLocal ? 0.5 : clamp01((melhorLocal.pico - 0.5) / 0.4) * (melhorLocal.borda ? 0.5 : 1)
    // concordância entre os casos modelo: o que mais separa acerto de erro na avaliação
    const cc = L.length > 1 ? Math.exp(-((espalh / (LIMITES_MOTOR.espalhamento * D)) ** 2)) : 0.35
    // ponto fora da radiografia não é colocado (antes, até 5% fora da borda ainda aparecia)
    if (p.x < 0 || p.y < 0 || p.x > alvo.w || p.y > alvo.h) { marcos.push({ id, p: null, confianca: 0, motivo: 'fora da imagem' }); continue }
    let c = 0.2 + 0.2 * cg + 0.15 * cl + 0.45 * cc
    if (!LIMITES_MOTOR.altaLiberada || L.length < 3) c = Math.min(c, LIMITES_MOTOR.tetoSemAlta)
    const confirmou = janelaConfirma(melhorLocal.pico, melhorLocal.dist, melhorLocal.borda, !!op.semLocal)
    if (!confirmou) c = Math.min(c, LIMITES_MOTOR.tetoSemConfirmacao)
    // ponto sobre linha confirma a própria posição, mas não conta para "a leitura se confirmou": o perfil de uma
    // diáfise existe em qualquer osso longo (perfil do rádio num perfil de joelho confirmava)
    else if (!(LIMITES_MOTOR.perfilPerpendicular && linhaDoMarco(id, ids))) confirmados.push(id)
    pos[id] = p; conf[id] = c
    const partes = [`${L.length} caso${L.length > 1 ? 's' : ''} modelo`, `encaixe ${Math.round(cg * 100)}%`, `janela ${Math.round(melhorLocal.pico * 100)}%`]
    if (L.length > 1) partes.push(`concordância ${Math.round(cc * 100)}%`)
    if (!confirmou) partes.push('a janela do ponto não confirmou: marque você')
    marcos.push({ id, p, confianca: c, motivo: partes.join(' · ') })
    diag[id] = { n: L.length, g: Math.max(...L.map((q) => q.g)), pico: melhorLocal.pico, distintivo: melhorLocal.dist, espalh: espalh / D, D }
  }

  // plausibilidade da forma: o marco que foge da forma de TODOS os atlas votantes perde metade da confiança
  const comPos = Object.keys(pos)
  if (comPos.length >= 4) {
    const res: Record<string, number> = {}
    for (const { at } of votantes) {
      const r = residuosForma(pos, conf, at.marcos, esp)
      for (const [k, v] of Object.entries(r)) res[k] = Math.min(res[k] ?? Infinity, v)
    }
    for (const m of marcos) {
      const r = res[m.id]
      if (r !== undefined && diag[m.id]) diag[m.id].residuo = r / D
      if (m.p && r !== undefined && r > LIMITES_MOTOR.residuoForma * D) {
        m.confianca *= 0.5
        m.motivo = `${m.motivo} · fora da forma esperada (${Math.round((r / D) * 100)}% da região)`
      }
    }
  }
  if (confirmados.length < LIMITES_MOTOR.confirmadosMinimos) {
    for (const m of marcos) if (m.p && m.confianca > LIMITES_MOTOR.tetoSemConfirmacao) {
      m.confianca = LIMITES_MOTOR.tetoSemConfirmacao
      m.motivo = `${m.motivo} · só ${confirmados.length} ponto${confirmados.length === 1 ? '' : 's'} confirmado${confirmados.length === 1 ? '' : 's'} na leitura: marque você`
    }
    avisos.push('A leitura automática não se confirmou nesta radiografia: marque os pontos você (o guia mostra onde).')
  }
  if (melhor < 0.35) avisos.push('Encaixe fraco com os casos modelo: confira tudo com atenção.')
  if (atlas.some(a => a.ferramenta === 'tornozelo')) {
    avisos.push('Tornozelo AP. Marque os espaços claros à mão. As sugestões exigem revisão.')
    return { marcos: conferirTornozelo(alvo, marcos, melhor), avisos, ms: Date.now() - t0, porAtlas, escoreGlobal: melhor, diag }
  }
  return { marcos, avisos, ms: Date.now() - t0, porAtlas, escoreGlobal: melhor, diag }
}

/** Atlas pronto para o motor a partir da imagem em cinza (já no tamanho dos marcos) e dos marcos. */
export function prepararAtlas(id: string, ferramenta: string, cinza: Cinza, marcos: Record<string, Vec>): AtlasPronto {
  return { id, ferramenta, prep: preparar(cinza), marcos, roi: roiDosMarcos(marcos, cinza.w, cinza.h) }
}
