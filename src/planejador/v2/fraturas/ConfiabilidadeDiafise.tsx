import { ISTMO_FEMORAL_TC } from '../laudo/criteriosDiafise'

const decimal = (n: number) => n.toFixed(1).replace('.', ',')

export function ConfiabilidadeDiafise({ tibia }: { tibia: boolean }) {
  const { fonte, asiaticos, caucasianos } = ISTMO_FEMORAL_TC
  return <div className="v-nota">
    <strong>{tibia ? 'Platô e tornozelo' : 'Quadril e joelho'} na mesma AP · conferir</strong>
    <p>Inclua todo o osso e o marcador de escala. Use também o perfil para conferir o alinhamento. A AP isolada não mede a rotação.</p>
    {tibia
      ? <p>A entrada varia com a anatomia. Os 9,1 ± 5 mm laterais ao centro do platô são dados de um estudo anatômico, sem alvo individual (<a href="https://pubmed.ncbi.nlm.nih.gov/10342349/" target="_blank" rel="noreferrer">Tornetta, p. 247</a>).</p>
      : <p>O diâmetro do canal na AP superestimou a medida da TC em 2,4 ± 1,26 mm no estudo de Walsh. Confira o istmo sem descontar um valor fixo.</p>}
    <details>
      <summary>Como interpretar a variação</summary>
      {tibia
        ? <p>Na classificação AO/OTA de quatro caracteres, a concordância entre observadores no RX variou de κ 0,40 a 0,60 na primeira leitura. Confira o traço no perfil (<a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC11616516/" target="_blank" rel="noreferrer">Stokholm, tabela 3</a>).</p>
        : <>
          <p>A localização do istmo no perfil teve baixa concordância entre observadores (ICC 0,138). Na AP do fêmur fraturado, o diâmetro teve ICC 0,887 entre leitores e 0,900 na releitura pelo mesmo observador (<a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC3757481/" target="_blank" rel="noreferrer">Walsh, fig. 3 e tabelas 1 e 4</a>).</p>
          <p>Na TC, o diâmetro médio do istmo foi de {decimal(asiaticos.media)} ± {decimal(asiaticos.desvioPadrao)} mm na amostra asiática e de {decimal(caucasianos.media)} ± {decimal(caucasianos.desvioPadrao)} mm na caucasiana. São médias e desvios padrão, sem indicação de tamanho de haste (<a href={fonte.url} target="_blank" rel="noreferrer">{fonte.titulo}, {fonte.pagina}</a>).</p>
        </>}
      <p>A distância reta entre entrada e alvo é uma estimativa na AP. Compare os dois lados com marcos equivalentes, escalas próprias e a mesma posição. A diferença entre os trajetos não confirma encurtamento ósseo.</p>
    </details>
  </div>
}
