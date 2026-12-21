/**
 * Arquivo de plano da bancada (salvar e reabrir no próprio aparelho). Formato versionado e
 * validação estrita: o arquivo leva só marcos (px da imagem), números e opções de listas fechadas,
 * mais o módulo, o caso e o lado. Não leva imagem, nome de arquivo, nome de paciente nem qualquer
 * texto livre; um arquivo com campo a mais é recusado. Testado em planejador/testes/planoBancada.test.ts.
 */
export const FORMATO_PLANO = 'oq-surgical-planner/plano-bancada'
export const VERSAO_PLANO = 1
export const TAMANHO_MAX_PLANO = 64 * 1024

export type Lado = 'D' | 'E'

export interface PlanoBancada {
  formato: typeof FORMATO_PLANO
  versao: number
  modulo: string
  caso: string
  lado: Lado | null
  marcos: Record<string, [number, number]>
  numeros: Record<string, number>
  opcoes: Record<string, string>
  /** só a data (aaaa-mm-dd), sem hora */
  salvoEm: string
  /**
   * Só para radiografia aberta do aparelho: SHA-256 de (sal aleatório + bytes da imagem). Confere se
   * o plano volta para a MESMA imagem sem guardar a imagem nem o nome; o sal muda a cada plano, então
   * dois planos da mesma imagem não podem ser ligados entre si.
   */
  verificador?: { sal: string; sha256: string }
  /** salvo com os pontos ainda pendentes de conferência: reabre sempre pendente (nunca como verificado) */
  pendente?: true
}

/** O que o módulo aberto aceita; o arquivo precisa bater com isto. */
export interface EsperadoPlano {
  modulo: string
  /** rótulo humano do módulo, para as mensagens */
  nomeModulo: string
  caso: string
  /** rótulo humano do caso, para as mensagens */
  nomeCaso: string
  lado: Lado | null
  marcos: string[]
  /** limites aceitos para cada número (inclusive) */
  numeros: Record<string, [number, number]>
  opcoes: Record<string, readonly string[]>
  /** tamanho da imagem em px: marcos podem sair um pouco da borda, não muito */
  imagem?: { largura: number; altura: number }
  /** radiografia aberta do aparelho: o plano só volta para ela depois de conferida */
  imagemLocal?: boolean
  /**
   * Pré-requisito matemático (não clínico): pares de marcos que definem um eixo, uma reta ou um
   * denominador de escala no módulo e por isso não podem coincidir (direção ou divisão indefinida).
   */
  segmentos?: [string, string][]
  /**
   * Ensaio do cálculo do módulo com os valores do arquivo, antes de aplicar: se lançar erro ou der
   * número não finito, o plano é recusado (pré-requisito matemático, nunca limite clínico).
   */
  ensaio?: (marcos: Record<string, { x: number; y: number }>, numeros: Record<string, number>) => unknown
}

/** algum número não finito em qualquer nível do resultado do ensaio */
function temNaoFinito(v: unknown, n = 0): boolean {
  if (n > 6) return false
  if (typeof v === 'number') return !Number.isFinite(v)
  if (Array.isArray(v)) return v.some((x) => temNaoFinito(x, n + 1))
  if (v && typeof v === 'object') return Object.values(v).some((x) => temNaoFinito(x, n + 1))
  return false
}

/** distância mínima, em px da imagem, entre dois marcos que definem uma direção (abaixo disso ela é indefinida) */
export const DISTANCIA_MINIMA_PX = 1

export interface ValoresPlano {
  marcos: Record<string, { x: number; y: number }>
  numeros: Record<string, number>
  opcoes: Record<string, string>
}

const CAMPOS = ['formato', 'versao', 'modulo', 'caso', 'lado', 'marcos', 'numeros', 'opcoes', 'salvoEm', 'verificador', 'pendente'] as const
const dois = (n: number) => String(n).padStart(2, '0')
const arred = (v: number) => Math.round(v * 1000) / 1000

export function montarPlano(e: EsperadoPlano, v: ValoresPlano, data = new Date(), verificador?: PlanoBancada['verificador'], pendente = false): PlanoBancada {
  const marcos: PlanoBancada['marcos'] = {}
  for (const k of e.marcos) marcos[k] = [arred(v.marcos[k].x), arred(v.marcos[k].y)]
  const numeros: PlanoBancada['numeros'] = {}
  for (const k of Object.keys(e.numeros)) numeros[k] = arred(v.numeros[k])
  const opcoes: PlanoBancada['opcoes'] = {}
  for (const k of Object.keys(e.opcoes)) opcoes[k] = v.opcoes[k]
  return {
    formato: FORMATO_PLANO, versao: VERSAO_PLANO, modulo: e.modulo, caso: e.caso, lado: e.lado,
    marcos, numeros, opcoes, salvoEm: `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}`,
    // pontos não conferidos nunca saem como verificados: sem verificador e marcados como pendentes
    ...(pendente ? { pendente: true as const } : verificador ? { verificador } : {}),
  }
}

