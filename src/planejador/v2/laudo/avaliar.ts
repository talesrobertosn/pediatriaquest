import { direcaoHka } from '../joelho/eixo'
/**
 * Laudo (DIRETOR, seção 3): lê os cartões de medida que a tela já calculou (nada é recalculado aqui) e o JSON da
 * ferramenta, e devolve por medida a faixa, a frase e o "limítrofe" pelo erro de medida; a classificação sugerida com
 * o critério à vista; a síntese; o que os livros descrevem (com fonte); e, no pós-operatório, a avaliação do implante.
 * Puro: sem React, sem DOM. Testado em planejador/testes/laudoAvaliar.test.ts.
 */
import type { Classe, DadosLaudo, DefClassificacao, DefMedida, Faixa, Fonte, ItemConduta, MedidaLida, RegraSintese, Status } from './tipos'

export type Lado = 'D' | 'E'
export interface LinhaLaudo {
  /** id da medida no JSON (null: cartão sem referência no laudo) */
  id: string | null
  rot: string
  /** nome curto para o texto: a sigla do JSON quando há ("HVA"), senão o rótulo da tela sem o lado */
  sigla: string
  lado?: Lado
  val: string
  nota?: string
  chaveFaixa?: string
  un: string
  num: number | null
  texto: string
  def?: DefMedida
  status: Status
  /** status da faixa, antes do "limítrofe" pelo erro de medida */
  statusFaixa: Status
  faixa?: Faixa
  grau?: string
  frase: string
  faixaTexto: string
  limitrofe?: { corte: number; erro: number; texto: string }
  /** mm com a escala de exemplo: selo "≈ aproximado" */
  aproximado: boolean
  /** em diâmetros do parafuso (sem o diâmetro real digitado): não dá para comparar com a faixa em mm */
  emDiametros: boolean
  posOp: boolean
  primaria: boolean
}
// AB-17: Green informa o valor aproximado. A tolerância que aciona o alerta é do modelo.
export const alertaGota = (l: LinhaLaudo) => l.id === '2.7-gota-de-lagrima' && l.status === 'alterado'

export interface ClassifAvaliada {
  def: DefClassificacao
  sugerida: string | null
  escolhida: string | null
  /** a que vale: a escolhida pela pessoa, senão a sugerida */
  valor: string | null
  motivo: string
  porLado?: Partial<Record<Lado, string | null>>
  discordante: boolean
  perto: boolean
  /** fontes do critério da classificação (para mostrar sob a figura e o critério) */
  fontes?: FonteCitada[]
  /** valores de referência das medidas que o critério cita: sempre à vista, com a fonte (ou "sem fonte cadastrada") */
  referencias?: ReferenciaClassif[]
}
export interface ReferenciaClassif { nome: string; normal: string | null; fontes: string[]; doCriterio?: boolean }
export interface FonteCitada extends Fonte { id: string; curta: string }
export interface ItemAvaliado { texto: string; fonte?: FonteCitada }
export interface GrupoConduta { chave: string; titulo: string; itens: ItemAvaliado[]; casou: boolean }
/** `daRegra`: a frase veio das regras do JSON (senão é o resumo genérico das medidas fora da faixa) */
export interface Sintese { frase: string; porque: string; status: Status; daRegra: boolean }
export interface ResultadoLaudo {
  dados: DadosLaudo
  linhas: LinhaLaudo[]
  classificacoes: ClassifAvaliada[]
  sintese: Sintese
  posOp: { sintese: Sintese; conduta: ItemAvaliado[] } | null
  conduta: GrupoConduta[]
  lados: Lado[]
  aproximado: boolean
  emDiametros: boolean
}
export interface OpcoesLaudo {
  contexto?: Record<string, string>
  escolhas?: Record<string, string>
  escalaExemplo?: boolean
  posOp?: boolean
}

const RANK: Record<Status, number> = { 'sem-referencia': -1, normal: 0, limitrofe: 1, alterado: 2 }
const NORMAIS = /^(normal|sem|sem-sinais|sem-desvio|congruente|dentro|estavel|0|inferomedial)$/
const LIMITROFES = /limit|duvid|debate/

export const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const num = (s: string) => Number(s.replace('−', '-').replace(/\s/g, '').replace(',', '.'))
export const fmt = (v: number, casas = 1) => (Math.round(v * 10 ** casas) / 10 ** casas).toLocaleString('pt-BR', { maximumFractionDigits: casas })

