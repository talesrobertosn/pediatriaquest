/**
 * O alvo do passo Marcar segue a sugestão (Tales, 15/12/2026), na radiografia própria:
 * - ponto com sugestão do "Medir sozinho": o alvo numerado fica NA sugestão, com o selo de confiança; aceitar ou
 *   arrastar põe o ponto (conta como posto pela pessoa);
 * - ponto sem sugestão ("marque você"): nada na imagem (a posição do exemplo cai em anatomia errada); um aviso diz
 *   onde tocar e o primeiro toque põe o ponto ali;
 * - as sugestões das outras etapas ficam escondidas (uma medida de cada vez).
 * Funções puras: testadas em planejador/testes/alvoSugestao.test.ts.
 */
import type { Vec } from '../../nucleo/geometria'

export type NivelSugestao = 'alta' | 'moderada'
export interface Sugestao { p: Vec; nivel: NivelSugestao }
export type Sugestoes = ReadonlyMap<string, Sugestao>

export type EstadoPonto = { k: string; modo: 'posto' } | { k: string; modo: 'sugestao'; p: Vec; nivel: NivelSugestao } | { k: string; modo: 'marque' }

/** Cada ponto da etapa: já posto, com sugestão (alvo na sugestão) ou sem nada (marque você). */
export function estadoDosPontos(marcos: readonly string[], postos: ReadonlySet<string>, sug: Sugestoes): EstadoPonto[] {
  return marcos.map((k) => {
    if (postos.has(k)) return { k, modo: 'posto' }
    const s = sug.get(k)
    return s ? { k, modo: 'sugestao', p: s.p, nivel: s.nivel } : { k, modo: 'marque' }
  })
}

/** Onde cada ponto aparece: o posto onde a pessoa o pôs; o sugerido na sugestão; o resto, onde estava (não desenhado). */
export function posicoesExibidas<T extends string>(p: Record<T, Vec>, postos: ReadonlySet<string>, sug: Sugestoes): Record<T, Vec> {
  const r = { ...p }
  for (const [k, s] of sug) if (k in r && !postos.has(k)) r[k as T] = s.p
  return r
}

// Na PA, um toque no estiloide (3) nunca deve preencher o canto ulnar (4) por
// haver uma proposta pendente para o 3. A pessoa precisa conferir cada lado.
const liberado = (k: string, postos: ReadonlySet<string>) => k !== 'cantoUlnar' || postos.has('estiloide')

/** Dos marcos desenhados, tira os que não foram postos nem têm sugestão (a posição do exemplo não aparece). */
export function semPosicaoDoExemplo(desenhados: ReadonlySet<string>, postos: ReadonlySet<string>, sug: Sugestoes): Set<string> {
  return new Set([...desenhados].filter((k) => postos.has(k) || (liberado(k, postos) && sug.has(k))))
}

/** Os pontos a pôr ao aceitar `ids`: só os ainda não postos que têm sugestão, cada um na sua sugestão. */
export function aceitarSugestoes(ids: readonly string[], postos: ReadonlySet<string>, sug: Sugestoes): Record<string, Vec> {
  return Object.fromEntries(ids.filter((k) => !postos.has(k) && liberado(k, postos) && sug.has(k)).map((k) => [k, sug.get(k)!.p]))
}

/** Os ids com sugestão de confiança alta ainda não postos (botão "Aceitar todas as altas"). */
export function idsAltas(postos: ReadonlySet<string>, sug: Sugestoes, permitidos?: ReadonlySet<string>): string[] {
  return [...sug].filter(([k, s]) => s.nivel === 'alta' && liberado(k, postos) && !postos.has(k) && (!permitidos || permitidos.has(k))).map(([k]) => k)
}

/** O primeiro ponto da etapa que falta e tem sugestão (o "Aceitar este ponto", Enter). */
export const pontoParaAceitar = (marcos: readonly string[], postos: ReadonlySet<string>, sug: Sugestoes) => marcos.find((k) => !postos.has(k) && liberado(k, postos) && sug.has(k))
/** O primeiro ponto da etapa que falta e não tem sugestão: o toque na imagem põe este. */
export const pontoDoToque = (marcos: readonly string[], postos: ReadonlySet<string>, sug: Sugestoes) => marcos.find((k) => !postos.has(k) && liberado(k, postos) && !sug.has(k))

/**
 * Depois de pôr pontos: fica na etapa se ainda falta ponto nela; senão vai à próxima etapa com ponto faltando
 * (adiante primeiro, depois do início); com tudo posto, fica onde está.
 */
export function etapaSeguinte(etapas: readonly { marcos: readonly string[] }[], atual: number, postos: ReadonlySet<string>, ignorar: (k: string) => boolean = () => false): number {
  const falta = (i: number) => etapas[i].marcos.some((k) => !ignorar(k) && !postos.has(k))
  if (etapas[atual] && falta(atual)) return atual
  for (let i = atual + 1; i < etapas.length; i++) if (falta(i)) return i
  for (let i = 0; i < atual; i++) if (falta(i)) return i
  return atual
}

/** O contador do painel: "Sugeri 11 de 19; 2 nesta etapa". */
export function textoContagem(sugeridos: number, total: number, nestaEtapa: number): string {
  if (!sugeridos) return 'Nenhum ponto com confiança suficiente nesta imagem. Marque à mão: o guia mostra cada ponto.'
  return `Sugeri ${sugeridos} de ${total}; ${nestaEtapa === 0 ? 'nenhum' : nestaEtapa} nesta etapa.`
}

/** Na composta, as etapas já estão em ordem PA → perfil. Não pare no degrau manual durante a revisão. */
export function etapaSugerida(etapas: readonly { marcos: readonly string[] }[], postos: ReadonlySet<string>, sug: Sugestoes): number | undefined {
  const indice = etapas.findIndex(e => pontoParaAceitar(e.marcos, postos, sug) !== undefined)
  return indice < 0 ? undefined : indice
}
