/**
 * Implant Studio: extrai TABELAS de tamanhos de um catálogo em PDF que a própria pessoa enviou.
 * Só lê texto posicionado (pdf.js, Apache-2.0); nada é inventado: cada número importado guarda
 * página e posição de origem, e o modelo nasce com validação dimensional "pendente".
 * Acesso a um catálogo público não autoriza redistribuir: o arquivo importado fica só com quem importou.
 */
export interface ItemTexto { pagina: number; x: number; y: number; texto: string }
export interface Celula { texto: string; x: number; y: number; pagina: number }
export interface Tabela { pagina: number; titulo: string; cabecalho: string[]; linhas: Celula[][]; colunasX: number[] }

const numero = (s: string) => /^[-+]?\d+([.,]\d+)?$/.test(s.trim())
export const paraNumero = (s: string) => Number(s.trim().replace(',', '.'))

/** Agrupa itens em linhas (mesmo y, com tolerância) e cada linha em células ordenadas por x. */
export function linhasDaPagina(itens: ItemTexto[], tolY = 3): Celula[][] {
  const ord = [...itens].filter((i) => i.texto.trim()).sort((a, b) => b.y - a.y || a.x - b.x)
  const linhas: Celula[][] = []
  for (const it of ord) {
    const l = linhas.find((ln) => Math.abs(ln[0].y - it.y) <= tolY)
    const c = { texto: it.texto.trim(), x: it.x, y: it.y, pagina: it.pagina }
    if (l) l.push(c); else linhas.push([c])
  }
  return linhas.map((l) => l.sort((a, b) => a.x - b.x))
}

/**
 * Detecta tabelas: sequências de ≥ 3 linhas consecutivas em que a maioria das células é numérica e as
 * colunas se alinham (mesmo número de células, x parecido). A linha de texto logo acima vira cabeçalho
 * e a anterior a ela, o título.
 */
export function detectarTabelas(itens: ItemTexto[], tolX = 12): Tabela[] {
  const porPag = new Map<number, ItemTexto[]>()
  for (const i of itens) porPag.set(i.pagina, [...(porPag.get(i.pagina) ?? []), i])
  const out: Tabela[] = []
  for (const [pagina, its] of porPag) {
    const L = linhasDaPagina(its)
    const ehDado = (l: Celula[]) => l.length >= 2 && l.filter((c) => numero(c.texto) || /^\d+(\/\d+)+$/.test(c.texto)).length >= Math.ceil(l.length * 0.6)
    const alinhada = (a: Celula[], b: Celula[]) => a.length === b.length && a.every((c, k) => Math.abs(c.x - b[k].x) <= tolX)
    let i = 0
    while (i < L.length) {
      if (!ehDado(L[i])) { i++; continue }
      let j = i + 1
      while (j < L.length && ehDado(L[j]) && alinhada(L[i], L[j])) j++
      if (j - i >= 3) {
        const cab = i > 0 && L[i - 1].length === L[i].length ? L[i - 1] : undefined
        const tit = cab && i > 1 ? L[i - 2].map((c) => c.texto).join(' ') : ''
        out.push({ pagina, titulo: tit, cabecalho: cab ? cab.map((c) => c.texto) : L[i].map((_, k) => `Coluna ${k + 1}`), linhas: L.slice(i, j), colunasX: L[i].map((c) => c.x) })
      }
      i = Math.max(j, i + 1)
    }
  }
  return out
}

export type CampoCupula = 'ignorar' | 'rotulo' | 'diametroExternoMm' | 'diametroInternoMm' | 'espessuraMm' | 'cabecasCompativeisMm'
export interface CupulaImportada {
  id: string; nome: string; categoria: 'acetabular'
  tamanhos: { rotulo: string; diametroExternoMm: number; cabecasCompativeisMm: number[]; espessuraMm?: number; origem: string }[]
  procedencia: { tipo: 'importado-usuario'; fabricante: string; referencia: string; versao: string; validacaoDimensional: 'pendente'; aviso: string; arquivo: string; importadoEm: string }
  problemas: string[]
}

/** Identificador do modelo pelo nome (sem acentos): o mesmo ao salvar e ao reabrir. */
export const idModelo = (nome: string) => `importado-${nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '')}`

/** Converte a tabela mapeada em um modelo de cúpula; valida coerência sem "consertar" nenhum número. */
export function montarCupula(t: Tabela, mapa: CampoCupula[], meta: { nome: string; fabricante: string; referencia: string; versao: string; arquivo: string }): CupulaImportada {
  const col = (c: CampoCupula) => mapa.indexOf(c)
  const problemas: string[] = []
  if (col('rotulo') < 0) problemas.push('Falta a coluna do rótulo do tamanho.')
  if (col('diametroExternoMm') < 0) problemas.push('Falta a coluna do diâmetro externo.')
  const tamanhos = t.linhas.map((l, k) => {
    const v = (c: CampoCupula) => (col(c) >= 0 ? l[col(c)]?.texto ?? '' : '')
    const de = paraNumero(v('diametroExternoMm'))
    const esp = v('espessuraMm') ? paraNumero(v('espessuraMm')) : undefined
    const di = v('diametroInternoMm') ? paraNumero(v('diametroInternoMm')) : undefined
    const cab = v('cabecasCompativeisMm') ? v('cabecasCompativeisMm').split(/[/;, ]+/).filter(Boolean).map(paraNumero) : []
    if (!Number.isFinite(de) || de <= 0) problemas.push(`Linha ${k + 1}: diâmetro externo inválido ("${v('diametroExternoMm')}").`)
    if (di !== undefined && esp !== undefined && Math.abs(de - 2 * esp - di) > 0.2) problemas.push(`Linha ${k + 1}: externo − 2×espessura (${(de - 2 * esp).toFixed(1)}) ≠ interno (${di.toFixed(1)}).`)
    if (cab.some((c) => di !== undefined && c > di)) problemas.push(`Linha ${k + 1}: cabeça maior que o diâmetro interno.`)
    return { rotulo: v('rotulo') || `#${k + 1}`, diametroExternoMm: de, cabecasCompativeisMm: cab, espessuraMm: esp, origem: `p. ${l[0].pagina}, y ${l[0].y.toFixed(0)}` }
  })
  for (let k = 1; k < tamanhos.length; k++) if (tamanhos[k].diametroExternoMm <= tamanhos[k - 1].diametroExternoMm) problemas.push(`Linha ${k + 1}: diâmetro não cresce em relação à anterior.`)
  if (!meta.fabricante.trim() || !meta.referencia.trim()) problemas.push('Informe fabricante e referência do documento.')
  return {
    id: idModelo(meta.nome), nome: meta.nome, categoria: 'acetabular', tamanhos,
    procedencia: { tipo: 'importado-usuario', fabricante: meta.fabricante, referencia: meta.referencia, versao: meta.versao, validacaoDimensional: 'pendente', aviso: 'Importado pelo usuário de documento próprio; conferir cada medida com o fabricante antes de qualquer uso. Não redistribuir.', arquivo: meta.arquivo, importadoEm: new Date().toISOString() },
    problemas,
  }
}
