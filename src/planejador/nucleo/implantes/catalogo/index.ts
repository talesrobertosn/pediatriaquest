import suprimed from './suprimed.json'
import type { Plano } from '../../plano'

export const PECAS = ['haste', 'cúpula', 'inserto', 'cabeça'] as const
export type Peca = typeof PECAS[number]
export const ROTULO: Record<Peca, string> = { haste: 'Haste', 'cúpula': 'Cúpula', inserto: 'Inserto', 'cabeça': 'Cabeça e colo' }
export const AVISO_CATALOGO = 'Molde aproximado pelas dimensões publicadas. Confira com o molde oficial do fabricante.'
export const NAO_PUBLICADO = 'não publicado'

interface DimensoesColo {
  comprimentoColoMm?: number
  offsetMm?: number
  offsetVerticalMm?: number
  alturaColoMm?: number
  ajusteComprimentoMm?: number
}
interface Tamanho extends DimensoesColo {
  tamanho: string
  codigo?: string
  udi?: string
  comprimentoMm?: number
  larguraProximalMm?: number
  larguraDistalMm?: number
  diametroMm?: number
  diametroExternoMm?: number
  diametroInternoMm?: number
  anguloColoDiafiseGraus?: number
  colos?: (DimensoesColo & { variacaoMm: number })[]
  offsetCabecaMm?: number
  grupo?: string
  comSaia?: boolean
  cabecasPolietilenoMm?: number[]
  conflito?: string
}
interface Fonte { url: string; pagina: number; assunto: string }
export interface Linha {
  id: string
  fabricante: string
  nome: string
  tipo: Peca
  fixacao?: string
  cone?: string
  url: string
  pagina?: number
  baseDados?: string
  paginaImpressa?: number
  paginaDesenho?: number
  paginaCodigos?: number
  urlCodigos?: string
  data: string
  anvisa?: string
  observacao?: string
  revisaoPendente?: boolean
  fontes?: Fonte[]
  tamanhos: Tamanho[]
}

