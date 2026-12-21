import { useEffect, useState } from 'react'
import { discutirCondutaRD, type DadosCondutaRD } from '../../nucleo/condutaRadioDistal'

interface MedidasRevisaveis { tiltDorsalGraus?: number; degrauArticularMm?: number; deslocamentoArticularMm?: number }
const numero = (s: string) => s.trim() && Number.isFinite(Number(s.replace(',', '.'))) ? Number(s.replace(',', '.')) : undefined
const opcional = (s: string) => s === 'sim' ? true : s === 'nao' ? false : undefined

/** Acrescenta contexto clínico às medidas, sem diagnosticar pela imagem ou prescrever tratamento. */
export function CondutaRadioDistal({ medidas, ap, perfil, calibrada, exemplo }: { medidas: MedidasRevisaveis; ap: boolean; perfil: boolean; calibrada: boolean; exemplo: boolean }) {
  const [idade, setIdade] = useState(''), [demanda, setDemanda] = useState('')
  const [aguda, setAguda] = useState(''), [reducao, setReducao] = useState(''), [complexa, setComplexa] = useState('')
  const [encurtamento, setEncurtamento] = useState(''), [referencia, setReferencia] = useState('')
  const [revisados, setRevisados] = useState(false)
  useEffect(() => { setRevisados(false) }, [medidas.tiltDorsalGraus, medidas.degrauArticularMm, medidas.deslocamentoArticularMm, ap, perfil, calibrada])
  const dados: DadosCondutaRD = { idade: numero(idade), demanda: demanda ? demanda as DadosCondutaRD['demanda'] : undefined,
    aguda: opcional(aguda), aposReducao: opcional(reducao), contextoComplexo: opcional(complexa), revisados,
    encurtamentoRadialMm: numero(encurtamento), referenciaEncurtamento: referencia ? referencia as DadosCondutaRD['referenciaEncurtamento'] : undefined,
    ...medidas, apDisponivel: ap, perfilDisponivel: perfil, calibracaoConfirmada: calibrada }
  const r = discutirCondutaRD(dados)
  const mudou = (f: () => void) => { setRevisados(false); f() }
  return <section className="v-conduta-rd" aria-label="Apoio à discussão do tratamento do rádio distal">
    <h3>Dentro dos critérios de aceitabilidade?</h3>
    <p className="v-nota">Compare as medidas conferidas com os critérios pós-redução. A escolha inclui estabilidade, lesões associadas, demanda e preferência.</p>
    {exemplo && <p className="v-aviso">Caso de demonstração: esta simulação não representa avaliação de uma pessoa.</p>}
    <div className="v-conduta-campos">
      <label>Idade (anos)<input type="number" min="0" max="120" value={idade} onChange={(e) => mudou(() => setIdade(e.target.value))} /></label>
      <label>Demanda funcional<select value={demanda} onChange={(e) => mudou(() => setDemanda(e.target.value))}><option value="">Informar</option><option value="baixa">Baixa</option><option value="moderada">Moderada</option><option value="alta">Alta</option></select></label>
      <label>Fratura aguda?<select value={aguda} onChange={(e) => mudou(() => setAguda(e.target.value))}><option value="">Conferir</option><option value="sim">Sim</option><option value="nao">Não</option></select></label>
      <label>RX após redução?<select value={reducao} onChange={(e) => mudou(() => setReducao(e.target.value))}><option value="">Conferir</option><option value="sim">Sim</option><option value="nao">Não</option></select></label>
      <label>Padrão complexo ou complicação?<select value={complexa} onChange={(e) => mudou(() => setComplexa(e.target.value))}><option value="">Conferir</option><option value="sim">Sim</option><option value="nao">Não identificado na avaliação</option></select></label>
      <p className="v-nota">Conferir ferida, estado neurovascular, fratura-luxação, cisalhamento e lesões associadas. Esses dados não são inferidos do RX pelo programa.</p>
      <label>Encurtamento relativo (mm)<input type="number" min="0" step="0.1" value={encurtamento} onChange={(e) => mudou(() => setEncurtamento(e.target.value))} /></label>
      <label>Referência do encurtamento<select value={referencia} onChange={(e) => mudou(() => setReferencia(e.target.value))}><option value="">Não disponível</option><option value="contralateral">Comparação contralateral</option><option value="documentada">Referência documentada na avaliação</option></select></label>
    </div>
    <p className="v-nota">O encurtamento é informado com referência própria; não é calculado subtraindo a altura radial de um valor “normal”. Tilt e degrau vêm dos pontos confirmados do planejamento.</p>
    <label className="v-conduta-conferir"><input type="checkbox" checked={revisados} onChange={(e) => setRevisados(e.target.checked)} />Conferi os dados clínicos, as incidências e as medidas utilizadas.</label>
    <div className="v-conduta-resultado" role="status"><h4>{r.titulo}</h4><p>{r.explicacao}</p></div>
    <ul className="v-conduta-criterios">{r.criterios.map((c) => <li key={c.id}><b>{c.rotulo}</b><span>{c.valor === undefined ? 'Não avaliado' : `${c.valor.toFixed(1).replace('.', ',')} ${c.unidade} · ${!revisados ? 'aguarda revisão' : c.excedido === undefined ? 'comparação não aplicável ou pendente' : `${c.excedido ? 'excede' : 'não excede'} > ${c.limite} ${c.unidade}`}`}</span></li>)}</ul>
    {!!r.pendencias.length && <details><summary>O que ainda falta conferir ({r.pendencias.length})</summary><ul>{r.pendencias.map((p) => <li key={p}>{p}</li>)}</ul></details>}
    <p className="v-nota">Fonte dos limites: <a href={r.fonte.url} target="_blank" rel="noreferrer">AAOS/ASSH 2020, p. 22–23</a>. Contexto: Green, 7ª ed., cap. 15, p. 527 e 530; Rockwood &amp; Green, 10ª ed., cap. 43, “Predicting Function”. Idade não substitui demanda. Apoio educacional, sem decisão autônoma.</p>
  </section>
}
