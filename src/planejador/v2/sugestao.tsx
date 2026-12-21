/**
 * Radiografia própria: os pontos do caso de exemplo, levados à imagem da pessoa, são só sugestão (fantasma).
 * Nenhum número clínico (medida, laudo, plano) aparece sobre a imagem dela antes de ela pôr os marcos.
 */
import { useRef } from 'react'
import type { Medida } from './Tela'
import { AvisoToque, PainelAlvo } from './fraturas/PainelAlvo'

export const NOTA_MARCAR = 'marque os pontos'
export const RESUMO_MARCAR = 'Marque os pontos na sua radiografia'

/** Os cartões sem valor: o nome da medida fica, o número vira "—" até os marcos serem da pessoa. */
export function semMarcos(itens: Medida[]): Medida[] {
  return itens.map((m) => ({ rot: m.rot, val: '—', nota: NOTA_MARCAR }))
}

/** Aviso no lugar do laudo, das medidas ou do plano enquanto faltam marcos. */
export function AvisoMarcar({ faltam, total, umDeCada }: { faltam: number; total: number; /** os pontos aparecem um de cada vez (alvo na sugestão ou toque) */ umDeCada?: boolean }) {
  if (umDeCada) return <p className="v-aviso v-falta-marcar"><b>Faltam {faltam} de {total} pontos seus.</b> Um ponto de cada vez: aceite a sugestão
    ou toque no lugar certo da sua radiografia. Medidas, laudo e plano aparecem quando todos estiverem marcados.</p>
  return <p className="v-aviso v-falta-marcar"><b>Faltam {faltam} de {total} pontos seus.</b> Clique na radiografia para pôr cada ponto, na ordem; depois arraste para ajustar.
    Medidas, laudo e plano aparecem quando todos estiverem marcados.</p>
}

/** Ponto ainda sugerido: mais fraco, para a pessoa ver que falta confirmar. */
export const OPACIDADE_SUGESTAO = 0.5

/**
 * Radiografia própria, módulos de ponto único (Tales, 15/12/2026: "não tem que deixar as medidas jogadas no raio
 * X"): o ponto que a pessoa ainda não pôs NÃO aparece na imagem (a posição do exemplo cai em anatomia errada) e
 * nenhuma linha usa ponto não posto. O próximo ponto vem só no painel e no aviso do visor; o toque na imagem o põe.
 * Só vale com `ativo` (radiografia própria, passo de marcar).
 */
export function useToqueProprio<T extends string>({ ativo, ids, postos, por, nome, largura, altura, cor = '#f4cf7c', vista, numero }: {
  numero?: (id: T) => number
  cor?: string
  /** módulo de uma só vista (ex.: "AP"): numa imagem com duas vistas, o clique vai nela */
  vista?: string
  ativo: boolean
  /** na ordem em que a pessoa deve marcar (a do guia "Como marcar") */
  ids: readonly T[]
  postos: ReadonlySet<T>
  por: (novos: Partial<Record<T, { x: number; y: number }>>) => void
  nome: (c: T) => string
  largura: number
  altura: number
}) {
  const pegou = useRef(false)
  const k = ativo ? ids.find((c) => !postos.has(c)) : undefined
  const ponto = k ? { n: numero?.(k) ?? (ids.indexOf(k) + 1), nome: nome(k).charAt(0).toUpperCase() + nome(k).slice(1) + (vista ? ` (na vista ${vista})` : '') } : undefined
  const tocar = (q: { x: number; y: number }) => {
    if (pegou.current) { pegou.current = false; return }
    if (!k || q.x < 0 || q.y < 0 || q.x > largura || q.y > altura) return
    por({ [k]: { x: q.x, y: q.y } } as Partial<Record<T, { x: number; y: number }>>)
  }
  return {
    /** o próximo ponto a marcar */
    k, ponto, total: ids.length,
    /** no painel, ANTES do guia "Como marcar" (senão cai abaixo da dobra); e o aviso no alto do visor */
    painel: ponto ? <PainelAlvo cor={cor} toque={ponto} dicaToque="Clique no lugar certo da radiografia. Depois, arraste para ajustar." /> : null,
    aviso: <AvisoToque ponto={ponto} cor={cor} />,
    /** o ponto aparece na imagem? (exemplo: sempre; radiografia própria: só o já posto) */
    mostra: (c: T) => !ativo || postos.has(c),
    /** todos os pontos de que a linha precisa estão postos? */
    ok: (...cs: T[]) => cs.every((c) => !ativo || postos.has(c)),
    aoTocar: k ? tocar : undefined,
    /** ao pegar um marco: o toque que vem depois não põe ponto */
    pegar: () => { pegou.current = true },
    soltar: () => { pegou.current = false },
  }
}
