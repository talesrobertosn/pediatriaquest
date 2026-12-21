import { useEffect, useState } from 'react'
import { carregarIndice, type ItemIndice } from '../../classificacoes/dados'
import { erroDoPainel } from '../../componentes/admin/formatos'
import { classificacoesEmDestaque } from '../../componentes/admin/sinais'
import { CINCO_MIN, usarRpc } from '../../componentes/admin/usarRpc'
import { href } from '../../util/rotas'
import { usarPainel } from '../dados/painel'
import { defParte } from '../rotas'
import { haQuanto, inteiro } from '../ui/formato'
import { Ranking } from '../ui/graficos'
import { Cabeca, Carregando, Estado, Metrica, Painel, Selo } from '../ui/kit'

interface Vista { id_usuario: string; usuario: string | null; classificacao: string; primeira_em: string; vista_em: string; vezes: number; assinante: boolean }
const MIGRACAO = '20261208120000_classificacoes_vistas.sql'
const DIA = 86_400_000

/**
 * Conteúdo › Classificações (Tales, 08/12/2026: "colocar no painel do admin quem viu as classificações"): quem abriu
 * cada classificação, quantas vezes e quando. Só aparece quem estava com conta; sem conta, a página não registra nada.
 */
export default function ClassificacoesAdmin() {
  const p = usarPainel()
  const q = usarRpc<Vista[]>(p.conta, 'classificacoes_vistas_admin', {}, { atualizarCada: CINCO_MIN })
  const parte = defParte('classificacoes')
  const [indice, definirIndice] = useState<Map<string, ItemIndice>>(new Map())
  const [filtro, definirFiltro] = useState<string | null>(null)
  useEffect(() => { carregarIndice().then((i) => definirIndice(new Map(i.classificacoes.map((c) => [c.id, c])))).catch(() => undefined) }, [])
  if (q.erro) return <Estado tipo="erro" titulo="As vistas das classificações não carregaram" texto={erroDoPainel(q.erro, MIGRACAO)} />
  if (!q.dados) return <Carregando linhas={5} texto="Carregando as classificações…" />
  const dados = q.dados
  const agora = Date.now()
  const nome = (id: string) => indice.get(id)?.nome ?? id
  const pessoas = new Set(dados.map((x) => x.id_usuario))
  const assinantes = new Set(dados.filter((x) => x.assinante).map((x) => x.id_usuario))
  const recentes = new Set(dados.filter((x) => classificacoesEmDestaque(x.vista_em, agora)).map((x) => x.id_usuario))
  const semana = new Set(dados.filter((x) => agora - Date.parse(x.vista_em) < 7 * DIA).map((x) => x.id_usuario))
  const aberturas = dados.reduce((s, x) => s + x.vezes, 0)
  const porClassificacao = [...dados.reduce((m, x) => {
    const a = m.get(x.classificacao) ?? { pessoas: 0, vezes: 0 }
    m.set(x.classificacao, { pessoas: a.pessoas + 1, vezes: a.vezes + x.vezes })
    return m
  }, new Map<string, { pessoas: number; vezes: number }>())].sort((a, b) => b[1].pessoas - a[1].pessoas)
  const nuncaVistas = [...indice.values()].filter((c) => !porClassificacao.some(([id]) => id === c.id))
  const linhas = filtro ? dados.filter((x) => x.classificacao === filtro) : dados

  return <div className="a3-pilha a3-pilha--larga">
    <Cabeca area="Conteúdo" titulo={parte.rotulo} pergunta={parte.pergunta} />
    <section className="a3-painel"><div className="a3-faixa-metricas" style={{ '--colunas': 4 } as React.CSSProperties}>
      <Metrica rotulo="Pessoas que abriram" valor={inteiro(pessoas.size)} qualidade="confirmado" nota={`${inteiro(assinantes.size)} assinantes`} />
      <Metrica rotulo="Nas últimas 12 h" valor={inteiro(recentes.size)} qualidade="confirmado" nota={`${inteiro(semana.size)} nos últimos 7 dias`} />
      <Metrica rotulo="Aberturas" valor={inteiro(aberturas)} qualidade="confirmado" nota="cada vez que alguém abre uma página" />
      <Metrica rotulo="Classificações vistas" valor={inteiro(porClassificacao.length)} qualidade="confirmado" nota={indice.size ? `de ${indice.size} no site` : 'carregando o total'} />
    </div></section>
    <Painel titulo="Mais vistas" descricao="Pessoas diferentes por classificação (toque para filtrar a lista de baixo)">
      {porClassificacao.length
        ? <div className="a3-grade a3-grade--12" style={{ alignItems: 'start' }}>
          <div style={{ gridColumn: 'span 7' }}><Ranking itens={porClassificacao.slice(0, 20).map(([id, v]) => ({ nome: nome(id), valor: v.pessoas, detalhe: `${inteiro(v.vezes)} aberturas${indice.get(id)?.gratis ? ' · grátis' : ''}` }))} /></div>
          <div style={{ gridColumn: 'span 5', display: 'flex', flexWrap: 'wrap', gap: 6, alignContent: 'start' }}>
            <button type="button" className={`a3-botao${filtro ? ' a3-botao--contorno' : ''}`} aria-pressed={!filtro} onClick={() => definirFiltro(null)}>Todas</button>
            {porClassificacao.map(([id]) => <button key={id} type="button" className={`a3-botao${filtro === id ? '' : ' a3-botao--contorno'}`} aria-pressed={filtro === id} onClick={() => definirFiltro(id)}>{nome(id)}</button>)}
            {nuncaVistas.length > 0 && <p className="a3-mudo" style={{ width: '100%' }}>Ninguém abriu ainda: {nuncaVistas.map((c) => c.nome).join(', ')}.</p>}
          </div>
        </div>
        : <Estado titulo="Ninguém abriu uma classificação ainda" texto="Aparece aqui quem abre uma classificação estando com conta." />}
    </Painel>
    <Painel titulo={filtro ? `Quem viu ${nome(filtro)}` : 'Quem viu'} descricao="Da abertura mais recente à mais antiga. Em azul, as visitas das últimas 12 h.">
      {linhas.length > 0 && <table className="a3-tabela"><thead><tr><th>Pessoa</th><th>Classificação</th><th>Última vez</th><th>Vezes</th><th>Primeira vez</th></tr></thead>
        <tbody>{linhas.slice(0, 500).map((x) => <tr key={`${x.id_usuario}-${x.classificacao}`} className={classificacoesEmDestaque(x.vista_em, agora) ? 'a3-classificacoes' : undefined}>
          <td>{x.usuario ?? 'sem e-mail'} {x.assinante && <Selo tom="ok">Assinante</Selo>}</td>
          <td><a href={href(`/classificacoes/${x.classificacao}`)} target="_blank" rel="noreferrer">{nome(x.classificacao)}</a></td>
          <td>{classificacoesEmDestaque(x.vista_em, agora) ? <span className="a3-tag a3-tag--classificacoes">{haQuanto(x.vista_em)}</span> : <span className="a3-mudo">{haQuanto(x.vista_em)}</span>}</td>
          <td className="num">{inteiro(x.vezes)}</td>
          <td className="a3-mudo">{haQuanto(x.primeira_em)}</td>
        </tr>)}</tbody></table>}
    </Painel>
  </div>
}
