import { useMemo, useState } from 'react'
import { cobrancas as lerCobrancas } from '../../componentes/admin/receita'
import { conversaoPorEstudo, type DegrauConversao } from '../dados/negocio'
import { usarPainel } from '../dados/painel'
import { usarNav } from '../nav'
import { inteiro } from '../ui/formato'
import { Carregando } from '../ui/kit'

/**
 * Quem estuda mais assina mais? (Tales, 09/12/2026: "quantas pessoas fizeram mais de 50 questões, quantas delas
 * assinaram, para saber a porcentagem de conversão"). Em destaque, 50 questões ou mais contra menos de 50; abaixo, a
 * escada de 1, 10, 50, 100 e 500 questões. Toque num degrau para ver quem chegou lá e ainda não assinou.
 */
const pct = (n: number, d: number) => d ? Math.round(n / d * 100) : null
const rotuloDegrau = (n: number) => n === 1 ? '1 questão ou mais' : `${inteiro(n)} questões ou mais`

export function ConversaoEstudo() {
  const p = usarPainel()
  const nav = usarNav()
  const [aberto, abrir] = useState<number | null>(50)
  const r = useMemo(() => p.usuariosReais && p.reais ? conversaoPorEstudo(p.usuariosReais, lerCobrancas(p.reais, p.cobrancas)) : null, [p.usuariosReais, p.reais, p.cobrancas])
  if (!r) return <div className="ng-painel"><Carregando linhas={4} texto="Cruzando questões e compras…" /></div>
  const d50 = r.degraus.find(d => d.minimo === 50)!
  const taxa50 = pct(d50.compraram, d50.pessoas), taxaAbaixo = pct(r.abaixo50.compraram, r.abaixo50.pessoas)
  const vezes = taxa50 !== null && taxaAbaixo ? (d50.compraram / d50.pessoas) / (r.abaixo50.compraram / r.abaixo50.pessoas) : null
  const porId = new Map((p.usuariosReais ?? []).map(u => [u.id_usuario, u]))
  const escolhido = r.degraus.find(d => d.minimo === aberto) ?? null
  const faltam = escolhido ? escolhido.ids.filter(id => !escolhido.idsCompraram.includes(id)).map(id => porId.get(id)!).filter(Boolean).sort((a, b) => b.respondidas - a.respondidas) : []
  return <div className="ng-painel ce">
    <div className="ce-destaque">
      <div className="ce-cartao ce-cartao--forte">
        <span>Fizeram 50 questões ou mais</span>
        <b>{taxa50 === null ? '—' : `${taxa50}%`}</b>
        <small>assinaram: <strong>{inteiro(d50.compraram)} de {inteiro(d50.pessoas)}</strong> pessoas</small>
      </div>
      <div className="ce-cartao">
        <span>Fizeram menos de 50</span>
        <b>{taxaAbaixo === null ? '—' : `${taxaAbaixo}%`}</b>
        <small>assinaram: <strong>{inteiro(r.abaixo50.compraram)} de {inteiro(r.abaixo50.pessoas)}</strong> pessoas</small>
      </div>
      <p className="ce-leitura">{vezes && vezes >= 1.1 ? <>Quem passa de 50 questões assina <b>{vezes.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} vezes mais</b> do que quem fica abaixo.</> : vezes ? <>Passar de 50 questões ainda não muda a chance de assinar.</> : <>Ainda não há compras suficientes para comparar.</>} Entre todas as contas, <b>{pct(r.todos.compraram, r.todos.pessoas) ?? 0}%</b> já assinaram.</p>
    </div>
    <h3 className="ce-h">A escada do estudo <small>de cada degrau, quantos já fizeram uma compra paga</small></h3>
    <ol className="ce-escada">{r.degraus.map((d: DegrauConversao) => {
      const t = pct(d.compraram, d.pessoas) ?? 0
      return <li key={d.minimo} className={d.minimo === 50 ? 'ce-50' : undefined}>
        <button type="button" aria-pressed={aberto === d.minimo} onClick={() => abrir(aberto === d.minimo ? null : d.minimo)}>
          <span className="ce-escada__nome">{rotuloDegrau(d.minimo)}<small>{inteiro(d.pessoas)} {d.pessoas === 1 ? 'pessoa' : 'pessoas'}</small></span>
          <span className="ce-escada__barra" aria-hidden="true"><i style={{ width: `${t}%` }} /></span>
          <span className="ce-escada__taxa"><b>{d.pessoas ? `${t}%` : '—'}</b><small>{inteiro(d.compraram)} assinaram</small></span>
        </button>
      </li>
    })}</ol>
    {escolhido && <div className="ce-faltam">
      <h4>{rotuloDegrau(escolhido.minimo)} e ainda sem assinar <small>{inteiro(faltam.length)} {faltam.length === 1 ? 'pessoa' : 'pessoas'}, de quem mais estudou para quem menos</small></h4>
      {faltam.length ? <ul>{faltam.slice(0, 40).map(u => <li key={u.id_usuario}><button type="button" onClick={() => nav.abrirPessoa(u.id_usuario)}><span>{u.nome || u.email || 'Pessoa sem nome'}</span><small>{inteiro(u.respondidas)} questões</small></button></li>)}</ul>
        : <p className="ng-nota">Todos deste degrau já assinaram.</p>}
      {faltam.length > 40 && <p className="ng-nota">Mostrando as 40 que mais estudaram.</p>}
    </div>}
    <p className="ng-nota">Compra paga em qualquer plano e momento; cortesia não conta. As questões são o total de hoje, inclusive as feitas depois de assinar. Contas de teste, administrador e fora do público ficam de fora.</p>
  </div>
}
