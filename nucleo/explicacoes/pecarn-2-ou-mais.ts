import type { Explicacao } from "./tipos.js";

export const explicacao: Explicacao = {
  ferramenta: "pecarn-2-ou-mais",
  estado: "escrito",
  conferido: false,
  secoes: [
    {
      titulo: "A pergunta que a regra responde",
      paragrafos: [
        {
          texto:
            "A maioria absoluta dos traumas de crânio na infância é leve, e o desafio do plantão, nas palavras do Tratado, é identificar os riscos sem gastar exame à toa. A PECARN é uma regra de decisão clínica criada para isso. O serviço da USP conta a origem: um grande estudo procurou, entre crianças com trauma leve, as que tinham risco muito baixo de acometimento clinicamente significativo e que, por isso, podiam ficar sem tomografia, exame a cuja radiação a criança é especialmente sensível.",
          refs: ["tratado6-tce", "psusp-tce"]
        },
        {
          texto:
            "Repare no sentido da pergunta. A regra não diz quem tem lesão: diz em quem a lesão importante é improvável o bastante para dispensar a imagem. Ela vale para o trauma leve, com Glasgow de 14 ou 15, e a calculadora confere isso antes de mostrar qualquer resultado. Glasgow mais baixo já é trauma moderado ou grave, que segue outro caminho de atendimento.",
          refs: ["tratado6-tce", "nelson22-trauma"]
        }
      ]
    },
    {
      titulo: "Os seis preditores de quem já sabe contar o que sente",
      paragrafos: [
        {
          texto:
            "A partir dos 2 anos a lista muda em relação à dos bebês, porque a criança passa a relatar sintomas. Saem a fratura palpável, o hematoma de couro cabeludo e a impressão dos pais sobre o comportamento. Entram os sinais de fratura da base do crânio, a história de vômitos e a cefaleia intensa. Alteração do estado mental, perda de consciência e mecanismo de trauma importante continuam, com dois ajustes: a perda de consciência conta em qualquer duração, e a queda que define mecanismo grave passa a ser a de mais de 150 cm.",
          refs: ["tratado6-tce", "nelson22-trauma"]
        },
        {
          texto:
            "Fratura da base do crânio não se palpa, e por isso a regra fala em sinais. São eles: equimose atrás da orelha, sobre a mastoide (sinal de Battle), equimose ao redor dos olhos sem trauma direto da órbita (sinal do guaxinim), sangue atrás da membrana timpânica (hemotímpano) e saída de liquor pelo nariz ou pelo ouvido. Só aparecem para quem procura: olhar atrás das orelhas e fazer a otoscopia faz parte de aplicar a regra.",
          refs: ["tratado6-tce", "nelson22-trauma", "psusp-tce"]
        }
      ]
    },
    {
      titulo: "O que fazer com cada resultado",
      paragrafos: [
        {
          texto:
            "A calculadora mostra critério de maior risco quando há alteração do estado mental (ou Glasgow de 14) ou sinais de fratura da base. É o grupo que os livros chamam de alto risco e para o qual recomendam a tomografia. Vale lembrar o que conta como alteração do estado mental: agitação, sonolência, fala repetitiva ou resposta lenta à comunicação verbal.",
          refs: ["tratado6-tce", "nelson22-neuro"]
        },
        {
          texto:
            "Critério intermediário aparece quando só há perda de consciência, vômitos, mecanismo grave ou cefaleia intensa. Aqui a regra devolve a decisão ao médico: tomografia ou observação clínica. Pesam a experiência de quem atende, se o achado é único ou se vários se somam, a piora dos sintomas durante a observação e a preferência dos pais. O Tratado inclui nessa conta a evolução clínica e até a ansiedade da família.",
          refs: ["nelson22-neuro", "tratado6-tce"]
        },
        {
          texto:
            "Sem nenhum preditor, a criança é de baixo risco e a tomografia não é recomendada.",
          refs: ["tratado6-tce", "nelson22-neuro"]
        }
      ]
    },
    {
      titulo: "Onde a aplicação costuma falhar",
      paragrafos: [
        {
          texto:
            "O primeiro tropeço é misturar regras. O Tratado cita outras duas, a inglesa CHALICE e a canadense CATCH, e elas tratam os mesmos sintomas de outro jeito: exigem número mínimo de vômitos, duração mínima da perda de consciência ou piora progressiva da cefaleia. Na PECARN desta faixa bastam a história de vômitos e a história de perda de consciência, e a cefaleia precisa ser intensa. Levar o critério de uma regra para a outra muda o grupo da criança.",
          refs: ["tratado6-tce", "nelson22-trauma"]
        },
        {
          texto:
            "O segundo é ler critério intermediário como indicação de tomografia. A divisão em dois degraus existe justamente para separar quem deve fazer o exame de quem pode ser observado. O terceiro é confiar num Glasgow mal medido: o Nelson avisa que álcool e drogas fazem o trauma parecer mais grave do que é, e o Tratado manda perguntar por intoxicação e por doença da coagulação já na anamnese, porque mudam a leitura do caso.",
          refs: ["tratado6-tce", "nelson22-neuro"]
        }
      ]
    }
  ],
  referencias: [
    {
      id: "tratado6-tce",
      livro: "Tratado de Pediatria (Sociedade Brasileira de Pediatria), volume 1",
      edicao: "6ª edição, 2025",
      capitulo: "Seção 3 (Emergências), capítulo 11: Traumatismo cranioencefálico",
      paginasPdf: "246-250"
    },
    {
      id: "nelson22-trauma",
      livro: "Nelson Textbook of Pediatrics",
      edicao: "22ª edição",
      capitulo: "Capítulo 80: Acute Care of Multiple Trauma (Tabela 80.7)",
      paginasPdf: "769-771"
    },
    {
      id: "nelson22-neuro",
      livro: "Nelson Textbook of Pediatrics",
      edicao: "22ª edição",
      capitulo: "Capítulo 82: Neurologic Emergencies and Stabilization (Figura 82.12)",
      paginasPdf: "779-782"
    },
    {
      id: "psusp-tce",
      livro: "Pronto-socorro (coleção Pediatria, Instituto da Criança e do Adolescente, FMUSP)",
      edicao: "edição de 2023",
      capitulo: "Capítulo 16: Traumatismo cranioencefálico",
      paginasPdf: "289-293"
    }
  ],
  divergencias: [
    {
      ref: "tratado6-tce",
      texto:
        "O livro Tratado SBP usa os nomes alto risco, risco moderado e baixo risco; a calculadora usa critério de maior risco, critério intermediário e nenhum preditor presente."
    },
    {
      ref: "psusp-tce",
      texto:
        "O livro Pronto-socorro USP usa Glasgow de 13 a 15 para o trauma leve; a calculadora usa Glasgow de 14 ou 15 como limite da regra, igual ao Tratado SBP."
    },
    {
      ref: "tratado6-tce",
      texto:
        "Os livros consultados (Tratado SBP, Nelson, Pronto-socorro USP) não trazem a lista de exclusões usada pela calculadora (atendimento após 24 horas, mecanismo trivial, trauma penetrante, tumor cerebral, doença neurológica prévia, neuroimagem prévia, derivação ventricular, distúrbio de coagulação)."
    }
  ]
};
