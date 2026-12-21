import { REFERENCIAS_MEDIDAS_RD } from '../laudo/criterios'

const decimal = (n: number) => n.toFixed(2).replace('.', ',')

export function ConfiabilidadeRD() {
  const { fonte, medidas } = REFERENCIAS_MEDIDAS_RD
  return <div className="v-nota">
    <strong>Baixa concordância no RX · conferir</strong>
    <p>Na leitura por observadores diferentes, a margem de erro foi de ±{decimal(medidas.degrau.margem)} mm no degrau e ±{decimal(medidas.afastamento.margem)} mm no afastamento (Watson, 95%). Confira as bordas se o valor estiver perto do limite.</p>
    <details>
      <summary>Faixas de referência e variação das medidas</summary>
      <p>Use PA e perfil verdadeiro do punho. A pronação pode aumentar a inclinação dorsal aparente e a supinação pode diminuí-la (<a href="https://doi.org/10.1016/j.jhsg.2021.05.006" target="_blank" rel="noreferrer">Jensen, 2021</a>).</p>
      <ul>{Object.values(medidas).map(({ rotulo, unidade, referencia, margem, intra, inter }) =>
        <li key={rotulo}>
          <strong>{rotulo}</strong>
          {referencia?.faixa && <> · {referencia.faixa.join(' a ')}{unidade === 'mm' ? ' mm' : '°'} (Rockwood, fig. 43-2)</>}
          <br />Margem ±{decimal(margem)}{unidade === 'mm' ? ' mm' : '°'} · ICC intra {decimal(intra)} e inter {decimal(inter)}
        </li>)}</ul>
      <p>O ICC mede a concordância de um observador consigo mesmo (intra) ou com outros (inter). As margens de 95% descrevem o estudo. Não as some nem subtraia do resultado.</p>
      <a href={fonte.url} target="_blank" rel="noreferrer">{fonte.titulo}, {fonte.pagina}</a>
    </details>
  </div>
}
