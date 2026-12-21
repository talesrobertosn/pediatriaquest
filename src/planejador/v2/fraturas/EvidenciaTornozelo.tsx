import { REFERENCIAS_TORNOZELO as R } from '../../nucleo/tornozelo'

export function EvidenciaTornozelo({ marcar = false }: { marcar?: boolean }) {
  return <details className="v-mais">
    <summary>{marcar ? 'AP ou mortise? Como marcar' : 'Conferir a incidência e a estabilidade'}</summary>
    <div style={{ fontSize: 13, lineHeight: 1.45 }}>
      <p>Confira se o tornozelo está em posição neutra e registre se há carga. Na mortise (mortalha), a articulação deve aparecer aberta ao redor do tálus. Compare lados na mesma incidência.</p>
      <p><b>Espaço medial.</b> Na mortise, localize o ponto médio entre o topo medial da cúpula e a ponta do maléolo medial. Nesse nível, meça do tálus ao maléolo, paralelo ao plafond. O ICC entre observadores foi 0,871 sem carga e 0,766 com carga, em adultos sem lesão. <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12647539/" target="_blank" rel="noreferrer">Guild, método 2 e tabelas suplementares 2 e 3</a>.</p>
      <p><b>Sindesmose.</b> A {R.alturaTibiofibularMm.valor} mm acima do plafond, marque a borda medial da fíbula. Use o tubérculo posterior da tíbia para o espaço claro e o anterior para a sobreposição. A rotação altera sobretudo a sobreposição.</p>
      <p>Em 12 peças anatômicas intactas, a referência aproximada do espaço foi abaixo de {R.espacoClaroTibiofibularMm.valor} mm. Na AP, sobreposição acima de {R.sobreposicaoApMm.valor} mm ou {R.sobreposicaoApPctFibula.valor}% da largura da fíbula. Na mortise, acima de {R.sobreposicaoMortiseMm.valor} mm. <a href="https://pubmed.ncbi.nlm.nih.gov/2613128/" target="_blank" rel="noreferrer">Harper e Keller, p. 156</a>.</p>
      {!marcar && <>
        <p><b>Estabilidade.</b> Na fratura isolada Weber B, confira o alinhamento do tálus com e sem carga, quando houver essas imagens. A classificação sozinha não determina tratamento. O modelo de Surrey distingue estabilidade nas duas vistas, abertura só sem carga e abertura persistente com carga. <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5994620/" target="_blank" rel="noreferrer">Lampridis, tabela 2</a>.</p>
        <p>Uma radiografia sem alargamento não exclui lesão da sindesmose. Sensibilidade agrupada de 52,8% na <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6678834/" target="_blank" rel="noreferrer">revisão de Chun, tabela 4</a>.</p>
      </>}
      <span className="v-conferir">conferir</span>
    </div>
  </details>
}
