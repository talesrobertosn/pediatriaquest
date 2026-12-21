/**
 * Outro lado para placas (úmero proximal, olécrano/ulna e antebraço): o botão abre a segunda imagem, e a largura do
 * osso são em cada furo volta ao plano como `larguraSao1..n` (mm) nas opções; o cartão mostra o parafuso de cada furo.
 */
import { useState } from 'react'
import type { Medida } from '../Tela'
import { parafusoBicortical } from '../../nucleo/autoFraturas'
import { OutroLado } from './OutroLado'

type Op = Record<string, number>
const chaves = (n: number) => Array.from({ length: n }, (_, i) => `larguraSao${i + 1}`)

export function BotaoOutroLadoLarguras({ o, set, osso, niveis }: { o: Op; set: (o: Op) => void; osso: string; niveis: number }) {
  const [aberto, setAberto] = useState(false)
  const tem = chaves(niveis).some((k) => o[k] > 0)
  return <>
    {!tem && <p className="v-nota">Para planejar, suba a radiografia do outro lado ({osso} inteiro, mesma incidência e mesma ampliação): os parafusos vêm do lado são.</p>}
    <button type="button" className="v-painel-acao" onClick={() => setAberto(true)}>{tem ? 'Trocar a radiografia do outro lado' : 'Subir o outro lado'}</button>
    {aberto && <OutroLado nomeOsso={osso} niveis={niveis} aoUsar={() => undefined} aoFechar={() => setAberto(false)}
      aoUsarLarguras={(m) => set({ ...o, ...Object.fromEntries(chaves(niveis).map((k, i) => [k, m.largurasMm[i] ?? 0])) })} />}
  </>
}

/** Cartão "Parafusos pelo lado são" (sem cartão se nenhuma largura veio da segunda imagem). */
export function cartaoLarguras(o: Op, niveis: number): Medida[] {
  const ws = chaves(niveis).map((k) => o[k])
  if (!ws.length || ws.some(w => !Number.isFinite(w) || w <= 0)) return []
  return [{ rot: 'Parafusos pelo lado são', tamanho: 'larguras-sao', val: ws.map((w) => String(parafusoBicortical(w))).join(' · '), un: 'mm', destaque: true, prioridade: 1,
    faixa: 'parafusos-segunda-imagem',
    nota: `largura ${ws.map((w) => w.toFixed(1).replace('.', ',')).join(' · ')} mm + 2 mm · do outro lado, segunda imagem · conferir`,
    mais: 'Larguras medidas na segunda radiografia com calibração própria. A tabela genérica não confirma compatibilidade com a placa selecionada.' }]
}
