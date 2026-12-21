import { useMemo, useState } from 'react'
import { baixarCsv } from '../../componentes/admin/formatos'
import { cobrancas as lerCobrancas, DIA, NOME_MES } from '../../componentes/admin/receita'
import { CINCO_MIN, usarRpc } from '../../componentes/admin/usarRpc'
import { chamarRpc } from '../../servicos/supabase'
import { coortesCompra, diaCurto, mediana, percentual, type PrimeirosEstudos } from '../dados/negocio'
import { usarPainel } from '../dados/painel'
import type { Coorte } from '../dados/consultas'
import type { DiaSerie } from '../../componentes/admin/estudoHoje'
import { inteiro } from '../ui/formato'
import { Estado } from '../ui/kit'
import { ConversaoEstudo } from './conversaoEstudo'
import { avisoRapido, confirmar } from '../ui/sobreposicoes'

export interface Jornada { serie: DiaSerie[]; coortes: Coorte[]; primeiros: PrimeirosEstudos[] }
export function usarJornada() {
  const p = usarPainel()
  const excluidos = useMemo(() => { const ids = new Set((p.usuariosReais ?? []).map(u => u.id_usuario)); return (p.usuarios ?? []).filter(u => !ids.has(u.id_usuario)).map(u => u.id_usuario).sort() }, [p.usuarios, p.usuariosReais])
  return usarRpc<Jornada>(p.conta, 'jornada_crescimento_admin', { p_excluir: excluidos, p_dias: 365 }, { ativo: !!p.usuariosReais, atualizarCada: CINCO_MIN, prazoMs: 25000 })
}

export function JornadaDeCompra({ estudos, carregando, erro }: { estudos: PrimeirosEstudos[] | null; carregando: boolean; erro: unknown }) {
  const p = usarPainel()
  const coortes = useMemo(() => p.usuariosReais && p.reais ? coortesCompra(p.usuariosReais, lerCobrancas(p.reais, p.cobrancas), estudos) : null, [p.usuariosReais, p.reais, p.cobrancas, estudos])
  if (!coortes) return null
  const total = coortes.reduce((n, c) => n + c.pessoas.length, 0), comecaram = coortes.reduce((n, c) => n + c.comecaram, 0), dez = coortes.reduce((n, c) => n + c.dez, 0), compraram = coortes.reduce((n, c) => n + c.compraram, 0)
  const tempoCompra = mediana(coortes.flatMap(c => c.tempos))
  const usuarios = new Map((p.usuariosReais ?? []).map(u => [u.id_usuario, new Date(u.criado_em).getTime()]))
  const tempoEstudo = mediana((estudos ?? []).filter(e => e.primeira && usuarios.has(e.id_usuario)).map(e => Math.max(0, (new Date(e.primeira!).getTime() - usuarios.get(e.id_usuario)!) / 3600000)))
  return <section id="cr-funil" className="ng-secao"><div className="ng-titulo"><div><span className="hb-kicker">Conversão</span><h2>Quem estuda, assina?</h2><p>De quem chegou a cada quantidade de questões, quantos já compraram; depois, o caminho do cadastro à compra e o destino de cada mês de cadastro.</p></div></div>
    <ConversaoEstudo />
    <div className="ng-painel"><div className="ng-jornada">{[['Cadastraram', total], ['Começaram a estudar', comecaram], ['Fizeram 10 questões', dez], ['Já compraram', compraram]].map(([n, v]) => <div key={String(n)} className="ng-etapa"><span>{n}</span><b>{inteiro(Number(v))}</b><div className="mt-barra"><i style={{ width: `${Number(v) / Math.max(1, total) * 100}%` }} /></div><small>{percentual(Number(v), total)} dos cadastros</small></div>)}</div>
      <dl className="ng-resumo"><div><dt>Até a primeira questão</dt><dd>{tempoEstudo === null ? '—' : tempoEstudo < 1 ? `${Math.round(tempoEstudo * 60)} min` : `${Math.round(tempoEstudo)} h`}</dd><small>Mediana do primeiro registro disponível</small></div><div><dt>Até a primeira compra</dt><dd>{tempoCompra === null ? '—' : tempoCompra < 1 ? 'menos de 1 dia' : `${Math.round(tempoCompra)} dias`}</dd><small>Mediana entre quem já comprou</small></div><div><dt>Já se tornaram clientes</dt><dd>{percentual(compraram, total)}</dd><small>Histórico completo; inclui cadastros recentes</small></div></dl>
      {carregando && <p className="ng-nota">Carregando os primeiros eventos de estudo…</p>}{!!erro && <p className="ng-nota">Datas de primeiro estudo indisponíveis. As contagens de questões continuam disponíveis; tente Atualizar.</p>}
      <p className="ng-nota">Datas de estudo vêm do primeiro registro disponível no progresso atual. Reiniciar o progresso pode alterar essa medida.</p>
      <h3>O destino de cada mês de cadastro</h3><p className="ng-nota">Conversão em 7, 14 ou 30 dias só considera pessoas que já tiveram todo esse tempo para comprar. Cadastros recentes aguardam completar a janela.</p>
      <div className="a3-tabela-caixa"><table className="a3-tabela"><thead><tr><th>Mês de cadastro</th><th className="num">Cadastros</th><th className="num">Começaram</th><th className="num">10 questões</th><th className="num">Já compraram</th>{[7, 14, 30].map(n => <th key={n} className="num">Em {n} dias</th>)}</tr></thead><tbody>{coortes.map(c => <tr key={c.mes}><th scope="row">{NOME_MES(c.mes)}</th><td className="num">{c.pessoas.length}</td><td className="num">{c.comecaram}</td><td className="num">{c.dez}</td><td className="num">{c.compraram}<small className="a3-sub">{percentual(c.compraram, c.pessoas.length)}</small></td>{c.janelas.map(j => <td key={j.dias} className="num">{percentual(j.pagaram, j.elegiveis)}<small className="a3-sub">{j.elegiveis ? `${j.pagaram} de ${j.elegiveis}` : 'aguardando'}</small></td>)}</tr>)}</tbody></table></div>
      <button type="button" className="a3-botao a3-botao--fantasma a3-botao--pequeno" onClick={() => baixarCsv('coortes-de-cadastro.csv', ['Mês', 'Cadastros', 'Começaram', '10 questões', 'Compraram', 'Compraram 7d', 'Elegíveis 7d', 'Compraram 14d', 'Elegíveis 14d', 'Compraram 30d', 'Elegíveis 30d'], coortes.map(c => [c.mes, c.pessoas.length, c.comecaram, c.dez, c.compraram, ...c.janelas.flatMap(j => [j.pagaram, j.elegiveis])]))}>Baixar coortes em CSV</button>
    </div>
  </section>
}

