import { useEffect, useState } from 'react'
import { usePontosVoltar } from './voltarMarcacao'
import type { Vec } from '../nucleo/geometria'
import type { useArraste } from '../modulos/ui'
import { nomeMarco } from '../modulos/nomesMarcos'
import { AnelAlvo, cap, corEtapa, OrdemPontos } from './fraturas/coresMarcar'
import { Dock, Instrucao, type Ferramenta } from './Tela'
import { Marco, Traco } from './VisorSvg'

export interface MedidaEtapa<T extends string> { titulo: string; ids: readonly T[] }

const linhasJoelho = [
  { titulo: 'Côndilos', ids: ['condiloMedial', 'condiloLateral'] },
  { titulo: 'Planalto tibial', ids: ['planaltoMedial', 'planaltoLateral'] },
] as const
export const PANORAMICA = [
  { titulo: 'Eixo do fêmur', ids: ['quadril', 'joelhoFemur'] },
  { titulo: 'Eixo da tíbia', ids: ['joelhoTibia', 'tornozelo'] },
  ...linhasJoelho,
] as const
export const CURTO = [
  { titulo: 'Diáfise femoral', ids: ['femurDiafiseProximal', 'femurDiafiseDistal'] },
  { titulo: 'Diáfise tibial', ids: ['tibiaDiafiseProximal', 'tibiaDiafiseDistal'] },
  { titulo: 'Centros do joelho', ids: ['joelhoFemur', 'joelhoTibia'] },
  ...linhasJoelho,
] as const
export const PLACA = [
  { titulo: 'Largura do planalto', ids: ['pl', 'pm'] },
  { titulo: 'Afundamento', ids: ['nivel', 'af'] },
  { titulo: 'Largura dos côndilos', ids: ['fl', 'fm'] },
] as const

/** Na radiografia própria, o único alvo ainda não confirmado é a sugestão do próximo ponto. */
function proximoPonto<T extends string>(ids: readonly T[], postos: ReadonlySet<T>, ativo?: T | null) {
  return ativo && ids.includes(ativo) && !postos.has(ativo) ? ativo : ids.find(id => !postos.has(id))
}

export function pontosDaMedida<T extends string>(ids: readonly T[], postos: ReadonlySet<T>, sugestoes: Partial<Record<T, Vec>>, ativo?: T | null) {
  const alvo = proximoPonto(ids, postos, ativo)
  const visiveis = new Set(ids.filter(id => postos.has(id) || (alvo === id && !!sugestoes[id])))
  return { alvo, visiveis }
}

export function useEtapasMedidas<T extends string>(etapas: readonly MedidaEtapa<T>[], a: ReturnType<typeof useArraste<T>>, propria: boolean, bloquear = false) {
  const [i, definir] = useState(0)
  const pontosVoltar = usePontosVoltar(a, etapas.flatMap(e => [...e.ids]))
  const alvo = a.alvo
  useEffect(() => {
    if (!alvo) return
    const indice = etapas.findIndex(e => e.ids.includes(alvo))
    if (indice >= 0) definir(indice)
  }, [alvo, etapas])
  const mudar = (indice: number) => { a.limparAlvo(); definir(indice) }
  const { titulo, ids } = etapas[i]
  const cor = corEtapa(i)
  const n = (id: T) => etapas.flatMap(e => e.ids).indexOf(id) + 1
  const falta = proximoPonto(ids, a.postos, alvo)
  const pendente = etapas.findIndex(e => e.ids.some(id => !a.postos.has(id)))
  const proxima = i + 1 < etapas.length ? i + 1 : pendente
  const remarcar = alvo && ids.includes(alvo) ? alvo : null
  const tocar = (lim: { largura: number; altura: number }) => {
    if (bloquear) return
    if (remarcar) return (p: Vec) => { a.colocarAlvo(p, lim) }
    if (!falta) return
    return (p: Vec) => {
      if (p.x < 0 || p.y < 0 || p.x > lim.largura || p.y > lim.altura) return
      a.por({ [falta]: p } as Partial<Record<T, Vec>>)
    }
  }
  const painel = <Instrucao n={i + 1} titulo={titulo} cor={cor} frase={<>
    {remarcar ? `Remarque ${nomeMarco(remarcar)}.` : falta ? `Toque em ${nomeMarco(falta)}.` : 'Confira os pontos. Arraste para corrigir.'}
    <OrdemPontos cor={cor} itens={ids.map(id => ({ n: n(id), nome: cap(nomeMarco(id)), feito: propria && a.postos.has(id) }))} />
  </>} />
  const dockCom = (auto?: { item: Ferramenta, aoEscolher: (id: string) => void }) => <Dock ativa={String(i)} aoEscolher={id => auto && id === auto.item.id ? auto.aoEscolher(id) : mudar(Number(id))}
    itens={[...(auto ? [auto.item] : []), ...etapas.map((e, j) => ({ id: String(j), rot: `${j + 1}. ${e.titulo}`, icone: 'linha', cor: corEtapa(j),
      feito: propria ? e.ids.every(id => a.postos.has(id)) : j < i }))]} />
  const avancar = proxima >= 0 || bloquear ? <button type="button" className="v-btn primario"
    disabled={!!falta || bloquear} onClick={() => mudar(proxima)}>{falta ? 'Complete a medida' : 'Próxima medida'}</button> : null

  // No afundamento, só traçar a perpendicular quando a referência estiver conferida.
  const cena = (k: number, sugestoes: Partial<Record<T, Vec>> = {}, projecao?: Vec | null) => {
    const { visiveis } = pontosDaMedida(ids, a.postos, sugestoes, alvo)
    const pontos = { ...a.p }
    if (falta && sugestoes[falta]) pontos[falta] = sugestoes[falta]!
    if (bloquear) return null
    return <>
      {projecao !== null && ids.length === 2 && ids.every(id => visiveis.has(id)) && <>
        {projecao && <Traco a={pontos[ids[0]]} b={projecao} k={k} cor={cor} tracejado />}
        <Traco a={projecao ?? pontos[ids[0]]} b={pontos[ids[1]]} k={k} cor={cor} larg={2.4} tracejado={!!falta} />
      </>}
      {[...visiveis].map(id => <g key={id}>
        {id === falta && <AnelAlvo p={pontos[id]} k={k} cor={cor} falta selo={{ texto: 'conferir', cor }} />}
        <Marco p={pontos[id]} k={k} n={n(id)} cor={cor} ativo={remarcar === id} apagado={!!falta && id !== falta && id !== remarcar} nome={`${n(id)}. ${nomeMarco(id)}${id === falta ? ' (sugestão)' : ''}`}
          onDown={a.pegar(id, visiveis, pontos)} aoTeclado={a.teclar(id, pontos)} />
      </g>)}
    </>
  }
  return { ids, numero: n, cor, falta, pontosVoltar, tocar, painel, dock: dockCom(), dockCom, avancar, cena, guia: { ids: [...ids], corDe: () => cor } }
}