export const serializarPlano = (p: PlanoBancada) => JSON.stringify(p, null, 2)

/** Nome do arquivo: só módulo, caso, lado e data (nada do paciente). */
export function nomeArquivoPlano(p: PlanoBancada): string {
  const limpo = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return `plano-${limpo(p.modulo)}-${limpo(p.caso)}${p.lado ? `-${p.lado === 'D' ? 'direito' : 'esquerdo'}` : ''}-${p.salvoEm}.json`
}

export type LeituraPlano = { ok: true; plano: PlanoBancada } | { ok: false; erro: string }

const objeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const mesmasChaves = (o: Record<string, unknown>, esperadas: string[]) => {
  const a = Object.keys(o).sort(), b = [...esperadas].sort()
  return a.length === b.length && a.every((k, i) => k === b[i])
}
const falha = (erro: string): LeituraPlano => ({ ok: false, erro })
const nomeLado = (l: Lado | null) => (l === 'D' ? 'membro direito' : l === 'E' ? 'membro esquerdo' : 'sem lado')

/** Lê e valida o texto do arquivo contra o módulo aberto. Nada é aplicado se houver qualquer erro. */
export function lerPlano(texto: string, e: EsperadoPlano): LeituraPlano {
  if (texto.length > TAMANHO_MAX_PLANO) return falha('Arquivo grande demais para um plano (máximo 64 kB).')
  let d: unknown
  try { d = JSON.parse(texto) } catch { return falha('O arquivo não é um plano válido (JSON ilegível).') }
  if (!objeto(d)) return falha('O arquivo não é um plano válido.')
  if (d.formato !== FORMATO_PLANO) return falha('Este arquivo não é um plano da bancada do Surgical Planner.')
  const extra = Object.keys(d).filter((k) => !(CAMPOS as readonly string[]).includes(k))
  if (extra.length) return falha(`O arquivo traz campos que um plano não tem (${extra.join(', ')}). Por segurança, nada foi aberto.`)
  if (typeof d.versao !== 'number' || !Number.isInteger(d.versao) || d.versao < 1) return falha('Versão do plano inválida.')
  if (d.versao > VERSAO_PLANO) return falha(`Este plano foi salvo por uma versão mais nova do planejador (formato ${d.versao}). Atualize a página e tente de novo.`)
  if (d.modulo !== e.modulo) return falha(`Este plano é de outro módulo (${typeof d.modulo === 'string' ? d.modulo.slice(0, 40) : '?'}). Este é “${e.nomeModulo}”; abra o arquivo no módulo em que foi salvo. Nada foi alterado.`)
  if (d.caso !== e.caso) return falha(`Este plano é de outro caso. Troque para o caso do plano antes de abrir; o caso aberto agora é “${e.nomeCaso}”.`)
  if (d.lado !== e.lado) return falha(`Este plano é do ${nomeLado(d.lado === 'D' || d.lado === 'E' ? d.lado : null)}; o aberto agora é o ${nomeLado(e.lado)}. Troque o lado e abra de novo.`)
  if (typeof d.salvoEm !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.salvoEm)) return falha('Data do plano inválida.')
  if (d.pendente !== undefined && d.pendente !== true) return falha('Marca de pendência inválida.')
  if (d.pendente === true && d.verificador !== undefined) return falha('Plano pendente de conferência não pode trazer verificador de imagem.')
  if (d.verificador !== undefined) {
    if (!e.imagemLocal) return falha('Este plano traz um verificador de imagem, mas o caso aberto é do acervo. Nada foi aberto.')
    const v = d.verificador
    if (!objeto(v) || !mesmasChaves(v, ['sal', 'sha256']) || typeof v.sal !== 'string' || !/^[0-9a-f]{32}$/.test(v.sal) || typeof v.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(v.sha256)) return falha('Verificador de imagem inválido.')
  }
  if (!objeto(d.marcos) || !mesmasChaves(d.marcos, e.marcos)) return falha('Os marcos do arquivo não correspondem a este módulo.')
  const W = e.imagem?.largura ?? Infinity, H = e.imagem?.altura ?? Infinity
  for (const k of e.marcos) {
    const m = d.marcos[k]
    if (!Array.isArray(m) || m.length !== 2 || !m.every((n) => typeof n === 'number' && Number.isFinite(n))) return falha(`Marco “${k}” inválido no arquivo.`)
    if (m[0] < -0.5 * W || m[0] > 1.5 * W || m[1] < -0.5 * H || m[1] > 1.5 * H) return falha(`Marco “${k}” fora da radiografia.`)
  }
  for (const [a, b] of e.segmentos ?? []) {
    const [p, q] = [d.marcos[a] as number[], d.marcos[b] as number[]]
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) < DISTANCIA_MINIMA_PX) return falha(`Geometria inválida no arquivo: os marcos “${a}” e “${b}” coincidem e definem um eixo ou uma reta (direção indefinida). Nada foi aplicado.`)
  }
  if (!objeto(d.numeros) || !mesmasChaves(d.numeros, Object.keys(e.numeros))) return falha('Os valores do arquivo não correspondem a este módulo.')
  for (const [k, [min, max]] of Object.entries(e.numeros)) {
    const n = d.numeros[k]
    if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max) return falha(`Valor “${k}” inválido ou fora da faixa aceita (${min} a ${max}).`)
  }
  if (!objeto(d.opcoes) || !mesmasChaves(d.opcoes, Object.keys(e.opcoes))) return falha('As opções do arquivo não correspondem a este módulo.')
  for (const [k, aceitas] of Object.entries(e.opcoes)) {
    if (typeof d.opcoes[k] !== 'string' || !aceitas.includes(d.opcoes[k] as string)) return falha(`Opção “${k}” inválida no arquivo.`)
  }
  if (e.ensaio) {
    const m: Record<string, { x: number; y: number }> = {}
    for (const k of e.marcos) { const [x, y] = d.marcos[k] as number[]; m[k] = { x, y } }
    let r: unknown
    try { r = e.ensaio(m, d.numeros as Record<string, number>) } catch { return falha('Geometria inválida no arquivo: com esses marcos o cálculo do módulo não é definido (pontos coincidentes ou alinhados). Nada foi aplicado.') }
    if (temNaoFinito(r)) return falha('Geometria inválida no arquivo: com esses marcos o cálculo do módulo dá valores indefinidos. Nada foi aplicado.')
  }
  return { ok: true, plano: d as unknown as PlanoBancada }
}