interface Anotacao { id: number; dia: string; texto: string }
export function Anotacoes() {
  const p = usarPainel()
  const q = usarRpc<Anotacao[]>(p.conta, 'listar_anotacoes_negocio_admin')
  const [dia, definirDia] = useState(DIA(new Date())), [texto, definirTexto] = useState(''), [ocupado, ocupar] = useState(false)
  async function salvar() { ocupar(true); try { await chamarRpc('salvar_anotacao_negocio_admin', { p_dia: dia, p_texto: texto.trim() }); definirTexto(''); await q.recarregar(); avisoRapido('Anotação salva.') } catch { avisoRapido('Não foi possível salvar a anotação.', 'erro') } finally { ocupar(false) } }
  async function remover(id: number) { if (!await confirmar({ titulo: 'Excluir esta anotação?', texto: 'Somente a anotação será excluída; os dados do negócio continuam iguais.', sim: 'Excluir' })) return; ocupar(true); try { await chamarRpc('remover_anotacao_negocio_admin', { p_id: id }); await q.recarregar() } catch { avisoRapido('Não foi possível excluir.', 'erro') } finally { ocupar(false) } }
  return <details className="ng-detalhes"><summary>O que aconteceu nesses dias? <small>Anote campanhas, posts e mudanças</small></summary><p className="ng-nota">Contexto para investigar os gráficos. Uma coincidência no calendário não prova que uma campanha causou o resultado.</p>
    {!!q.erro ? <Estado compacto tipo="erro" titulo="Anotações indisponíveis" texto="Tente atualizar os dados." /> : <><form className="ng-formulario" onSubmit={e => { e.preventDefault(); void salvar() }}><label>Data<input className="a3-entrada" type="date" required value={dia} onChange={e => definirDia(e.target.value)} /></label><label>O que aconteceu?<input className="a3-entrada" required minLength={3} maxLength={200} value={texto} onChange={e => definirTexto(e.target.value)} placeholder="Ex.: campanha de TEOT começou" /></label><button type="submit" className="a3-botao" disabled={ocupado || texto.trim().length < 3}>Salvar anotação</button></form><ul className="ng-anotacoes">{(q.dados ?? []).map(n => <li key={n.id}><time>{diaCurto(String(n.dia).slice(0, 10))}</time><span>{n.texto}</span><button type="button" className="a3-botao a3-botao--fantasma a3-botao--pequeno" disabled={ocupado} onClick={() => void remover(n.id)}>Excluir</button></li>)}</ul>{q.dados?.length === 0 && <p className="ng-nota">Nenhuma anotação ainda.</p>}</>}
  </details>
}
