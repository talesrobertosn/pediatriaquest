import { CRITERIOS_UMERO_PROXIMAL as fonte } from '../laudo/criteriosUmero'

export function LiteraturaUmero({ pos = false }: { pos?: boolean }) {
  if (pos) return <details className="v-mais">
    <summary>O que conferir na incidência oblíqua</summary>
    <div className="v-bloco">
      <p className="v-nota">Este pós é de outro caso. A distância da ponta ao círculo é radial e projetada. Uma incidência isolada não exclui perfuração. Confira também em outras projeções.</p>
      <p className="v-nota">O apoio medial depende da redução e da cortical, além da posição do parafuso. Rockwood, 10ª ed., cap. 36, seção sobre complicações da placa. <a href="https://pubmed.ncbi.nlm.nih.gov/17473755/" target="_blank" rel="noreferrer">Gardner, p. 185–191 ↗</a> <span className="v-conferir">conferir</span></p>
    </div>
  </details>
  return <>
    <p className="v-nota"><b>Confira a rotação do braço.</b> O ângulo pode variar com a projeção. A altura entre os topos não mede o deslocamento do fragmento.</p>
    <details className="v-mais">
      <summary>Como conferir as medidas e os critérios</summary>
      <div className="v-bloco">
        <p className="v-nota"><b>AP verdadeira do ombro (Grashey).</b> Inclua a cabeça, o tubérculo maior e a diáfise abaixo da fratura. Confira a congruência no perfil em Y e o deslocamento posterior na axilar ou em Velpeau.</p>
        <p className="v-nota"><b>Ângulo cabeça-diáfise.</b> Compare a perpendicular ao colo anatômico com o eixo da diáfise. No pós com placa em rotação neutra, o coeficiente de correlação intraclasse foi 0,85 entre avaliadores e 0,96 para o mesmo avaliador. Entre rotações externa e interna a média mudou 26,4°. Esse valor mede efeito da posição.</p>
        <small><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6584099/" target="_blank" rel="noreferrer">Jia, fig. 1A ↗</a> · <a href="https://pubmed.ncbi.nlm.nih.gov/37393111/" target="_blank" rel="noreferrer">Sepehri, p. 1078–1084 ↗</a></small>
        <p className="v-nota"><b>Neer.</b> A concordância entre observadores é limitada (κ médio de 0,48 e 0,52 em duas leituras). A diferença para a referência de 131° é uma estimativa. Confira cada segmento em mais de uma incidência antes de contar as partes.</p>
        <small><a href="https://pubmed.ncbi.nlm.nih.gov/8258543/" target="_blank" rel="noreferrer">Sidor, p. 1745–1750 ↗</a> · Rockwood, 10ª ed., cap. 36, fig. 36-12 e seção de anatomia.</small>
        <p className="v-nota"><b>Critérios de tratamento.</b> {fonte.aplicacao}</p>
        <ul className="v-nota">{fonte.criterios.map(c => <li key={c.id}><b>{c.rotulo}</b> · {c.limiteTexto}.</li>)}</ul>
        <p className="v-nota">Os pontos desta AP não avaliam esses dois deslocamentos. A classificação de Neer, sozinha, não define tratamento.</p>
        <small><a href={fonte.fonte.url} target="_blank" rel="noreferrer">{fonte.nome}, {fonte.fonte.pagina} ↗</a> <span className="v-conferir">conferir</span></small>
      </div>
    </details>
  </>
}
