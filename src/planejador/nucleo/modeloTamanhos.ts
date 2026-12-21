/**
 * Arquivo do MODELO DE TAMANHOS salvo pelo Estúdio de implantes (só a tabela e a procedência; nunca o PDF).
 * Reabrir valida tudo antes de mostrar: formato e versão, campos exatos (campo a mais é recusado),
 * tipos, limites de plausibilidade do leitor (não são limites clínicos), coerência entre os números
 * e a procedência. O arquivo NÃO concede nada: a validação dimensional é sempre "pendente" (um arquivo
 * que diga outra coisa é recusado) e a declaração de direito de uso nunca vem do arquivo.
 */
import type { CupulaImportada } from './tabelasPdf'

export const FORMATO_MODELO = 'oq-surgical-planner/modelo-tamanhos'
export const VERSAO_MODELO = 1
export const LIMITE_BYTES_MODELO = 512 * 1024
export const AVISO_PROCEDENCIA = 'Importado pelo usuário de documento próprio; conferir cada medida com o fabricante antes de qualquer uso. Não redistribuir.'
/** limites de plausibilidade do leitor (para recusar arquivo corrompido), não alvos clínicos */
export const LIMITES = { tamanhos: [1, 60], diametroMm: [20, 90], espessuraMm: [0.5, 20], cabecaMm: [10, 60], cabecas: 8, texto: 200 } as const

export type ModeloSalvo = Omit<CupulaImportada, 'problemas'>
export interface ArquivoModelo { formato: typeof FORMATO_MODELO; versao: typeof VERSAO_MODELO; ficticio: boolean; modelo: ModeloSalvo }

/** Mesmo objeto, mesma ordem de chaves: salvar → reabrir → salvar dá o mesmo texto. */
export function serializarModelo(m: ModeloSalvo, ficticio: boolean): string {
  const arq: ArquivoModelo = {
    formato: FORMATO_MODELO, versao: VERSAO_MODELO, ficticio,
    modelo: {
      id: m.id, nome: m.nome, categoria: 'acetabular',
      tamanhos: m.tamanhos.map((t) => ({ rotulo: t.rotulo, diametroExternoMm: t.diametroExternoMm, cabecasCompativeisMm: [...t.cabecasCompativeisMm], ...(t.espessuraMm !== undefined ? { espessuraMm: t.espessuraMm } : {}), origem: t.origem })),
      procedencia: { tipo: 'importado-usuario', fabricante: m.procedencia.fabricante, referencia: m.procedencia.referencia, versao: m.procedencia.versao, validacaoDimensional: 'pendente', aviso: AVISO_PROCEDENCIA, arquivo: m.procedencia.arquivo, importadoEm: m.procedencia.importadoEm },
    },
  }
  return JSON.stringify(arq, null, 2) + '\n'
}

export type Leitura = { ok: true; modelo: ModeloSalvo; ficticio: boolean } | { ok: false; erro: string }

const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown, [a, b]: readonly [number, number]) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b
const txt = (v: unknown, vazio = true) => typeof v === 'string' && v.length <= LIMITES.texto && (vazio || v.trim().length > 0)

function chaves(o: Record<string, unknown>, exatas: string[], opcionais: string[] = []): string | null {
  for (const k of Object.keys(o)) if (!exatas.includes(k) && !opcionais.includes(k)) return `campo “${k}” não pertence a este formato`
  for (const k of exatas) if (!(k in o)) return `falta o campo “${k}”`
  return null
}

/** Problemas de coerência (sem "consertar" nenhum número). Vazio = coerente. */
export function coerencia(m: ModeloSalvo): string[] {
  const p: string[] = []
  m.tamanhos.forEach((t, k) => {
    if (t.espessuraMm !== undefined && 2 * t.espessuraMm >= t.diametroExternoMm) p.push(`Tamanho ${t.rotulo}: espessura incompatível com o diâmetro.`)
    const interno = t.espessuraMm !== undefined ? t.diametroExternoMm - 2 * t.espessuraMm : t.diametroExternoMm
    if (t.cabecasCompativeisMm.some((c) => c > interno)) p.push(`Tamanho ${t.rotulo}: cabeça maior que o diâmetro interno.`)
    if (k > 0 && t.diametroExternoMm <= m.tamanhos[k - 1].diametroExternoMm) p.push(`Tamanho ${t.rotulo}: diâmetro não cresce em relação ao anterior.`)
  })
  if (!m.procedencia.fabricante.trim() || !m.procedencia.referencia.trim()) p.push('Informe fabricante e referência do documento.')
  return p
}

