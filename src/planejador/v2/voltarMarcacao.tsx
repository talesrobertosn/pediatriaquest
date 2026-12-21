/**
 * Voltar a marcação (Tales, 15/12/2026): "Marcou errado? Precisa de um botão de voltar." Peças que a Tela mostra no
 * passo Marcar de todos os módulos: o botão "Voltar ponto" (painel e visor), "Refazer", a lista de pontos com
 * "Remarcar" e o ponto ativo. Usam o histórico que já existe (useArraste: desfazer e refazer); nada de histórico novo.
 */
import { useMemo } from 'react'
import { nomeMarco } from '../modulos/nomesMarcos'
import { Icone } from './icones'

export interface ItemPonto { id: string; /** número do ponto (o mesmo da bolinha na radiografia) */ n: number; nome: string; posto: boolean }
export interface PontosVoltar {
  itens: ItemPonto[]
  /** o ponto ativo: o próximo toque na imagem o põe (depois de Voltar ponto ou Remarcar) */
  ativo?: string
  remarcar: (id: string) => void
  soltarAtivo: () => void
  /** contador de desfazeres e os pontos devolvidos: a Tela mostra o aviso a cada novo */
  desfeito: { ids: string[]; n: number } | null
}

/** O que useArraste entrega e a lista precisa (genérico: cada módulo tem as suas chaves). */
interface ArrasteLista<T extends string> {
  p: Record<T, unknown>
  postos: ReadonlySet<T>
  alvo: T | null
  remarcar: (k: T) => void
  limparAlvo: () => void
  desfeito: { ids: T[]; n: number } | null
}

/**
 * Lista de pontos de um módulo para a Tela. `ids` é a ordem em que aparecem (a do módulo; sem ela, as chaves dos
 * pontos) e `nome` dá o nome de cada um (sem ele, o nome dos marcos da bancada).
 */
export function usePontosVoltar<T extends string>(a: ArrasteLista<T>, ids?: readonly T[], nome: (k: T) => string = nomeMarco, numero?: (k: T) => number | undefined): PontosVoltar {
  const lista = ids ?? (Object.keys(a.p) as T[])
  const chave = lista.join('|')
  const postos = a.postos
  return useMemo(() => ({
    itens: lista.map((k, i) => ({ id: k, n: numero?.(k) ?? i + 1, nome: nome(k), posto: postos.has(k) })),
    ativo: a.alvo ?? undefined,
    remarcar: (id: string) => a.remarcar(id as T),
    soltarAtivo: a.limparAlvo,
    desfeito: a.desfeito,
  }), [chave, postos, a.alvo, a.desfeito]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** "Ponto 7 (nome) desfeito: clique na imagem para marcar de novo." */
export function avisoDeVolta(pontos: PontosVoltar | undefined, ids: readonly string[]): string {
  if (!pontos || !ids.length) return 'Marcação desfeita.'
  if (ids.length > 1) return `${ids.length} pontos desfeitos de uma vez. Toque Voltar ponto de novo para continuar voltando.`
  const item = pontos.itens.find((i) => i.id === ids[0]), n = item?.n ?? 0, nome = item?.nome
  return `Ponto ${n > 0 ? `${n} ` : ''}${nome ? `(${nome}) ` : ''}desfeito: clique na imagem para marcar de novo.`
}

export function BarraVoltar({ voltar, refazer, podeDesfazer, podeRefazer, no = 'painel' }: {
  voltar: () => void; refazer?: () => void; podeDesfazer: boolean; podeRefazer: boolean; no?: 'painel' | 'visor'
}) {
  return <div className={`v-voltar v-voltar-${no}`} role="group" aria-label="Voltar a marcação">
    <button type="button" className="v-btn v-voltar-ponto" onClick={voltar} disabled={!podeDesfazer}
      title={podeDesfazer ? 'Voltar ponto: desfaz o último ponto colocado ou movido (Ctrl+Z ou Backspace)' : 'Nada para voltar'}>
      <Icone nome="desfazer" tam={18} />Voltar ponto <span className="v-voltar-tecla">(Ctrl+Z)</span>
    </button>
    {refazer && <button type="button" className="v-btn v-voltar-refazer" onClick={refazer} disabled={!podeRefazer}
      title={podeRefazer ? 'Refazer o ponto que voltou (Ctrl+Shift+Z ou Ctrl+Y)' : 'Nada para refazer'}>
      <Icone nome="refazer" tam={15} />Refazer
    </button>}
  </div>
}

/** Lista dos pontos do módulo: o ponto ativo em destaque e "Remarcar" em cada ponto já marcado. */
export function ListaPontos({ pontos }: { pontos: PontosVoltar }) {
  const marcados = pontos.itens.filter((i) => i.posto).length
  return <details className="v-pontos-lista" open>
    <summary>Pontos <span>{marcados} de {pontos.itens.length} marcados</span></summary>
    {pontos.ativo && <p className="v-pontos-ativo" role="status">
      <Icone nome="ponto" tam={16} /><span><b>Ponto ativo: {pontos.itens.find((i) => i.id === pontos.ativo)?.nome ?? pontos.ativo}.</b> Clique na imagem para marcar.</span>
      <button type="button" className="v-btn" onClick={pontos.soltarAtivo}>Cancelar</button>
    </p>}
    <ol>
      {pontos.itens.map((i) => <li key={i.id} className={`${i.posto ? 'posto' : 'falta'}${pontos.ativo === i.id ? ' ativo' : ''}`}>
        <b>{i.n}</b><span>{i.nome}</span>
        {i.posto
          ? <button type="button" className="v-btn v-remarcar" onClick={() => pontos.remarcar(i.id)} title={`Remarcar: apaga o ponto ${i.n} e o próximo clique na imagem o recoloca`} aria-label={`Remarcar o ponto ${i.n}: ${i.nome}`}><Icone nome="ponto" tam={15} />Remarcar</button>
          : pontos.ativo === i.id
            ? <i className="v-pontos-falta">clique na imagem</i>
            // ponto que falta (cancelado ou nunca posto): pode virar o ponto ativo de novo
            : <button type="button" className="v-btn v-remarcar" onClick={() => pontos.remarcar(i.id)} title={`Marcar: o próximo clique na imagem põe o ponto ${i.n}`} aria-label={`Marcar o ponto ${i.n}: ${i.nome}`}><Icone nome="ponto" tam={15} />Marcar</button>}
      </li>)}
    </ol>
  </details>
}
