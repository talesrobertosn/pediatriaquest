import type { Explicacao } from "./tipos.js";

export const explicacao: Explicacao = {
  ferramenta: "hidratacao-manutencao",
  estado: "escrito",
  conferido: false,
  secoes: [
    {
      titulo: "O que a conta estima e de onde ela vem",
      paragrafos: [
        {
          texto:
            "O soro de manutenção é para a criança que não pode receber água e alimento por via enteral. Ele repõe o que o corpo perde todo dia, mesmo sem doença: água na urina e nas fezes, e a água que evapora pela pele e pelos pulmões, que não dá para medir. O volume calculado não é uma necessidade exata. É um ponto de partida razoável, porque o rim normal consegue concentrar ou diluir a urina e corrige pequenas sobras e faltas. Por isso a fórmula não precisa de precisão absoluta, e também por isso ela falha quando o rim ou os hormônios que o comandam não estão funcionando como de costume.",
          refs: ["nelson22-cap74"]
        },
        {
          texto:
            "A regra é feita por faixas de peso: 100 mL/kg por dia nos primeiros 10 kg, 50 mL/kg para cada quilo entre 10 e 20 kg e 20 mL/kg para cada quilo acima de 20 kg. O valor por quilo cai à medida que a criança cresce porque a criança menor gasta mais água em proporção ao peso. A regra nasceu do estudo clássico de Holliday e Segar, que partiu do gasto de energia e de líquido da criança saudável, e é por isso que a mesma tabela serve para estimar calorias e água.",
          refs: ["nelson22-cap74", "ps-usp-cap77", "tratado6-v2-np"]
        }
      ]
    },
    {
      titulo: "Como ler as três linhas do resultado",
      paragrafos: [
        {
          texto:
            "A primeira linha é o volume do dia pelo método 100-50-20. A segunda é esse mesmo volume dividido por 24, porque o soro é prescrito em mL por hora, em bomba de infusão. A terceira é a regra prática 4-2-1, que já dá a vazão: 4 mL/kg por hora nos primeiros 10 kg, 2 mL/kg por hora nos 10 kg seguintes e 1 mL/kg por hora acima de 20 kg. As duas últimas linhas ficam próximas, mas não iguais, porque 100 mL/kg divididos por 24 horas dão um pouco mais que 4 mL/kg por hora. A diferença é esperada e não indica erro de digitação.",
          refs: ["nelson22-cap74", "ps-usp-cap77"]
        },
        {
          texto:
            "Os tetos existem porque a regra deixa de fazer sentido no paciente com tamanho de adulto: em geral não se passa de 2.400 mL por dia nem de 100 mL por hora. O campo de fração da manutenção serve para quem deve receber menos que o volume pleno. É o caso das doenças em que o hormônio antidiurético continua sendo liberado e o corpo retém água, como a secreção inapropriada desse hormônio, a insuficiência cardíaca, a síndrome nefrótica e a doença hepática. Na meningite também se restringe o volume, a não ser que falte volume dentro dos vasos.",
          refs: ["nelson22-cap74", "ps-usp-cap77"]
        }
      ]
    },
    {
      titulo: "Quando o número não serve",
      paragrafos: [
        {
          texto:
            "Recém-nascido, e mais ainda o prematuro, fica fora dessa regra: a fisiologia é outra, o volume muda conforme o dia de vida, e quanto menor e mais imaturo o bebê, maior a perda de água pela pele. Queimadura tem orientação própria de hidratação. Criança desidratada precisa, além da manutenção, da reposição do déficit, e quem continua perdendo muito (sonda gástrica com drenagem alta, diarreia que não para, urina em excesso) precisa de um soro de reposição somado. Manutenção, déficit e reposição são três contas diferentes, e misturá-las é o ponto que mais confunde.",
          refs: ["nelson22-cap74", "tratado6-v2-np"]
        },
        {
          texto:
            "O peso também engana. Na criança com excesso de peso, a conta pelo peso real superestima a água necessária, e o mais adequado é usar o peso magro, estimado pelo percentil 50 de peso para a estatura. Febre persistente e respiração acelerada aumentam a perda por evaporação e pedem mais água. Ar umidificado, como no ventilador, reduz a perda pelos pulmões e pede menos.",
          refs: ["nelson22-cap74"]
        }
      ]
    },
    {
      titulo: "O volume certo não basta: o que acompanhar depois",
      paragrafos: [
        {
          texto:
            "A calculadora entrega só o volume. A composição do soro é outra decisão, e é nela que mora o risco mais conhecido. Desde o trabalho de Holliday e Segar, o soro de manutenção das crianças internadas era hipotônico. Só que a criança doente tem vários estímulos para liberar hormônio antidiurético, como dor, náusea, estresse, doença respiratória e doença do sistema nervoso central. Com esse hormônio alto ela retém água livre, e o soro pobre em sódio leva à hiponatremia, cuja complicação mais temida é o edema cerebral. Por isso hoje se recomenda solução isotônica com glicose como padrão fora do período neonatal.",
          refs: ["nelson22-cap74", "ps-usp-cap77"]
        },
        {
          texto:
            "Qualquer que seja o soro e a vazão, a prescrição vem acompanhada de controle de peso, diurese e balanço hídrico, e de dosagem periódica de eletrólitos, para corrigir o volume ou a composição quando o paciente mostrar que a estimativa não serviu. Vale lembrar que o soro de manutenção não é nutrição: a glicose evita a cetose e poupa proteína, mas a criança perde peso, e quem não puder ser alimentado por mais que alguns dias precisa de nutrição parenteral.",
          refs: ["nelson22-cap74", "ps-usp-cap77"]
        }
      ]
    }
  ],
  referencias: [
    {
      id: "nelson22-cap74",
      livro: "Nelson Textbook of Pediatrics",
      edicao: "22ª ed.",
      capitulo: "Capítulo 74: Maintenance and Replacement Therapy",
      paginasPdf: "709, 711-712"
    },
    {
      id: "ps-usp-cap77",
      livro: "Pronto-socorro (coleção Pediatria, Instituto da Criança e do Adolescente HC-FMUSP)",
      edicao: "4ª ed., 2023",
      capitulo: "Capítulo 77: Fluidoterapia de manutenção",
      paginasPdf: "1464-1471"
    },
    {
      id: "tratado6-v2-np",
      livro: "Tratado de Pediatria (Sociedade Brasileira de Pediatria), volume 2",
      edicao: "6ª ed., 2025",
      capitulo: "Seção 25 (Suporte nutricional), capítulo 1: Nutrição parenteral",
      paginasPdf: "516"
    }
  ],
  divergencias: [
    {
      ref: "tratado6-v2-np",
      texto:
        "O livro Tratado de Pediatria SBP (6ª ed.) usa a fórmula de Holliday-Segar a partir do primeiro ano de vida e mostra a tabela em calorias; a calculadora usa a regra a partir de 29 dias de vida e mostra o resultado em mililitros."
    },
    {
      ref: "nelson22-cap74",
      texto:
        "O livro Nelson (22ª ed.) usa o peso magro (percentil 50 de peso para a estatura) na criança com excesso de peso; a calculadora usa o peso digitado, sem ajuste."
    }
  ]
};
