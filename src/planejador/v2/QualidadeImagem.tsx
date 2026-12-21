import { useState } from 'react'
import { conferirImagem, type DadosImagem, type Revisao } from './catalogo/qualidade'
import { RADIOGRAFIA } from './catalogo/radiografia'

export function QualidadeImagem({ rota, dados, oculto }: { rota: string; dados: DadosImagem; oculto?: boolean }) {
  const [revisao, rever] = useState<Revisao>({})
  if (!RADIOGRAFIA[rota]) return null
  const { pedido, alertas, semEscala, dica, fonte, url } = conferirImagem(rota, dados, revisao)
  const opcao = (id: keyof Revisao, texto: string) =>
    <label className="v-campo" style={{ paddingBlock: 6 }}>
      <input type="checkbox" checked={!!revisao[id]} onChange={e => rever({ ...revisao, [id]: e.target.checked })} />{texto}
    </label>
  return <details hidden={oculto} className="v-mais">
    <summary><span>Conferir radiografia{alertas.length > 0 && <small style={{ display: 'block', marginTop: 4 }}>{alertas[0]}</small>}</span></summary>
    <div>
      <b>O que pedir ao técnico</b>
      <p className="v-nota">Procure primeiro a vista já feita no exame original.</p>
      <p className="v-nota">{pedido}</p>
      <p className="v-nota">{dica}</p>
      <small>{url ? <a href={url} target="_blank" rel="noreferrer">{fonte}</a> : fonte} · conferir</small>
      <fieldset style={{ border: 0, padding: 0, margin: '10px 0', minWidth: 0 }}>
        <legend>O que você observou?</legend>
        {opcao('rotacao', 'Rotação ou vista duvidosa')}
        {opcao('corte', 'Parte do osso fora da imagem')}
        {semEscala && opcao('semMarcador', 'Não vejo marcador de tamanho')}
      </fieldset>
      {alertas.length > 0 && <ul className="v-pormarco" aria-live="polite">{alertas.map(a => <li key={a}>{a}.</li>)}</ul>}
      <small>O app compara a vista informada, a escala e as posições marcadas. A conferência visual é sua. Alertas automáticos · regra do modelo, sem fonte · conferir.</small>
    </div>
  </details>
}