/** Marcos do plano no formato do módulo. */
export function marcosDoPlano(p: PlanoBancada): Record<string, { x: number; y: number }> {
  const r: Record<string, { x: number; y: number }> = {}
  for (const [k, [x, y]] of Object.entries(p.marcos)) r[k] = { x, y }
  return r
}

/** O trabalho atual difere do plano (para pedir confirmação antes de substituir). */
export function difereDoPlano(e: EsperadoPlano, v: ValoresPlano, p: PlanoBancada): boolean {
  const so = (x: PlanoBancada) => JSON.stringify({ marcos: x.marcos, numeros: x.numeros, opcoes: x.opcoes })
  return so(montarPlano(e, v)) !== so(p)
}

const hex = (b: ArrayBuffer | Uint8Array) => Array.from(b instanceof Uint8Array ? b : new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')
const deHex = (h: string) => new Uint8Array(h.match(/../g)!.map((x) => parseInt(x, 16)))

/** Sal novo (16 bytes aleatórios, em hexadecimal) para cada plano salvo. */
export function novoSal(): string {
  const b = new Uint8Array(16); crypto.getRandomValues(b); return hex(b)
}

/** SHA-256 de (sal + bytes da imagem), em hexadecimal; null se o navegador não oferece o cálculo. */
export async function digestoImagem(sal: string, bytes: ArrayBuffer): Promise<string | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null
  const s = deHex(sal), b = new Uint8Array(bytes)
  const junto = new Uint8Array(s.length + b.length); junto.set(s); junto.set(b, s.length)
  return hex(await crypto.subtle.digest('SHA-256', junto))
}

export type Correspondencia = 'mesma' | 'outra' | 'nao-verificavel'
/** A imagem aberta agora é a do plano? Sem verificador ou sem cálculo: não verificável (conferência manual). */
export async function conferirImagem(p: PlanoBancada, bytes: ArrayBuffer | null): Promise<Correspondencia> {
  if (p.pendente || !p.verificador || !bytes) return 'nao-verificavel'
  const d = await digestoImagem(p.verificador.sal, bytes)
  if (d === null) return 'nao-verificavel'
  return d === p.verificador.sha256 ? 'mesma' : 'outra'
}