export function lerModelo(texto: string, bytes = texto.length): Leitura {
  const falha = (e: string): Leitura => ({ ok: false, erro: `${e} Nada foi aberto; o trabalho atual continua.` })
  if (bytes === 0) return falha('Arquivo vazio.')
  if (bytes > LIMITE_BYTES_MODELO) return falha('Arquivo grande demais para um modelo de tamanhos (limite 512 kB).')
  let d: unknown
  try { d = JSON.parse(texto) } catch { return falha('O arquivo não é um JSON válido.') }
  if (!obj(d)) return falha('O arquivo não é um modelo de tamanhos.')
  if (d.formato !== FORMATO_MODELO) return falha(d.formato === undefined ? 'Este JSON não é um modelo salvo pelo Estúdio (sem o campo “formato”). Modelos salvos antes desta versão precisam ser montados de novo a partir do PDF.' : 'Formato desconhecido: este arquivo não é um modelo de tamanhos do Estúdio.')
  if (typeof d.versao !== 'number' || !Number.isInteger(d.versao)) return falha('Versão inválida.')
  if (d.versao > VERSAO_MODELO) return falha(`Versão ${d.versao} é mais nova que esta página (${VERSAO_MODELO}). Atualize a página.`)
  if (d.versao !== VERSAO_MODELO) return falha(`Versão ${d.versao} não é suportada.`)
  let e = chaves(d, ['formato', 'versao', 'ficticio', 'modelo']); if (e) return falha(`Estrutura inválida: ${e}.`)
  if (typeof d.ficticio !== 'boolean') return falha('Estrutura inválida: “ficticio” precisa ser verdadeiro ou falso.')
  const m = d.modelo
  if (!obj(m)) return falha('Estrutura inválida: falta o modelo.')
  e = chaves(m, ['id', 'nome', 'categoria', 'tamanhos', 'procedencia']); if (e) return falha(`Estrutura inválida: ${e}.`)
  if (m.categoria !== 'acetabular') return falha('Categoria não suportada (só cúpula acetabular nesta versão).')
  if (!txt(m.nome, false) || typeof m.id !== 'string' || !/^importado-[\w-]{0,160}$/.test(m.id)) return falha('Nome ou identificador inválido.')
  if (!Array.isArray(m.tamanhos) || m.tamanhos.length < LIMITES.tamanhos[0] || m.tamanhos.length > LIMITES.tamanhos[1]) return falha(`O modelo precisa ter de ${LIMITES.tamanhos[0]} a ${LIMITES.tamanhos[1]} tamanhos.`)
  for (const [k, t] of m.tamanhos.entries()) {
    const n = k + 1
    if (!obj(t)) return falha(`Tamanho ${n}: estrutura inválida.`)
    e = chaves(t, ['rotulo', 'diametroExternoMm', 'cabecasCompativeisMm', 'origem'], ['espessuraMm']); if (e) return falha(`Tamanho ${n}: ${e}.`)
    if (!txt(t.rotulo, false) || (t.rotulo as string).length > 20 || !txt(t.origem)) return falha(`Tamanho ${n}: rótulo ou origem inválidos.`)
    if (!num(t.diametroExternoMm, LIMITES.diametroMm)) return falha(`Tamanho ${n}: diâmetro externo fora de ${LIMITES.diametroMm[0]}–${LIMITES.diametroMm[1]} mm.`)
    if (t.espessuraMm !== undefined && !num(t.espessuraMm, LIMITES.espessuraMm)) return falha(`Tamanho ${n}: espessura fora de ${LIMITES.espessuraMm[0]}–${LIMITES.espessuraMm[1]} mm.`)
    if (!Array.isArray(t.cabecasCompativeisMm) || t.cabecasCompativeisMm.length > LIMITES.cabecas || !t.cabecasCompativeisMm.every((c) => num(c, LIMITES.cabecaMm))) return falha(`Tamanho ${n}: cabeças compatíveis inválidas (até ${LIMITES.cabecas}, de ${LIMITES.cabecaMm[0]} a ${LIMITES.cabecaMm[1]} mm).`)
  }
  const p = m.procedencia
  if (!obj(p)) return falha('Falta a procedência.')
  e = chaves(p, ['tipo', 'fabricante', 'referencia', 'versao', 'validacaoDimensional', 'aviso', 'arquivo', 'importadoEm']); if (e) return falha(`Procedência inválida: ${e}.`)
  if (p.tipo !== 'importado-usuario') return falha('Procedência inválida: o tipo só pode ser “importado-usuario”.')
  if (p.validacaoDimensional !== 'pendente') return falha('O arquivo não pode marcar a validação dimensional como feita: ela é sempre pendente no Estúdio.')
  if (!txt(p.fabricante, false) || !txt(p.referencia, false) || !txt(p.versao) || !txt(p.arquivo) || !txt(p.aviso)) return falha('Procedência inválida: fabricante e referência são obrigatórios; textos de até 200 caracteres.')
  if (typeof p.importadoEm !== 'string' || !/^\d{4}-\d\d-\d\dT/.test(p.importadoEm) || Number.isNaN(Date.parse(p.importadoEm))) return falha('Procedência inválida: data de importação.')
  const modelo = m as unknown as ModeloSalvo
  const c = coerencia({ ...modelo, procedencia: { ...modelo.procedencia } })
  if (c.length) return falha(`Números incoerentes: ${c[0]}`)
  // o aviso nunca vem do arquivo: volta o texto fixo
  return { ok: true, ficticio: d.ficticio, modelo: { ...modelo, procedencia: { ...modelo.procedencia, aviso: AVISO_PROCEDENCIA } } }
}
