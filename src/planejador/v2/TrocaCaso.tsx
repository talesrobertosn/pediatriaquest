import { useEffect, useRef, useState } from 'react'
import { CASOS, REGIOES, sequencia, vizinho, type Caso } from './catalogo/casos'
import { Icone } from './icones'

/** Miniatura de um caso: a radiografia real; sem ela ("sua radiografia"), o ícone de envio, nunca um quadrado preto. */
export function MiniCaso({ c, on, aoEscolher }: { c: Caso; on?: boolean; aoEscolher: (c: Caso) => void }) {
  return (
    <button type="button" className={`v-mini${on ? ' on' : ''}${c.miniatura ? '' : ' sua'}`} aria-current={on ? 'true' : undefined} onClick={() => aoEscolher(c)} title={`${c.titulo} · ${c.chamada}`}>
      <span className="v-mini-rx" aria-hidden="true">{c.miniatura ? <img src={c.miniatura} alt="" loading="lazy" /> : <Icone nome="subir" tam={26} />}
        {c.tipo === 'pos-operatorio' && <i className="v-selo-tipo pos">Pós-op</i>}</span>
      <span className="v-mini-rot">{c.titulo}</span>
    </button>
  )
}

/**
 * Centro do cabeçalho: ‹ caso atual n/N › (as setas percorrem os casos da região, os da mesma ferramenta juntos).
 * Tocar no nome abre a tira de miniaturas logo abaixo do cabeçalho.
 */
export function SetasCaso({ atual, proprio, aberta, alternar, ir }: { atual?: Caso; proprio?: string; aberta: boolean; alternar: () => void; ir: (c: Caso) => void }) {
  if (!atual) return null
  const seq = sequencia(atual), i = seq.findIndex((c) => c.id === atual.id)
  const ant = vizinho(atual, -1), prox = vizinho(atual, 1)
  return (
    <div className="v-setas" role="group" aria-label="Trocar de caso">
      <button type="button" className="v-seta" onClick={() => ant && ir(ant)} disabled={!ant || seq.length < 2 && i >= 0} aria-label={ant ? `Caso anterior: ${ant.titulo}` : 'Caso anterior'} title="Caso anterior ( [ )"><Icone nome="esq" tam={20} larg={2.2} /></button>
      <button type="button" className={`v-setas-nome${aberta ? ' on' : ''}`} onClick={alternar} aria-expanded={aberta} aria-controls="v-tira" title="Outros casos (C)">
        <span className="v-setas-mini" aria-hidden="true">{proprio || !atual.miniatura ? <Icone nome="subir" tam={18} /> : <img src={atual.miniatura} alt="" />}</span>
        <span className="v-setas-txt"><b>{proprio ?? atual.titulo}</b>{!proprio && i >= 0 && seq.length > 1 && <small>{i + 1}/{seq.length}</small>}</span>
        <Icone nome="abaixo" tam={16} larg={2.2} />
      </button>
      <button type="button" className="v-seta" onClick={() => prox && ir(prox)} disabled={!prox || seq.length < 2 && i >= 0} aria-label={prox ? `Próximo caso: ${prox.titulo}` : 'Próximo caso'} title="Próximo caso ( ] )"><Icone nome="dir" tam={20} larg={2.2} /></button>
    </div>
  )
}

type Aba = 'ferramenta' | 'regiao' | 'todos'
/**
 * Tira de miniaturas ("filme"): abre abaixo do cabeçalho, empurrando a tela (nunca cobre a radiografia).
 * Abas: desta ferramenta, desta região, todos; e "Sua radiografia", que abre o arquivo.
 */
export function TiraCasos({ atual, ir, abrirArquivo, fechar }: { atual?: Caso; ir: (c: Caso) => void; abrirArquivo?: () => void; fechar: () => void }) {
  const daFerr = atual ? CASOS.filter((c) => c.rota === atual.rota) : []
  const [aba, setAba] = useState<Aba>(daFerr.length > 1 ? 'ferramenta' : 'regiao')
  const lista = useRef<HTMLDivElement>(null)
  const itens: Caso[] = !atual || aba === 'todos' ? CASOS : aba === 'ferramenta' ? daFerr : CASOS.filter((c) => c.regiao === atual.regiao)
  useEffect(() => { lista.current?.querySelector<HTMLElement>('.v-mini.on')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [aba])
  const abas: [Aba, string, number][] = [['ferramenta', 'Desta medida', daFerr.length], ['regiao', atual ? REGIOES.find((r) => r.id === atual.regiao)!.nome : 'Desta região', atual ? CASOS.filter((c) => c.regiao === atual.regiao).length : 0], ['todos', 'Todos', CASOS.length]]
  return (
    <div id="v-tira" className="v-tira" role="region" aria-label="Outros casos">
      <div className="v-tira-abas">
        {abas.filter(([, , n], i) => i > 0 || n > 1).map(([id, rot, n]) => <button key={id} type="button" className={aba === id ? 'on' : ''} aria-pressed={aba === id} onClick={() => setAba(id)}>{rot}<small>{n}</small></button>)}
        {abrirArquivo && <button type="button" className="v-tira-sua" onClick={abrirArquivo}><Icone nome="subir" tam={17} />Sua radiografia</button>}
        <button type="button" className="v-tira-fechar" onClick={fechar} aria-label="Fechar a tira de casos"><Icone nome="fechar" tam={16} /></button>
      </div>
      <div ref={lista} className="v-tira-lista">
        {itens.map((c, i) => <span key={c.id} style={{ display: 'contents' }}>
          {aba === 'todos' && (i === 0 || itens[i - 1].regiao !== c.regiao) && <span className="v-tira-sep">{REGIOES.find((r) => r.id === c.regiao)!.curto}</span>}
          <MiniCaso c={c} on={c.id === atual?.id} aoEscolher={ir} />
        </span>)}
      </div>
    </div>
  )
}
