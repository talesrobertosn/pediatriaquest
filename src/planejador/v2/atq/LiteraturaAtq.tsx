import type { Avaliacao } from '../../nucleo/plano'

type Tema = [titulo: string, texto: string, referencias: [autor: string, pmid: number][]]
const temas: Tema[][] = [
  [
    ['Calibre no plano do quadril', 'Use a AP da bacia com os dois quadris e os fêmures proximais. Confira o diâmetro real do marcador e se estava à altura da cabeça femoral. Só informe 25 mm se a esfera tiver esse diâmetro.',
      [['Holliday, fig. 3', 33590673], ['Sershon', 27776900]]],
    ['Ampliação', 'A distância fonte–detector e a altura do objeto alteram a escala. Em uma série, a média foi 115% pelo marcador e 121% pela cabeça protética. Não reaplique um percentual à imagem calibrada.',
      [['Archibeck, tab. 1', 26797909]]],
  ],
  [
    ['Confira a rotação', 'Compare o perfil dos trocânteres menores. A rotação externa pode encurtar o colo projetado e subestimar o offset femoral, a perpendicular do centro ao eixo da diáfise. Na AP de pelve, Liechti encontrou coeficiente de correlação intraclasse de 0,954 entre avaliadores. A rotação ainda pode introduzir viés.',
      [['Liechti, fig. 6 e tab. I', 36222112]]],
    ['Centro de rotação', 'Una as bases das lágrimas. Compare a altura do centro e a distância lateral à lágrima. Se a cabeça estiver deformada, confira o lado oposto antes de espelhar. A linha de Köhler é um reparo medial. O triângulo de Ranawat é uma estimativa sujeita a erro lateral.',
      [['Pierchon', 8159842], ['Clohisy, figs. 9–10', 18984718], ['Dünki, fig. 1', 42961222]]],
    ['Comprimento', 'Compare as perpendiculares da linha das lágrimas ao mesmo ponto dos trocânteres menores. Sem ambos, o app usa os centros das cabeças quando disponíveis. A linha entre as tuberosidades isquiáticas é menos confiável. A AP não mede todo o membro. Com a linha das lágrimas, a concordância entre avaliadores foi de 0,66 pelo trocânter e 0,87 pelo centro.',
      [['Meermans, fig. 1 e tab. 2', 20878559]]],
    ['Offset global', 'Some o femoral e o acetabular. Para este último, meça do centro até a perpendicular pela borda medial da lágrima. O ponto inferior é uma aproximação.',
      [['Mahmood, fig. 1', 26471772]]],
  ],
  [
    ['Centro e corte do colo', 'Confira a posição da cúpula pela lágrima e pelo forame obturado. Compare o centro e o offset com o lado de referência. O nível do corte depende da haste e da posição planejada. Confira no molde oficial.',
      [['González Della Valle', 15660060], ['Schneider, p. 636–641', 29716401]]],
    ['Orientação da cúpula', 'Lewinnek descreveu inclinação de 40 ± 10° e anteversão de 15 ± 10°. Em outra série, 120 das 206 próteses que luxaram estavam nessa faixa. A faixa não garante estabilidade.',
      [['Lewinnek', 641088], ['Abdel, fig. 3', 26150264]]],
    ['Pelve funcional', 'Dorr estudou a soma das versões da cúpula e da haste entre 25° e 50°. A AP isolada não fornece essa soma nem o sentido da versão. A mobilidade espinopélvica requer avaliação em perfil em pé e sentado.',
      [['Dorr, tab. 3', 18979146], ['Heckmann', 30399079]]],
  ],
  [
    ['Precisão do molde digital', 'Em 800 ATQs não cimentadas, o tamanho exato coincidiu em 60% das cúpulas e 44% das hastes. Com margem de um tamanho, 94% e 80%. Em outra série, as taxas foram 37% e 42% no exato e 78% e 87% com a margem. São resultados dos estudos. Compare números de tamanho apenas na mesma linha de implante.',
      [['Zampogna', 38622366], ['Holzer, tab. 2', 30523444]]],
    ['Seguimento', 'Localize linhas radiolucentes nas zonas de Gruen da haste e de DeLee–Charnley da cúpula. Compare exames pós-operatórios seriados para avaliar progressão, migração e descida da haste (subsidência). Um pré e um pós não confirmam afrouxamento.',
      [['Gruen, p. 17–27', 477100], ['Suksathien', 35633743], ['DeLee e Charnley, p. 20–32', 991504]]],
  ],
]

export function LiteraturaAtq({ passo, av, exemplo, catalogo = false }: { passo: number; av: Avaliacao; exemplo: boolean; catalogo?: boolean }) {
  const corte = av.haste?.distanciaCorteTrocanterMm
  return <details key={passo} className="v-mais">
    <summary>{['Como conferir a escala', 'Como medir na bacia AP', 'Centro, corte e orientação', 'Precisão e seguimento'][passo]}</summary>
    <div className="v-bloco">
      {passo === 2 && !catalogo && <p className="v-nota"><b>Corte planejado em relação ao trocânter menor. </b>
        {av.calibrada && !exemplo && corte !== undefined && Number.isFinite(corte)
          ? `${Math.abs(corte).toFixed(1).replace('.', ',')} mm ${corte < 0 ? 'distal' : 'proximal'} pelo eixo femoral, até o ponto medial do corte.`
          : 'Confira a escala, o trocânter menor, o eixo e a haste para medir.'}
        {' '}Molde genérico, regra do modelo, sem fonte. <span className="v-conferir">conferir</span>
      </p>}
      {temas[passo]?.map(([titulo, texto, refs]) => <p key={titulo} className="v-nota">
        <b>{titulo}. </b>{texto}{' '}
        {refs.map(([nome, id]) => <a key={id} href={`https://pubmed.ncbi.nlm.nih.gov/${id}/`} target="_blank" rel="noopener noreferrer">{nome} ↗ </a>)}
        <span className="v-conferir">conferir</span>
      </p>)}
      {passo === 2 && <small>Campbell, 15ª ed., cap. 4, técnica 4.1, p. 217. Os ângulos são referências históricas de artigos.</small>}
    </div>
  </details>
}
