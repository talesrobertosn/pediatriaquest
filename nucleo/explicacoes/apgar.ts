import type { Explicacao } from "./tipos.js";

export const explicacao: Explicacao = {
  ferramenta: "apgar",
  estado: "escrito",
  conferido: false,
  secoes: [
    {
      titulo: "Cinco sinais, uma nota e um registro",
      paragrafos: [
        {
          texto:
            "O boletim de Apgar é um jeito prático de descrever como o recém-nascido está logo depois de nascer. Olham-se cinco sinais objetivos: frequência cardíaca, respiração, tônus muscular, irritabilidade reflexa (a resposta ao estímulo) e cor. Cada um recebe 0, 1 ou 2 pontos, e a soma vai de 0 a 10. O costume é anotar a nota do 1º e a do 5º minuto no prontuário. O 10 é raro, e isso não é má notícia: a maioria dos bebês saudáveis tem as extremidades arroxeadas nos primeiros minutos e perde um ponto em cor.",
          refs: ["cloherty2023-cap4", "nelson22-cap115", "tratado6-v1-sala-parto"]
        },
        {
          texto:
            "A nota vale pelo que mostra ao longo do tempo. Comparar o Apgar de um momento com o do momento seguinte diz como o bebê está respondendo às manobras feitas e se elas estão funcionando. Por isso, quando a nota do 5º minuto fica abaixo de 7, o boletim é repetido a cada 5 minutos, até os 20 minutos de vida.",
          refs: ["tratado6-v1-sala-parto", "nelson22-cap115", "cloherty2023-cap4"]
        }
      ]
    },
    {
      titulo: "O Apgar não manda começar a reanimação",
      paragrafos: [
        {
          texto:
            "Este é o ponto que mais confunde. O boletim não serve para decidir se a reanimação começa nem qual manobra vem a seguir. Quem decide é a avaliação feita assim que o bebê nasce: se respira ou chora e se o tônus está em flexão, e depois a frequência cardíaca junto com a respiração, sendo a frequência cardíaca o principal guia. O motivo é o relógio. A primeira nota só existe com 1 minuto de vida, e o bebê que nasce flácido, cianótico, sem respirar ou sem pulso precisa de ajuda antes disso. A nota é dada depois, sem atrasar o atendimento.",
          refs: ["tratado6-v1-sala-parto", "nelson22-cap123"]
        }
      ]
    },
    {
      titulo: "Como ler a nota do 5º minuto",
      paragrafos: [
        {
          texto:
            "Os livros consultados trabalham com um corte: 7 no 5º minuto. Com nota acima de 6 no 5º minuto, a asfixia perinatal é pouco provável. Nota abaixo de 7 pede a repetição a cada 5 minutos e atenção ao que vem depois. No outro extremo, nota de 0 a 3 descreve um bebê que precisa de reanimação imediata, e uma nota de 0 ou 1 aos 10 minutos é forte preditor de morbidade, sobretudo neurológica, e de mortalidade, embora haja relatos de boa evolução em alguns desses bebês.",
          refs: ["tratado6-v1-sala-parto", "cloherty2023-cap55", "nelson22-cap115"]
        }
      ]
    },
    {
      titulo: "Nota baixa não é sinônimo de asfixia",
      paragrafos: [
        {
          texto:
            "Usar o Apgar sozinho para diagnosticar asfixia perinatal é um erro. Vários sinais do boletim refletem a integridade cardiovascular do bebê, e não uma disfunção neurológica causada por asfixia. O prematuro é o melhor exemplo: a idade gestacional influencia a nota, e quanto mais prematuro o bebê, maior a chance de nota baixa com pH do sangue do cordão dentro do normal. No bebê a termo, a nota também cai por anestesia ou analgesia da mãe, trauma, infecção, doença do coração ou do pulmão, doença neuromuscular e malformação do sistema nervoso central.",
          refs: ["tratado6-v1-asfixia", "cloherty2023-cap55", "nelson22-cap115"]
        },
        {
          texto:
            "O raciocínio vale também no sentido contrário: a gasometria do cordão, usada como único critério, tampouco fecha o diagnóstico. Para confirmar a suspeita de asfixia é preciso somar outros sinais, como disfunção de vários órgãos e manifestações neurológicas. Na prática, o Apgar baixo é um achado comum e pouco específico: ele avisa que aquele bebê merece ser acompanhado de perto, mas não diz a causa.",
          refs: ["tratado6-v1-asfixia", "cloherty2023-cap55"]
        }
      ]
    }
  ],
  referencias: [
    {
      id: "tratado6-v1-sala-parto",
      livro: "Tratado de Pediatria (Sociedade Brasileira de Pediatria), volume 1",
      edicao: "6ª ed., 2025",
      capitulo: "Seção 10 (Neonatologia), capítulo 3: Assistência ao nascimento na sala de parto",
      paginasPdf: "825-826, 833"
    },
    {
      id: "tratado6-v1-asfixia",
      livro: "Tratado de Pediatria (Sociedade Brasileira de Pediatria), volume 1",
      edicao: "6ª ed., 2025",
      capitulo: "Seção 10 (Neonatologia), capítulo 6: Asfixia perinatal e encefalopatia hipóxico-isquêmica",
      paginasPdf: "861"
    },
    {
      id: "cloherty2023-cap4",
      livro: "Cloherty and Stark's Manual of Neonatal Care",
      edicao: "2023",
      capitulo: "Capítulo 4: Resuscitation in the Delivery Room",
      paginasPdf: "73-74"
    },
    {
      id: "cloherty2023-cap55",
      livro: "Cloherty and Stark's Manual of Neonatal Care",
      edicao: "2023",
      capitulo: "Capítulo 55: Perinatal Asphyxia and Hypoxic-Ischemic Encephalopathy",
      paginasPdf: "854"
    },
    {
      id: "nelson22-cap115",
      livro: "Nelson Textbook of Pediatrics",
      edicao: "22ª ed.",
      capitulo: "Capítulo 115: The Newborn Infant",
      paginasPdf: "1272, 1274"
    },
    {
      id: "nelson22-cap123",
      livro: "Nelson Textbook of Pediatrics",
      edicao: "22ª ed.",
      capitulo: "Capítulo 123: Delivery Room Emergencies",
      paginasPdf: "1363"
    }
  ],
  divergencias: [
    {
      ref: "tratado6-v1-sala-parto",
      texto:
        "O livro Tratado de Pediatria SBP (6ª ed.) usa um único corte, nota menor que 7 no 5º minuto, e não traz as faixas nomeadas; a calculadora usa três faixas no 5º minuto (7 a 10 tranquilizador, 4 a 6 moderadamente anormal, 0 a 3 baixo). O Cloherty 2023 e o Nelson (22ª ed.) também não trazem esses três nomes."
    },
    {
      ref: "tratado6-v1-sala-parto",
      texto:
        "O livro Tratado de Pediatria SBP (6ª ed.) usa, para 2 pontos, frequência cardíaca maior que 100 bpm e, em irritabilidade reflexa, choro ou movimento de retirada; a calculadora usa 100 bpm ou mais e choro, tosse ou espirro."
    }
  ]
};