// Cada arquivo é uma linha. No plano ficam os identificadores, nunca dimensões vindas de um JSON do usuário.
const arquivos = import.meta.glob<Omit<Linha, 'id'>>(['./nacionais/*.json', './internacionais/*.json'], { eager: true, import: 'default' })
export const LINHAS = Object.entries(arquivos).map(([caminho, linha]) => ({
  ...linha, id: caminho.slice(2, -5),
})).sort((a, b) => a.fabricante.localeCompare(b.fabricante, 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR'))
export interface Escolha { empresa: string; linha?: string; referencia?: string; colo?: number }
export type Selecao = Partial<Record<Peca, Escolha>>
export type PlanoComCatalogo = Plano
export const catalogoDo = (p: PlanoComCatalogo) => p.catalogoAtq
export const referencia = (t: Tamanho) => t.codigo ?? t.tamanho
export const mm = (v?: number) => v == null ? NAO_PUBLICADO : String(v).replace('.', ',') + ' mm'
export const DISTRIBUIDORA = suprimed
export const daEmpresa = (l: Linha, empresa?: string) =>
  empresa === suprimed.nome ? suprimed.linhasParaConferencia.includes(l.id) : l.fabricante === empresa
export const linhaDa = (tipo: Peca, escolha?: Escolha) => LINHAS.find(l =>
  l.id === escolha?.linha && daEmpresa(l, escolha?.empresa) && l.tipo === tipo)
export function resolver(tipo: Peca, escolha?: Escolha) {
  const linha = linhaDa(tipo, escolha)
  const base = linha?.tamanhos.find(t => referencia(t) === escolha?.referencia)
  if (!linha || !base) return
  const colo = base.colos?.find(c => c.variacaoMm === escolha?.colo)
  // O colo muda em conjunto com suas cotas publicadas. Não interpolar entre as opções.
  if (base.colos?.length && !colo) return
  return { linha, tamanho: { ...base, ...colo }, colo }
}
export function fonteRegistro(l: Linha, t: Tamanho) {
  if (t.udi) return 'https://api.fda.gov/device/udi.json?search=identifiers.id:' + t.udi
  return l.url
}
export function fontes(l: Linha): Fonte[] {
  if (!l.pagina) return []
  return [
    { url: l.url, pagina: l.pagina, assunto: 'Tabela' },
    ...(l.paginaDesenho ? [{ url: l.url, pagina: l.paginaDesenho, assunto: 'Desenho' }] : []),
    ...(l.paginaCodigos ? [{ url: l.url, pagina: l.paginaCodigos, assunto: 'Referências' }] : []),
    ...(l.fontes ?? []),
  ]
}

export function avisosCatalogo(s: Selecao) {
  const h = resolver('haste', s.haste), c = resolver('cúpula', s.cúpula)
  const i = resolver('inserto', s.inserto), b = resolver('cabeça', s.cabeça)
  const avisos: string[] = []
  for (const tipo of PECAS) {
    const item = resolver(tipo, s[tipo])
    if (s[tipo]?.empresa === suprimed.nome) {
      avisos.push(ROTULO[tipo] + ' · Suprimed Implantes · ' + suprimed.familias[tipo] + '. Confira o produto na etiqueta.')
    }
    if (s[tipo]?.empresa && !item) avisos.push(ROTULO[tipo] + ' com seleção incompleta.')
    if (tipo === 'haste' && item && !item.tamanho.comprimentoMm) avisos.push('Comprimento da haste não publicado. Molde da haste indisponível.')
    if (item?.tamanho.conflito) avisos.push(item.tamanho.conflito)
    if (item?.linha.revisaoPendente) avisos.push(ROTULO[tipo] + ' com registro a conferir. Molde indisponível.')
  }
  if (new Set([h, c, i, b].flatMap(p => p ? [p.linha.fabricante] : [])).size > 1) avisos.push('Empresas diferentes. Não presuma intercambialidade.')
  if (h?.colo && b?.tamanho.offsetCabecaMm != null && h.colo.variacaoMm !== b.tamanho.offsetCabecaMm) avisos.push('A variação de colo da haste difere da cabeça escolhida.')
  if (h?.linha.cone && b?.linha.cone && h.linha.cone !== b.linha.cone) avisos.push('Cones da haste e da cabeça diferentes.')
  if (i?.tamanho.grupo && c?.tamanho.diametroExternoMm && i.linha.nome.startsWith('PHENOM Poly II') &&
    (!c.linha.nome.startsWith('PHENOM Poly PS') || !i.tamanho.grupo.split('/').includes(String(c.tamanho.diametroExternoMm)))) {
    avisos.push('Cúpula fora do grupo nominal do inserto PHENOM Poly II.')
  }
  if (i && c && i.tamanho.diametroExternoMm != null && c.tamanho.diametroInternoMm != null && c.tamanho.diametroInternoMm !== i.tamanho.diametroExternoMm) avisos.push('Diâmetros da cúpula e do inserto incompatíveis.')
  if (i && b && i.tamanho.diametroInternoMm != null && b.tamanho.diametroMm != null && i.tamanho.diametroInternoMm !== b.tamanho.diametroMm) avisos.push('Diâmetros do inserto e da cabeça incompatíveis.')
  if (b?.tamanho.diametroMm && c?.tamanho.cabecasPolietilenoMm && !c.tamanho.cabecasPolietilenoMm.includes(b.tamanho.diametroMm)) avisos.push('Cabeça fora da tabela da cúpula para polietileno.')
  return avisos
}

export function celulaCatalogo(s: Selecao, linha: number) {
  const c = resolver('cúpula', s.cúpula), h = resolver('haste', s.haste)
  if (linha === 0) return c?.tamanho.diametroExternoMm?.toString().replace('.', ',') ?? '—'
  if (linha === 1) return h?.tamanho.tamanho ?? '—'
  return '—'
}

export function linhasCatalogo(s: Selecao) {
  const linhas: string[] = []
  for (const tipo of PECAS) {
    const item = resolver(tipo, s[tipo])
    if (!item) continue
    const { linha: l, tamanho: t, colo } = item
    const dados = [l.fabricante + ' ' + l.nome, 'tam. ' + t.tamanho, t.codigo && 'ref. ' + t.codigo,
      colo && 'colo ' + mm(colo.variacaoMm), t.comprimentoMm && 'compr. ' + mm(t.comprimentoMm),
      !t.conflito && t.offsetMm && !t.tamanho.includes('offset') && 'offset ' + mm(t.offsetMm), t.anguloColoDiafiseGraus && t.anguloColoDiafiseGraus + '°',
      t.diametroExternoMm && 'Ø ext. ' + mm(t.diametroExternoMm), t.diametroInternoMm && 'Ø int. ' + mm(t.diametroInternoMm),
      t.diametroMm && 'Ø ' + mm(t.diametroMm), t.offsetCabecaMm != null && !t.tamanho.includes('colo') && 'colo ' + mm(t.offsetCabecaMm), l.fixacao,
      l.pagina ? 'PDF p. ' + l.pagina : t.udi ? 'UDI ' + t.udi : 'Anvisa ' + l.anvisa]
    linhas.push(ROTULO[tipo] + ' · ' + dados.filter(Boolean).join(' · '))
  }
  if (!linhas.length) linhas.push('Nenhum componente de catálogo definido.')
  return [...linhas, ...avisosCatalogo(s), AVISO_CATALOGO, 'Compatibilidade e redução não validadas. Conferir.']
}
