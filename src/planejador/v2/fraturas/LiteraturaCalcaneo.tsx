import { CRITERIOS_CALCANEO } from '../laudo/criteriosCalcaneo'

export function LiteraturaCalcaneo({ axial = false }: { axial?: boolean }) {
  return <div className="v-nota">
    {axial
      ? <p><b>Axial de Harris.</b> Inclua a tuberosidade inteira e as duas paredes. Confira a rotação e calibre antes de comparar a largura.</p>
      : <p><b>Perfil verdadeiro do retropé.</b> Inclua o processo anterior, a tuberosidade e a cortical plantar. A altura em milímetros exige calibração.</p>}
    <details className="v-mais"><summary>Como conferir o traçado</summary><div>
      <p><b>Böhler.</b> Se houver dois contornos da faceta posterior, confira qual foi usado. A posição do ponto plantar define o sinal. <b>Gissane.</b> Siga o osso subcondral da faceta até o sulco. O ângulo pode abrir ou fechar na fratura. <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8564939/" target="_blank" rel="noreferrer">Allegra et al., figura 2</a>.</p>
      <p>Mesmo aceitando diferenças de 20°, os leitores discordaram em 37,5% das medidas de Böhler e 59% das de Gissane em fraturas articulares desviadas. <a href="https://pubmed.ncbi.nlm.nih.gov/26564731/" target="_blank" rel="noreferrer">Otero et al., 2015</a>.</p>
      <p>Classifique Sanders somente na TC coronal da parte mais larga da faceta posterior. No perfil, acompanhe o traço secundário de Essex-Lopresti. Na fratura em língua, a pele posterior ameaçada exige avaliação urgente. Rockwood e Green, cap. 67, arquivo p. 3425.</p>
    </div></details>
    <details className="v-mais"><summary>Critérios por tipo de fratura <span className="v-selo-conferir">conferir</span></summary><div>
      <p>{CRITERIOS_CALCANEO.aplicacao}</p>
      {CRITERIOS_CALCANEO.criterios.map(c => <p key={c.id}><b>{c.rotulo}</b> {c.limiteTexto} ({CRITERIOS_CALCANEO.nome}, cap. 67, arquivo p. {c.fonte.pagina}).</p>)}
    </div></details>
  </div>
}