/** "30,1", "+16,7", "−0,8", "12 · 10", "< 1" → números; "inferolateral", "Simples" → texto. */
export function lerValor(val: string): { nums: number[]; texto: string } {
  // "≈380": o número aproximado da escala de exemplo (AB-16) ainda é número
  const v = val.trim().replace(/^≈\s*/, '')
  if (!v || v === '—') return { nums: [], texto: '' }
  if (/^[<>≤≥]?\s*[+\-−]?\d/.test(v)) {
    const nums = (v.match(/[+\-−]?\d+(?:[.,]\d+)?/g) ?? []).map(num).filter(Number.isFinite)
    // "300 × 9 mm", "2 de 2": só o primeiro número é a medida
    return { nums: /[×x]|\bde\b/.test(v) ? nums.slice(0, 1) : nums, texto: '' }
  }
  return { nums: [], texto: v }
}

export function ladoDe(rot: string): Lado | undefined {
  const r = rot.toLowerCase()
  if (/\bdireit[oa]\b|\bdir\.|\bd\b$/.test(r)) return 'D'
  if (/\besquerd[oa]\b|\besq\.|\be\b$/.test(r)) return 'E'
  return undefined
}
const semLado = (rot: string) => rot.replace(/\s+(direit[oa]|esquerd[oa]|dir\.|esq\.)$/i, '').trim()

export function siglaDe(def: DefMedida | undefined, rot: string): string {
  // só sigla de verdade (HVA, IMA, TAD, CSA); "(Hill)", "(AP)" e "(roof arc)" ficam no rótulo da tela
  const p = def?.nome.match(/\(([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9 -]{1,7})\)\s*$/)
  return p && /[A-Z].*[A-Z]/.test(p[1]) && p[1] !== 'AP' ? p[1] : semLado(rot)
}

function faixaDe(def: DefMedida, v: number): Faixa | undefined {
  return def.faixas.find((f) => (f.de === null || v >= f.de) && (f.ate === null || v < f.ate || (f.ateInclusivo && v === f.ate)))
}

function preencher(frase: string, valores: Record<string, string>): string {
  return frase.replace(/\{([^}]+)\}/g, (_, k: string) => valores[k] ?? `{${k}}`)
}
/** tira o que sobrou sem valor: "({ao-ota})", " {lado}" */
function limpar(frase: string): string {
  return frase.replace(/(\b[\p{L}]+(?: [\p{L}]+){0,2}) \1\b/giu, '$1').replace(/\s*\(\{[^}]+\}\)/g, '').replace(/\s*\{[^}]+\}/g, '').replace(/\s+([,.;:])/g, '$1').replace(/\s{2,}/g, ' ').trim()
}

/** Corte mais próximo entre faixas de status ou grau diferentes. */
function corteProximo(def: DefMedida, v: number): number | null {
  let melhor: number | null = null
  for (let i = 0; i < def.faixas.length - 1; i++) {
    const a = def.faixas[i], b = def.faixas[i + 1]
    if (a.ate === null || (a.status === b.status && a.grau === b.grau)) continue
    if (a.status === 'sem-referencia' || b.status === 'sem-referencia') continue
    if (melhor === null || Math.abs(a.ate - v) < Math.abs(melhor - v)) melhor = a.ate
  }
  return melhor
}

