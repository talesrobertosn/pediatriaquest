import type { Explicacao } from "./tipos.js";

export const explicacao: Explicacao = {
  ferramenta: "pecarn-menor-2",
  estado: "escrito",
  conferido: false,
  secoes: [
    {
      titulo: "Uma regra para poupar tomografia, e não para pedir",
      paragrafos: [
        {
          texto:
            "No traumatismo cranioencefálico (TCE) a tomografia de crânio é o exame que mostra a lesão dentro do crânio. O problema é pedir para todo mundo: a radiação ionizante pesa mais na criança, e o Tratado lembra que o uso sem critério aumenta o risco de leucemia e de tumor cerebral no longo prazo. A regra PECARN (sigla de uma rede americana de pesquisa em emergência pediátrica) nasceu para resolver esse impasse no trauma leve: ela separa a criança com risco muito baixo de lesão cerebral clinicamente importante, em quem a tomografia pode ser evitada com segurança.",
          refs: ["tratado6-tce", "nelson22-trauma"]
        },
        {
          texto:
            "Ela só vale para o TCE leve, que o Tratado define como Glasgow de 14 ou 15. Por isso a calculadora pede primeiro a idade e o Glasgow e avisa quando o caso está fora da população da regra. No lactente, o Glasgow é o modificado: a resposta verbal é julgada pelo balbucio e pelo choro, e não pela conversa.",
          refs: ["tratado6-tce"]
        }
      ]
    },
    {
      titulo: "Por que o bebê tem uma lista só dele",
      paragrafos: [
        {
          texto:
            "A regra tem duas listas, uma para menores de 2 anos e outra para os maiores. Na dos menores não entram vômitos nem cefaleia, queixas que dependem de relato. Entram achados que o examinador vê ou palpa e o que os pais percebem: alteração do estado mental, fratura de crânio palpável, hematoma de couro cabeludo fora da região frontal (parietal, temporal ou occipital), perda de consciência, mecanismo de trauma importante e a criança que não está agindo como de costume segundo os pais.",
          refs: ["tratado6-tce", "nelson22-trauma"]
        },
        {
          texto:
            "Essa cautela tem motivo. O protocolo da Santa Casa registra que a criança menor de 2 anos, e mais ainda a do primeiro ano de vida, pode ter exame neurológico normal mesmo com alteração tomográfica que exige cirurgia. Um exame tranquilo, sozinho, tranquiliza menos no bebê, e por isso cada item da lista precisa ser procurado de propósito: palpar todo o crânio, olhar o couro cabeludo por inteiro, perguntar aos pais como a criança está em relação ao habitual.",
          refs: ["santacasa2-tce", "nelson22-trauma"]
        }
      ]
    },
    {
      titulo: "Como ler os três resultados",
      paragrafos: [
        {
          texto:
            "Critério de maior risco, nesta faixa, é alteração do estado mental (ou Glasgow de 14) ou fratura de crânio palpável. Os livros chamam esse grupo de alto risco e recomendam a tomografia. Alteração do estado mental, aqui, quer dizer agitação, sonolência, fala repetitiva ou resposta lenta quando se fala com a criança.",
          refs: ["tratado6-tce", "nelson22-neuro"]
        },
        {
          texto:
            "Critério intermediário é qualquer um dos outros quatro, sem nenhum de maior risco. Nesse grupo não há resposta única: a escolha é entre observar e fazer a tomografia. O Nelson lista o que pesa na decisão: a experiência do médico, se o achado é isolado ou se há vários, piora dos sintomas durante a observação, a preferência dos pais e, só nesta faixa, idade menor que 3 meses.",
          refs: ["nelson22-neuro", "tratado6-tce"]
        },
        {
          texto:
            "Nenhum preditor presente é o grupo de baixo risco, em que os livros não recomendam tomografia. É o resultado que dá sentido à regra, porque é nele que ela foi testada para dar segurança.",
          refs: ["tratado6-tce", "nelson22-neuro"]
        }
      ]
    },
    {
      titulo: "Os detalhes que confundem",
      paragrafos: [
        {
          texto:
            "Três detalhes derrubam quem decora a lista pela metade. O hematoma que conta é o parietal, temporal ou occipital: o frontal não é preditor. A perda de consciência, no menor de 2 anos, tem duração mínima, enquanto na lista dos maiores basta ter ocorrido. E mecanismo importante tem definição: atropelamento, acidente de automóvel com morte de ocupante ou arremesso para fora do veículo, trauma direto de alto impacto e queda de mais de 90 cm, altura que nos maiores sobe para 150 cm.",
          refs: ["tratado6-tce", "nelson22-trauma"]
        },
        {
          texto:
            "O último cuidado é não deixar a regra responder ao que ela não pergunta. Ela estima o risco de lesão depois de um trauma contado, mas não investiga como o trauma aconteceu. O Tratado pede atenção permanente para maus-tratos e descreve a síndrome do bebê sacudido justamente como um quadro sem sinais externos de traumatismo. O serviço da USP acrescenta que o trauma não acidental responde por grande parte dos casos graves até os 2 anos. História que não combina com a lesão pede investigação própria, com qualquer resultado da calculadora.",
          refs: ["tratado6-tce", "psusp-tce"]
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
      paginasPdf: "244-252"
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
      id: "santacasa2-tce",
      livro: "Emergências em Pediatria: Protocolos da Santa Casa",
      edicao: "2ª edição",
      capitulo: "Capítulo 6: Traumatismo cranioencefálico (TCE) em crianças",
      paginasPdf: "115"
    },
    {
      id: "psusp-tce",
      livro: "Pronto-socorro (coleção Pediatria, Instituto da Criança e do Adolescente, FMUSP)",
      edicao: "edição de 2023",
      capitulo: "Capítulo 16: Traumatismo cranioencefálico",
      paginasPdf: "286-292"
    }
  ],
  divergencias: [
    {
      ref: "tratado6-tce",
      texto:
        "O livro Tratado SBP usa os nomes alto risco, risco moderado e baixo risco; a calculadora usa critério de maior risco, critério intermediário e nenhum preditor presente."
    },
    {
      ref: "tratado6-tce",
      texto:
        "O livro Tratado SBP usa perda de consciência maior que 5 segundos (o Nelson traz maior que 5 segundos na tabela 80.7 e 5 segundos ou mais na figura 82.12); a calculadora usa 5 segundos ou mais."
    },
    {
      ref: "psusp-tce",
      texto:
        "O livro Pronto-socorro USP usa Glasgow de 13 a 15 para o trauma leve; a calculadora usa Glasgow de 14 ou 15 como limite da regra, igual ao Tratado SBP."
    },
    {
      ref: "tratado6-tce",
      texto:
        "Os livros consultados (Tratado SBP, Nelson, Santa Casa, Pronto-socorro USP) não trazem a lista de exclusões usada pela calculadora (atendimento após 24 horas, mecanismo trivial, trauma penetrante, tumor cerebral, doença neurológica prévia, neuroimagem prévia, derivação ventricular, distúrbio de coagulação)."
    }
  ]
};
