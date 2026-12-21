import './referenciasTratamento.css'
import { useState } from 'react'
import type { ResultadoLaudo } from './avaliar'
import { criteriosTratamento } from './avaliarCriterios'
import type { Fonte } from './tipos'

function origem(f: Fonte) {
  const livro = f.livro.replace(/ and Green['’]s.*/, ' e Green').replace(/ and Wilkins['’]s.*/, ' e Wilkins').replace(/['’]s.*/, '')
  return livro + ' ' + f.edicao + ', cap. ' + f.capitulo.split(' ')[0] + (f.pagLivro ? ', p. ' + f.pagLivro : ', p. ' + f.pagPdf + ' do PDF')
}
const numero = (s: string) => s.trim() ? Number(s.replace(',', '.')) : undefined

/** As medidas de rotação e perfil são informadas à parte. A imagem AP nunca as fornece. */
export function ReferenciasTratamento({ resultado, contexto }: { resultado: ResultadoLaudo; contexto: Record<string, string> }) {
  const [rotacao, setRotacao] = useState(''), [sagital, setSagital] = useState('')
  const [encurtamento, setEncurtamento] = useState('')
  const itens = criteriosTratamento(resultado, contexto, { rotacao: numero(rotacao), sagital: numero(sagital), encurtamento: numero(encurtamento) })
  if (!itens.length) return null
  const diafise = resultado.dados.ferramenta === 'diafises-haste'
  return <section className="l-referencias-tratamento" aria-label="Critérios de tratamento">
    <h3>Critérios de tratamento · conferir</h3>
    <p>A comparação usa o valor exibido. Perto do limite, confira o arredondamento, os pontos e a escala. Um resultado dentro da faixa não garante estabilidade nem indica tratamento conservador. A comparação fica na tela para conferência.</p>
    {diafise && <fieldset>
      <legend>Medidas adicionais · {contexto.osso}</legend>
      <p>Informe valores absolutos medidos à parte. A AP isolada não fornece a rotação nem o ângulo do perfil.</p>
      {contexto.osso === 'tíbia' && <label>Encurtamento anatômico (mm)<input type="number" step="any" min="0" value={encurtamento} onChange={e => setEncurtamento(e.target.value)} /></label>}
      <label>Angulação no perfil (°)<input type="number" step="any" min="0" value={sagital} onChange={e => setSagital(e.target.value)} /></label>
      <label>Diferença de rotação (°)<input type="number" step="any" min="0" value={rotacao} onChange={e => setRotacao(e.target.value)} /></label>
    </fieldset>}
    {itens.map(c => <article key={c.titulo}>
      <b>{c.titulo}</b>
      <div><strong>{c.valor}</strong> <span className={'l-estado-tratamento ' + c.estado}>{c.estado}</span></div>
      <p>{c.referencia}</p>
      {c.fontes.map(f => <small key={origem(f)}>{origem(f)} · conferir</small>)}
    </article>)}
  </section>
}
