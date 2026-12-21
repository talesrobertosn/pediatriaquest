import { CRITERIOS_LISFRANC, CRITERIOS_QUINTO } from '../laudo/criteriosPeTrauma'

const GUIA = {
  lisfranc: {
    rx: 'AP dos dois pés com carga, se tolerada e clinicamente segura. Inclua as bases dos metatarsos e os cuneiformes.',
    texto: 'Compare a mesma incidência nos dois lados. A distância entre metatarsos isolada não confirma nem exclui instabilidade. Sem carga, uma lesão sutil pode passar despercebida. Se persistir suspeita, considere TC ou RM.',
    artigo: '38012651', referencia: 'Seow et al., tabela 3', criterios: CRITERIOS_LISFRANC,
  },
  quinto: {
    rx: 'Oblíqua do pé com a base do quinto e a articulação entre o quarto e o quinto metatarsos visíveis.',
    texto: 'Acompanhe o traço inteiro nas demais incidências. Na zona 2 ele atinge a articulação entre o quarto e o quinto. A concordância é menor na transição entre as zonas 2 e 3 (κ de 0,66).',
    artigo: '35081080', referencia: 'Noori et al., figura 1 e resultados', criterios: CRITERIOS_QUINTO,
  },
  talus: {
    rx: 'Perfil do tornozelo ou incidência de Canale com corpo, colo e cabeça do tálus. Registre a incidência usada.',
    texto: 'Confira varo na Canale e a congruência subtalar, tibiotalar e talonavicular na série completa. Hawkins depende das articulações, não do ângulo. Luxação exige avaliação urgente. A TC esclarece o desvio e a cominuição.',
    artigo: '29974334', referencia: 'Whitaker et al., tabela 1', criterios: null,
  },
  pilao: {
    rx: 'AP do tornozelo com a tíbia distal inteira, o teto articular e a ponta do maléolo lateral. Complete com perfil.',
    texto: 'O eixo curto da diáfise só estima a orientação distal. A sobreposição pode esconder um degrau central. Confira a TC para mapear fragmentos e cominuição. Fíbula fraturada ou encurtada não serve como régua.',
    artigo: '35004835', referencia: 'Mair et al., figura 1', criterios: null,
  },
}

export function LiteraturaPeTrauma({ caso }: { caso: keyof typeof GUIA }) {
  const { rx, texto, artigo, referencia, criterios } = GUIA[caso]
  return <div className="v-nota">
    <p><b>{rx}</b> Calibre antes de interpretar milímetros.</p>
    <details className="v-mais"><summary>Como conferir as medidas <span className="v-selo-conferir">conferir</span></summary><div>
      <p>{texto} <a href={'https://pubmed.ncbi.nlm.nih.gov/' + artigo + '/'} target="_blank" rel="noreferrer">{referencia}</a>.</p>
      {criterios && <>
        <p>{criterios.aplicacao}</p>
        <p>{criterios.nome}, cap. 68, arquivo p. {criterios.fonte.pagina}, descreve para discussão clínica {criterios.criterios.map(c => c.rotulo.toLowerCase() + ' ' + c.limiteTexto).join(' ou ')}. Esses critérios isolados não indicam cirurgia.</p>
      </>}
    </div></details>
  </div>
}