export function avaliarLinha(m: MedidaLida, def: DefMedida | undefined, escalaExemplo = false): LinhaLaudo {
  const un = m.un ?? ''
  const { nums: lidos, texto } = lerValor(m.val)
  // Um cartão de valor único pode trazer o dado antes de arredondar para exibição.
  const brutos = lidos.length === 1 && m.valorExato !== undefined && Number.isFinite(m.valorExato) ? [m.valorExato] : lidos
  // o cartão mostra o valor absoluto e a direção escrita ("° dorsal", "ápice plantar"): o sinal vem do "sinal" do JSON
  const neg = def?.sinal?.match(/[−-]\s*=\s*([^(;]+)/)?.[1]?.trim()
  const negativo = !!neg && slug(`${un} ${m.nota ?? ''}`).includes(slug(neg))
  const nums = negativo ? brutos.map((x) => -Math.abs(x)) : brutos
  // a direção só na nota (Meary "ápice plantar"): o laudo mostra o sinal no número
  if (negativo && !slug(un).includes(slug(neg!)) && /^\d/.test(m.val)) m = { ...m, val: `−${m.val}` }
  const emDiametros = /di[âa]m/.test(un) && !!def && /mm/.test(def.unidade ?? '')
  const lado = ladoDe(m.rot)
  const tilt = m.id === '2.4-tilt-volar' ? 'Inclinação volar (tilt)' : undefined
  const base = { id: m.id ?? null, rot: tilt ?? m.rot, sigla: tilt ?? siglaDe(def, m.rot), lado, val: m.val, nota: m.nota, chaveFaixa: m.faixa, un, texto, def, posOp: false, primaria: false,
    aproximado: !!escalaExemplo && /^mm\b/.test(un.trim()), emDiametros }
  const valores: Record<string, string> = { valor: m.val.replace(/^\+/, ''), absoluto: m.val.replace(/^[+\-−]/, '') }
  if (texto) for (const k of ['posicao', 'terco', 'estado', 'presente', 'zona', 'tipo', 'passa']) valores[k] = texto.toLowerCase()
  if (base.aproximado) return { ...base, num: nums[0] ?? null, status: 'sem-referencia', statusFaixa: 'sem-referencia',
    frase: '', faixaTexto: '' }
  if (!def) return { ...base, num: nums[0] ?? null, status: 'sem-referencia', statusFaixa: 'sem-referencia', frase: '', faixaTexto: '' }
  if (emDiametros) return { ...base, num: nums[0] ?? null, status: 'sem-referencia', statusFaixa: 'sem-referencia', faixaTexto: 'em diâmetros do parafuso',
    frase: 'Em diâmetros do parafuso: digite o diâmetro real no passo Calibrar para comparar com a referência em mm.' }
  // vários valores no mesmo cartão: vale o pior
  let v: number | null = null, f: Faixa | undefined
  for (const x of nums) {
    const fx = faixaDe(def, x)
    if (v === null || (fx && (!f || RANK[fx.status] > RANK[f.status]))) { v = x; f = fx }
  }
  if (v === null && texto) {
    // valor em texto ("inferolateral", "Simples"): a faixa única descreve; o grau, se houver, casa pelo texto
    f = def.faixas.find((x) => x.grau && slug(texto).includes(slug(x.grau))) ?? (def.faixas.length === 1 ? def.faixas[0] : undefined)
  }
  if (!f) return { ...base, num: v, status: 'sem-referencia', statusFaixa: 'sem-referencia', frase: '', faixaTexto: def.faixas.map((x) => x.texto).join(' · ') }
  let frase = limpar(preencher(f.frase, valores))
  let status: Status = f.status
  let limitrofe: LinhaLaudo['limitrofe']
  if (v !== null && def.erroMedida && f.status !== 'sem-referencia') {
    const c = corteProximo(def, v)
    if (c !== null && Math.abs(v - c) < def.erroMedida.valor) {
      limitrofe = { corte: c, erro: def.erroMedida.valor, texto: def.erroMedida.texto }
      status = 'limitrofe'
      frase += ` Perto do corte de ${fmt(c)}${def.unidade ?? ''}: ${def.erroMedida.texto}.`
    }
  }
  return { ...base, num: v, status, statusFaixa: f.status, faixa: f, grau: f.grau, frase, faixaTexto: f.texto, limitrofe }
}

/** A ajuda do cartão pode ser mais ampla do que a grandeza medida.
 * A síntese, as classificações e a tela precisam rejeitar a mesma associação. */
export function tecnicaDistinta(id: string | null | undefined, rot: string): boolean {
  if (id === 'pitch') return /apoio ósseo/i.test(rot)
  if (id === '2.4-alargamento-planalto') return /largura total|transbordamento/i.test(rot)
  if (id === '2.1-afundamento-articular') return /desnível|deslocamento/i.test(rot)
  if (id === '2.1-tad') return /estimad|supost/i.test(rot) || /\bAP\b/i.test(rot) !== /perfil/i.test(rot)
  if (id === '2.3-altura-cabeca-tuberculo') return /placa/i.test(rot)
  return !!id?.endsWith('ccd') && /parafuso|haste/i.test(rot)
}

/** Cartões da tela → linhas do laudo: pelo id da ajuda; sem ele, pelo rótulo listado no JSON. */
export function lerLinhas(dados: DadosLaudo, medidas: MedidaLida[], escalaExemplo = false): LinhaLaudo[] {
  const porRot = new Map<string, string>()
  for (const [id, d] of Object.entries(dados.medidas)) for (const r of d.rotulos ?? []) porRot.set(slug(r), id)
  return medidas.filter((m) => m.val && m.val !== '—').map((m) => {
    const doRot = porRot.get(slug(semLado(m.rot))) ?? null
    let id = m.id && dados.medidas[m.id] ? m.id : doRot
    // O afastamento na PA tem uma técnica descrita, mas nenhuma faixa isolada validada.
    // Os critérios de deslocamento após redução são avaliados à parte.
    if (id === '2.6-gap-articular' || tecnicaDistinta(id, m.rot) || m.faixa === 'palm-orientacao-pendente' || m.faixa === 'tad-estimada' || m.faixa === 'tibiofibular-nivel-pendente') {
      return avaliarLinha({ ...m, id: undefined, faixa: m.faixa ?? id ?? undefined }, undefined, escalaExemplo)
    }
    if (id && dados.medidas[id].soRotulos && doRot !== id) id = null
    const l = avaliarLinha({ ...m, id: id ?? undefined }, id ? dados.medidas[id] : undefined, escalaExemplo)
    // As faixas e a régua usam o desvio assinado. Na tela e no prontuário, 180° é neutro.
    if (id === 'hka' && dados.ferramenta === 'joelho-eixo' && l.num !== null) {
      const hka = 180 + l.num
      return { ...l, sigla: 'HKA', rot: 'HKA', val: hka.toFixed(1).replace('.', ','),
        frase: `${direcaoHka(hka)} (180° é neutro).` }
    }
    return l
  })
}

/* ---------------- classificações ---------------- */
const rank = (c: DefClassificacao, id: string) => (NORMAIS.test(id) ? -1 : c.classes.findIndex((k) => k.id === id))

function classePorLinha(c: DefClassificacao, l: LinhaLaudo): string | null {
  const porGrau = l.grau && c.classes.find((k) => k.id === l.grau || slug(k.id) === slug(l.grau!) || slug(k.rotulo) === slug(l.grau!))
  if (porGrau) return porGrau.id
  if (l.statusFaixa === 'normal') return (c.classes.find((k) => NORMAIS.test(k.id)) ?? c.classes[0]).id
  if (l.statusFaixa === 'limitrofe') return c.classes.find((k) => LIMITROFES.test(k.id))?.id ?? null
  if (l.statusFaixa === 'alterado') {
    const resto = c.classes.filter((k, i) => !NORMAIS.test(k.id) && !LIMITROFES.test(k.id) && !(i === 0 && !c.classes.some((x) => NORMAIS.test(x.id))))
    return resto.length === 1 ? resto[0].id : null
  }
  return null
}
const dentro = (r: unknown, v: number) => Array.isArray(r) && (r[0] === null || v >= r[0]) && (r[1] === null || v < r[1])

function classificar(c: DefClassificacao, linhas: LinhaLaudo[]): { sugerida: string | null; motivo: string; discordante: boolean; perto: boolean } {
  const doId = (id: string) => linhas.find((l) => l.id === id)
  const usadas = (c.medidas ?? []).map(doId).filter((l): l is LinhaLaudo => !!l)
  const perto = usadas.some((l) => !!l.limitrofe)
  if (c.id === 'coughlin' && (usadas.length !== 2 || usadas.some(l => l.num === null || l.num < 0))) {
    return { sugerida: null, motivo: 'Confira os eixos e o sentido do desvio do HVA e do IMA.', discordante: false, perto }
  }
  const nome = (id: string | null) => c.classes.find((k) => k.id === id)?.rotulo ?? ''
  if (c.id === 'padrao-arco') {
    // A direção da quebra não localiza sozinha o ápice nem identifica o subtipo de cavo.
    const estimado = linhas.some(l => l.chaveFaixa === 'pitch-osseo')
    const meary = doId('meary')?.grau, pitch = doId('pitch')?.grau
    const discordante = !estimado && ((meary === 'cavo' && pitch === 'plano') || (meary === 'plano' && pitch === 'cavo'))
    const motivo = estimado ? 'Apoio ósseo estimado. Confira o perfil com carga antes de escolher o padrão.'
      : discordante ? 'Meary e pitch apontam padrões diferentes. Confira os eixos.' : 'Confira as incidências com carga e escolha o padrão do arco.'
    return { sugerida: null, motivo, discordante, perto }
  }
  if (c.regra === 'escolha-visual') {
    // a pessoa escolhe; o app só sugere quando a própria medida em texto diz a classe ("inferolateral")
    const fontes = (usadas.length ? usadas : linhas).filter((l) => l.texto)
    for (const l of fontes) {
      const t = slug(l.texto)
      const k = c.classes.find((x) => (x.id.length >= 3 && new RegExp(`(^|-)${slug(x.id)}(-|$)`).test(t)) || (x.rotulo.length >= 4 && t === slug(x.rotulo)))
      if (k) return { sugerida: k.id, motivo: `pela medida: ${l.sigla} ${l.texto.toLowerCase()}`, discordante: false, perto: false }
    }
    return { sugerida: null, motivo: 'escolha pela imagem', discordante: false, perto: false }
  }
  if (usadas.some(l => l.aproximado)) return { sugerida: null, motivo: 'Calibre a imagem para classificar.', discordante: false, perto: false }
  if (!usadas.length || usadas.every((l) => l.num === null && !l.texto)) return { sugerida: null, motivo: 'faltam as medidas do critério', discordante: false, perto: false }
  // combinação de medidas alteradas e normais (ex.: onde está a deformidade)
  const comQuando = c.classes.filter((k) => k.quando)
  if (comQuando.length) {
    const st = (id: string) => doId(id)?.statusFaixa
    const k = comQuando.find((x) => { const q = x.quando as { alteradas?: string[]; normais?: string[] }
      return (q.alteradas ?? []).every((id) => st(id) === 'alterado') && (q.normais ?? []).every((id) => st(id) === 'normal' || st(id) === 'limitrofe') })
    return { sugerida: k?.id ?? null, motivo: k ? `critério: ${k.criterio}` : 'as medidas não fecham um padrão', discordante: false, perto }
  }
  // por medida: pelas faixas da própria classe (ex.: HVA 20 a 40 = moderado) ou pela faixa da medida
  const porMedida = usadas.map((l) => {
    const r = l.num !== null ? c.classes.filter((k) => l.id && Array.isArray(k[l.id])).find((k) => dentro(k[l.id!], l.num!)) : undefined
    return { l, classe: r ? r.id : classePorLinha(c, l) }
  }).filter((x) => x.classe !== null) as { l: LinhaLaudo; classe: string }[]
  if (!porMedida.length) return { sugerida: null, motivo: 'sem critério numérico: escolha pela imagem', discordante: false, perto }
  const distintas = [...new Set(porMedida.map((x) => x.classe))]
  const discordante = distintas.length > 1
  const lista = porMedida.map((x) => `${x.l.sigla}: ${nome(x.classe).toLowerCase()}`).join(' · ')
  if (c.regra === 'todas-as-medidas' && discordante) {
    // sem consenso: sugere a mais frequente; empate, a pior
    const cont = distintas.map((id) => ({ id, n: porMedida.filter((x) => x.classe === id).length })).sort((a, b) => b.n - a.n || rank(c, b.id) - rank(c, a.id))
    return { sugerida: cont[0].n > porMedida.length / 2 ? cont[0].id : null, motivo: `as medidas discordam (${lista})`, discordante, perto }
  }
  const pior = porMedida.reduce((a, b) => (rank(c, b.classe) > rank(c, a.classe) ? b : a)).classe
  const crit = c.classes.find((k) => k.id === pior)?.criterio
  return { sugerida: pior, motivo: discordante ? `${lista}; o app sugere o mais grave` : `critério: ${crit}`, discordante, perto }
}

/* ---------------- condições da síntese e da conduta ---------------- */
interface Ctx { linhas: LinhaLaudo[]; classes: Record<string, string | null>; contexto: Record<string, string>; dados: DadosLaudo; lado?: Lado }
const linhaDe = (ctx: Ctx, id: string) => ctx.linhas.find((l) => l.id === id && !l.aproximado && !l.emDiametros && (l.num !== null || l.texto))

export function condicao(expr: string, ctx: Ctx): boolean {
  // várias condições juntas ("a>2&b>=30"): todas têm de valer (AB-05: Mason II só com desvio E fração medidos)
  if (expr.includes('&')) return expr.split('&').every((x) => condicao(x.trim(), ctx))
  if (expr === 'todas-normais') { if (ctx.linhas.some(l => l.aproximado && l.def)) return false; const r = ctx.linhas.filter((l) => l.def && l.statusFaixa !== 'sem-referencia'); return r.length > 0 && r.every((l) => l.status === 'normal') }
  const m = expr.match(/^(.+?)(>=|<=|>|<|=)(.+)$/)
  if (m) {
    const [, id, op, rhs] = m
    if (op === '=') {
      const alvo = rhs.split('|').map(slug)
      if (id in ctx.classes) return !!ctx.classes[id] && alvo.includes(slug(ctx.classes[id]!))
      if (ctx.contexto[id]) return alvo.includes(slug(ctx.contexto[id]))
      const l = linhaDe(ctx, id)
      return !!l && ((!!l.grau && alvo.includes(slug(l.grau))) || alvo.some((a) => slug(l.texto).includes(a)))
    }
    const l = linhaDe(ctx, id), x = Number(rhs)
    if (!l || l.num === null || !Number.isFinite(x)) return false
    return op === '>' ? l.num > x : op === '<' ? l.num < x : op === '>=' ? l.num >= x : l.num <= x
  }
  if (expr.endsWith('-normal') && linhaDe(ctx, expr.slice(0, -7))) return linhaDe(ctx, expr.slice(0, -7))!.status === 'normal'
  if (expr in ctx.classes) return !!ctx.classes[expr]
  if (ctx.contexto[expr]) return true
  return !!linhaDe(ctx, expr)
}

function valoresFrase(ctx: Ctx, regra: string): Record<string, string> {
  const v: Record<string, string> = {}
  for (const c of ctx.dados.classificacoes) {
    const id = ctx.classes[c.id]
    if (!id) continue
    const k = c.classes.find((x) => x.id === id)
    v[c.id] = /^[A-Z0-9IVX.]+$/.test(id) || /^\d/.test(id) ? id : (k?.rotulo ?? id).toLowerCase()
  }
  for (const [k, x] of Object.entries(ctx.contexto)) if (x) v[k] = x
  for (const l of ctx.linhas) if (l.id && !l.aproximado && !(l.id in v)) v[l.id] = l.texto ? l.texto.toLowerCase() : l.val.replace(/^\+/, '')
  if (ctx.lado) v.lado = ctx.lado === 'D' ? 'direito' : 'esquerdo'
  // {grau}: a classificação citada na própria condição
  const ref = regra.split(/[=<>]/)[0]
  if (v[ref] && !v.grau) v.grau = v[ref]
  return v
}

function sintetizar(regras: RegraSintese[], ctx: Ctx): string {
  const se = regras.filter((r) => r.se).find((r) => condicao(r.se!, ctx))
  if (!se) return ''
  let frase = limpar(preencher(se.frase ?? '', valoresFrase(ctx, se.se!)))
  for (const r of regras.filter((x) => x.e)) if (condicao(r.e!, ctx)) {
    const a = limpar(preencher(r.acrescenta ?? '', valoresFrase(ctx, r.e!)))
    if (a) frase += /^[,;.]/.test(a) ? a : ` ${a}`
  }
  return frase.charAt(0).toUpperCase() + frase.slice(1)
}

/* ---------------- fontes ---------------- */
export function fonteCurta(f: Fonte): string {
  const nome = f.livro.split(',')[0].replace(/['’]s\b.*$/, '').trim()
  const cap = f.capitulo.match(/^[\d.]+/)?.[0]
  const onde = f.pagLivro ? `p. ${f.pagLivro}` : cap ? `cap. ${cap}` : f.capitulo
  return `${nome} ${f.edicao} · ${onde}`
}
function citar(dados: DadosLaudo, id?: string): FonteCitada | undefined {
  const f = id ? dados.fontes[id] : undefined
  return f && { ...f, id: id!, curta: fonteCurta(f) }
}
const itens = (dados: DadosLaudo, xs: ItemConduta[]) => xs.map((x) => ({ texto: x.texto, fonte: citar(dados, x.fonte) }))

/** faixa normal da medida em texto ("até 15°", "de 9 a 11 mm"); null quando o JSON não traz faixa normal */
function textoNormal(m: DefMedida): string | null {
  const f = m.faixas.find((x) => x.status === 'normal')
  if (!f) return null
  const un = unidade(m.unidade ?? '')
  const n = (v: number) => `${fmt(v)}${un}`
  if (f.de !== null && f.ate !== null) return `de ${fmt(f.de)} a ${n(f.ate)}`
  if (f.ate !== null) return `até ${n(f.ate)}`
  if (f.de !== null) return `a partir de ${n(f.de)}`
  return null
}
function referenciasDe(dados: DadosLaudo, c: DefClassificacao): ReferenciaClassif[] {
  const curtas = (ids?: string[]) => [...new Set((ids ?? []).map((id) => citar(dados, id)?.curta).filter((x): x is string => !!x))]
  const ms = (c.medidas ?? []).map((id) => dados.medidas[id]).filter((m): m is DefMedida => !!m)
  if (ms.length) return ms.map((m) => ({ nome: m.nome, normal: textoNormal(m), fontes: curtas(m.fontes) }))
  // classificação pela imagem cujo critério cita números: a referência é a do próprio critério
  if (c.classes.some((k) => /\d+(?:[.,]\d+)?\s*(?:°|%|mm|cm|a \d)/.test(k.criterio ?? ''))) return [{ nome: 'Valores citados no critério', normal: null, fontes: curtas(c.fontes), doCriterio: true }]
  return []
}

/* ---------------- o laudo inteiro ---------------- */
export function avaliarLaudo(dados: DadosLaudo, medidas: MedidaLida[], op: OpcoesLaudo = {}): ResultadoLaudo {
  const contexto = op.contexto ?? {}, escolhas = op.escolhas ?? {}
  const linhas = lerLinhas(dados, medidas, op.escalaExemplo)
  // O corte de espessura só foi estudado para distinguir os grupos 31A1 e 31A2.
  if (dados.ferramenta === 'transtrocanterica' && (escolhas['ao-ota'] === 'A3' || linhas.some(l => l.chaveFaixa === 'parede-31a3'))) {
    const parede = linhas.find(l => l.id === '2.5-lwt')
    if (parede) Object.assign(parede, {
      status: 'sem-referencia', statusFaixa: 'sem-referencia', faixa: undefined, faixaTexto: '',
      def: undefined, chaveFaixa: 'parede-31a3', frase: 'O corte de espessura da parede lateral não se aplica ao padrão 31A3.',
    })
  }
  const pos = op.posOp && dados.posOperatorio ? dados.posOperatorio : null
  const lados = [...new Set(linhas.map((l) => l.lado).filter((x): x is Lado => !!x))].sort()
  const daLado = (lado?: Lado) => linhas.filter((l) => !l.lado || !lado || l.lado === lado)

  // classificações: por lado quando a radiografia mostra os dois; vale o lado mais alterado
  const classificacoes: ClassifAvaliada[] = dados.classificacoes.map((c) => {
    const escolhida = escolhas[c.id] && c.classes.some((k) => k.id === escolhas[c.id]) ? escolhas[c.id] : null
    if (lados.length > 1) {
      const por = lados.map((ld) => ({ ld, r: classificar(c, daLado(ld)) }))
      const pior = por.reduce((a, b) => (b.r.sugerida && (!a.r.sugerida || rank(c, b.r.sugerida) > rank(c, a.r.sugerida)) ? b : a))
      const nome = (id: string | null) => c.classes.find((k) => k.id === id)?.rotulo.toLowerCase() ?? 'sem sugestão'
      const motivo = por.some((x) => x.r.sugerida) ? por.map((x) => `${x.ld === 'D' ? 'direito' : 'esquerdo'}: ${nome(x.r.sugerida)}`).join(' · ') : pior.r.motivo
      return { def: c, sugerida: pior.r.sugerida, escolhida, valor: escolhida ?? pior.r.sugerida, motivo, discordante: pior.r.discordante, perto: por.some((x) => x.r.perto),
        porLado: Object.fromEntries(por.map((x) => [x.ld, x.r.sugerida])) }
    }
    const r = classificar(c, linhas)
    return { def: c, ...r, escolhida, valor: escolhida ?? r.sugerida }
  }).map((c) => ({ ...c, fontes: (c.def.fontes ?? []).map((id) => citar(dados, id)).filter((f): f is FonteCitada => !!f), referencias: referenciasDe(dados, c.def) }))
  const classesDe = (lado?: Lado): Record<string, string | null> => Object.fromEntries(classificacoes.map((c) => [c.def.id, c.escolhida ?? (lado && c.porLado ? c.porLado[lado] ?? null : c.sugerida)]))

  // ordem: primeiro as do pós-operatório, depois as que entram em classificação, depois as outras com referência
  const naClassif = new Set(dados.classificacoes.flatMap((c) => c.medidas ?? []))
  for (const l of linhas) {
    l.posOp = !!pos && !!l.id && pos.medidas.includes(l.id)
    l.primaria = l.posOp || (!!l.id && naClassif.has(l.id))
  }
  const ordem = (l: LinhaLaudo) => (l.posOp ? 0 : l.primaria ? 1 : l.def ? 2 : 3)
  linhas.sort((a, b) => ordem(a) - ordem(b))

  const ctxDe = (lado?: Lado): Ctx => ({ linhas: daLado(lado), classes: classesDe(lado), contexto, dados, lado })
  const juntarLados = (regras: RegraSintese[]) => {
    if (lados.length < 2) return sintetizar(regras, ctxDe(lados[0]))
    // dois lados: cada frase diz o seu; a que não traz o lado ganha "Direito:" ou "Esquerdo:"
    const brutas = lados.map((ld) => sintetizar(regras, ctxDe(ld)))
    const min = (f: string) => f.charAt(0).toLowerCase() + f.slice(1)
    if (brutas.every((f) => f && f === brutas[0])) return `Dos dois lados: ${min(brutas[0])}`
    const fr = brutas.map((f, i) => { const nome = lados[i] === 'D' ? 'direito' : 'esquerdo'
      return !f || new RegExp(`\\b${nome}\\b`, 'i').test(f) ? f : `${nome.charAt(0).toUpperCase() + nome.slice(1)}: ${min(f)}` }).filter(Boolean)
    return [...new Set(fr)].join('. ')
  }
  const comRef = linhas.filter((l) => l.def && l.status !== 'sem-referencia')
  const pior = (ls: LinhaLaudo[]): Status => (ls.length ? ls.reduce<Status>((a, l) => (RANK[l.status] > RANK[a] ? l.status : a), 'normal') : 'sem-referencia')
  const porque = (ls: LinhaLaudo[]) => ls.filter((l) => l.status !== 'sem-referencia').sort((a, b) => RANK[b.status] - RANK[a.status]).slice(0, 3)
    .map((l) => `${l.sigla}${l.lado && lados.length > 1 ? ` ${l.lado === 'D' ? 'D' : 'E'}` : ''} ${l.val}${unidade(l.un)} (${l.status === 'limitrofe' && l.limitrofe ? 'perto do corte' : l.grau && l.grau !== 'normal' && l.grau !== l.val ? l.grau : alertaGota(l) ? 'conferir' : rotStatus(l.status)})`).join(', ')

  const calibrar = 'Calibre a imagem para classificar as medidas em milímetros'
  const aproximado = linhas.some(l => l.aproximado && l.def)
  let frase = juntarLados(dados.sintese)
  const daRegra = !!frase
  if (!frase) {
    const fora = comRef.filter((l) => l.status === 'alterado' && !alertaGota(l))
    frase = aproximado && !fora.length ? calibrar : !comRef.length ? 'Medidas sem faixa de referência com fonte' : fora.length ? `${fora.length === 1 ? 'Uma medida' : `${fora.length} medidas`} fora da faixa: ${[...new Set(fora.map((l) => l.sigla))].join(', ')}` : 'Medidas dentro das faixas de referência'
    if (comRef.some(alertaGota)) {
      const aviso = 'Conferir a gota de lágrima no perfil. O alerta usa uma regra do modelo, sem fonte'
      frase = fora.length || aproximado ? frase + '. ' + aviso : aviso
    }
  }
  const primarias = linhas.filter((l) => l.primaria && l.def)
  // a cor acompanha a frase: no resumo genérico, todas as medidas com referência; com regra, as principais
  const base = daRegra && primarias.length ? primarias : comRef
  const sintese: Sintese = { frase, daRegra, porque: porque(base), status: pior(base.filter((l) => l.status !== 'sem-referencia')) }

  let posOp: ResultadoLaudo['posOp'] = null
  if (pos) {
    const ls = linhas.filter((l) => l.posOp)
    const f = juntarLados(pos.sintese) || (ls.some(l => l.aproximado) ? calibrar : ls.some((l) => l.emDiametros) ? 'Distâncias em diâmetros do parafuso: digite o diâmetro real no passo Calibrar para comparar com as referências em milímetros'
      : ls.some((l) => l.status !== 'sem-referencia') ? (ls.some((l) => l.status === 'alterado') ? 'Implante ou redução fora da referência' : 'Implante e redução dentro da referência') : 'Implante sem referência numérica com fonte: confira a posição')
    const ctx = ctxDe(lados[0])
    posOp = { sintese: { frase: f, daRegra: true, porque: porque(ls), status: pior(ls.filter((l) => l.status !== 'sem-referencia')) },
      conduta: itens(dados, pos.conduta.filter((x) => !x.se || condicao(x.se, ctx))) }
  }

  // o que os livros descrevem: os grupos que casam com as classes, o contexto ou o grau das medidas
  const ativos = new Set<string>([
    ...classificacoes.flatMap((c) => [c.valor, ...Object.values(c.porLado ?? {})]).filter((x): x is string => !!x).map(slug),
    ...Object.values(contexto).filter(Boolean).map(slug),
    ...linhas.map((l) => l.grau).filter((x): x is string => !!x).map(slug),
  ])
  const titulo = (k: string) => {
    if (k === 'todas') return 'Em geral'
    for (const c of dados.classificacoes) { const x = c.classes.find((y) => y.id === k); if (x) return x.rotulo.length > 2 ? x.rotulo : `${c.nome.split(' (')[0]} ${x.rotulo}` }
    for (const c of dados.contexto) { const o = c.opcoes.find((y) => slug(y) === k); if (o) return o.charAt(0).toUpperCase() + o.slice(1) }
    return (k.charAt(0).toUpperCase() + k.slice(1)).replace(/-/g, ' ')
  }
  const conduta: GrupoConduta[] = Object.entries(dados.conduta).map(([k, xs]) => ({ chave: k, titulo: titulo(k), itens: itens(dados, xs), casou: k === 'todas' || ativos.has(slug(k)) }))

  return { dados, linhas, classificacoes, sintese, posOp, conduta, lados, aproximado, emDiametros: linhas.some((l) => l.emDiametros) }
}

/** "°" colado, "° dorsal" com a direção, "mm" com espaço */
export const unidade = (un: string) => (un.startsWith('°') ? `°${un.slice(1).trim() ? ` ${un.slice(1).trim()}` : ''}` : un.trim() ? ` ${un.trim()}` : '')
export const rotStatus = (s: Status) => (s === 'normal' ? 'normal' : s === 'limitrofe' ? 'limítrofe' : s === 'alterado' ? 'alterado' : 'sem referência')

/** Régua de faixa: limites finitos com folga e os trechos coloridos por status. */
export function regua(def: DefMedida, v: number | null, erro?: number): { min: number; max: number; trechos: { de: number; ate: number; status: Status }[] } | null {
  const cortes = def.faixas.flatMap((f) => [f.de, f.ate]).filter((x): x is number => x !== null && Number.isFinite(x))
  if (!cortes.length || def.faixas.every((f) => f.status === 'sem-referencia')) return null
  let lo = Math.min(...cortes), hi = Math.max(...cortes)
  const span = Math.max(hi - lo, Math.abs(hi) * 0.5, 1)
  lo -= span * 0.45; hi += span * 0.45
  if (v !== null) { lo = Math.min(lo, v - (erro ?? 0) - span * 0.1); hi = Math.max(hi, v + (erro ?? 0) + span * 0.1) }
  return { min: lo, max: hi, trechos: def.faixas.map((f) => ({ de: f.de ?? lo, ate: f.ate ?? hi, status: f.status })) }
}

export type { Classe }
