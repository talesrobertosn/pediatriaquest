// Doses transcritas da especificação das calculadoras novas (22/12/2026), feita a partir dos livros brasileiros.
// Nenhum número daqui veio de memória. Cada linha guarda o livro e a página (posição no arquivo digital).
// As linhas que a especificação marca como "suspeita" ficaram de fora, assim como o início do tiopental
// impresso na USP e a infusão de fentanil do Tratado (p. 1170), em que as duas unidades impressas não batem. Os trechos literais dos livros ficam só na especificação, fora do repositório público.

import { f } from "./livros.js";
import type { Droga, AnestesicoLocal } from "./doses.js";

export const drogas: Droga[] = [
  {
    id: "atropina", nome: "Atropina", classe: "pré-medicação da intubação",
    intubacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 0.02, max: 0.02, via: "IV", teto: 1, fonte: f("usp", "cap. 4, Sequência rápida de intubação", 110) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.02, max: 0.02, via: "IV", teto: 1, obs: "1 a 2 minutos antes da intubação", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 51) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.02, max: 0.02, via: "IV", teto: 1, obs: "traz dose mínima de 0,1 mg", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1176) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.01, max: 0.02, via: "IV", teto: 0.4, condicao: "uso pré-anestésico", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1561) },
      { situacao: "alternativa", unidade: "mg", fixa: [0.1, 0.5], via: "IV", condicao: "faixa fixa de 0,1 a 0,5 mg, sem dose por kg", fonte: f("sbp2", "seção 35, cap. 25, Peculiaridades da criança traumatizada", 1730) }
    ],
    sedacao: [],
    infusao: [],
    apresentacoes: [],
    indicacoes: [
      { texto: "Não é de rotina. Alguns autores sugerem em menores de 1 ano, em menores de 5 anos que receberão succinilcolina e em maiores de 5 anos que receberão segunda dose de succinilcolina", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 110) },
      { texto: "Pode beneficiar criança com choque séptico ou hipovolemia avançada", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 50) }
    ],
    cuidados: [
      { texto: "Taquicardia como efeito adverso", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 110) }
    ]
  },
  {
    id: "lidocaina-iv", nome: "Lidocaína intravenosa", classe: "pré-medicação da intubação",
    intubacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 1, max: 2, via: "IV", obs: "2 a 5 minutos antes da intubação", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 51) },
      { situacao: "alternativa", unidade: "mg/kg", min: 1, max: 2, via: "IV", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1564) },
      { situacao: "alternativa", unidade: "mg/kg", min: 1.5, max: 1.5, via: "IV", condicao: "trauma cranioencefálico grave, sem vasoconstritor", obs: "máximo impresso: 3 mg/kg", fonte: f("sbp2", "seção 31, cap. 13, Trauma cranioencefálico, tabela 1", 1198) },
      { situacao: "alternativa", unidade: "mg/kg", min: 1, max: 1, via: "IV", condicao: "trauma cranioencefálico", fonte: f("soperj", "cap. 53, Traumatismo cranioencefálico", 547) }
    ],
    sedacao: [],
    infusao: [],
    apresentacoes: [
      { texto: "Solução a 1%: 1 mL = 10 mg", concentracao: 10, unidade: "mg/mL", fonte: f("sbp2", "seção 31, cap. 13, Trauma cranioencefálico, tabela 1", 1198) },
      { texto: "Solução a 2%: 5 mL = 100 mg", concentracao: 20, unidade: "mg/mL", fonte: f("sbp2", "seção 31, cap. 13, Trauma cranioencefálico, tabela 1", 1198) }
    ],
    indicacoes: [
      { texto: "Suspeita de hipertensão intracraniana ou trauma de crânio, com evidência controversa", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 111) }
    ],
    cuidados: []
  },
  {
    id: "fentanil", nome: "Fentanil", classe: "opioide",
    intubacao: [
      { situacao: "padrao", unidade: "mcg/kg", min: 2, max: 7, via: "IV", inicio: "1 min", duracao: "30 a 60 min", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 109) },
      { situacao: "alternativa", unidade: "mcg/kg", min: 1, max: 5, via: "IV", obs: "sem choque, 3 mcg/kg (até 5); em choque, iniciar com 1 mcg/kg e titular; administrar em 30 a 60 segundos", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 52) },
      { situacao: "alternativa", unidade: "mcg/kg", min: 2, max: 4, via: "IV", condicao: "trauma cranioencefálico grave", fonte: f("sbp2", "seção 31, cap. 13, Trauma cranioencefálico, tabela 1", 1198) }
    ],
    sedacao: [
      { situacao: "padrao", unidade: "mcg/kg", min: 1, max: 2, via: "IV ou IM", inicio: "2 a 3 min (cap. 78, p. 1484)", duracao: "20 a 40 min (cap. 78, p. 1484)", obs: "pode repetir a cada 30 a 60 minutos; infundir em 3 a 5 minutos", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1563) },
      { situacao: "alternativa", unidade: "mcg/kg", min: 1, max: 3, via: "IV lento", fonte: f("soperj", "cap. 6, Sedação e analgesia", 72) },
      { situacao: "alternativa", unidade: "mcg/kg", min: 1, max: 4, via: "IV ou IM", teto: 100, condicao: "menos de 50 kg", inicio: "menos de 1 min, pico em 5 min", duracao: "30 a 60 min", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1170) },
      { situacao: "alternativa", unidade: "mcg", fixa: [25, 50], via: "IV", condicao: "mais de 50 kg: dose fixa de 25 a 50 mcg a cada 1 a 2 horas", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1170) }
    ],
    infusao: [
      { situacao: "alternativa", unidade: "mcg/kg/h", min: 1, max: 3, via: "IV", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1563) },
      { situacao: "alternativa", unidade: "mcg/kg/h", min: 1, max: 5, via: "IV", fonte: f("soperj", "cap. 6, Sedação e analgesia", 72) }
    ],
    apresentacoes: [
      { texto: "Ampola: 1 mL = 50 mcg", concentracao: 50, unidade: "mcg/mL", fonte: f("sbp2", "seção 31, cap. 13, Trauma cranioencefálico, tabela 1", 1198) }
    ],
    indicacoes: [
      { texto: "Obstrução de vias aéreas e trauma de crânio", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 109) }
    ],
    cuidados: [
      { texto: "Rigidez da parede torácica com dose alta ou infusão rápida; depressão respiratória; pode aumentar a PIC. Reversível com naloxona", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 109) },
      { texto: "Rigidez relatada com dose de apenas 1 mcg/kg em recém-nascidos e lactentes", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 52) }
    ]
  },
  {
    id: "morfina", nome: "Morfina", classe: "opioide",
    intubacao: [],
    sedacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 0.05, max: 0.2, via: "IV ou IM", condicao: "mais de 6 meses e menos de 50 kg", obs: "a cada 2 a 4 horas", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 2", 1580) },
      { situacao: "padrao", unidade: "mg/kg", min: 0.025, max: 0.03, via: "IV", condicao: "menos de 6 meses", obs: "a cada 2 a 4 horas", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 2", 1580) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.05, max: 0.2, via: "IV", obs: "a cada 4 a 6 horas; efeito máximo em cerca de 15 minutos (p. 71)", fonte: f("soperj", "cap. 6, Sedação e analgesia", 72) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.1, max: 0.1, via: "IV", condicao: "menos de 50 kg", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1170) },
      { situacao: "alternativa", unidade: "mg", fixa: [5, 10], via: "IV", condicao: "mais de 50 kg: dose fixa de 5 a 10 mg", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1170) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.02, max: 0.02, via: "IV", condicao: "dose inicial, dor moderada", obs: "a cada 4 horas", fonte: f("usp", "cap. 80, Cuidados paliativos, quadro 4", 1508) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.05, max: 0.05, via: "IV", condicao: "dose inicial, dor intensa", obs: "a cada 4 horas", fonte: f("usp", "cap. 80, Cuidados paliativos, quadro 4", 1508) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.2, max: 0.5, via: "VO", condicao: "mais de 6 meses e menos de 50 kg", obs: "a cada 3 a 4 horas", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 2", 1580) }
    ],
    infusao: [
      { situacao: "alternativa", unidade: "mg/kg/h", min: 0.01, max: 0.01, via: "IV", fonte: f("soperj", "cap. 6, Sedação e analgesia", 72) },
      { situacao: "alternativa", unidade: "mg/kg/h", min: 0.025, max: 0.025, via: "IV", obs: "menos de 50 kg; acima, 2 mg/hora", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1170) }
    ],
    apresentacoes: [],
    indicacoes: [],
    cuidados: [
      { texto: "Hipotensão, depressão respiratória, broncoespasmo, retenção urinária; liberação de histamina", fonte: f("soperj", "cap. 6, Sedação e analgesia", 72) }
    ]
  },
  {
    id: "midazolam", nome: "Midazolam", classe: "benzodiazepínico",
    intubacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 0.1, max: 0.4, via: "IV", inicio: "1 a 2 min", duracao: "30 a 60 min", obs: "o texto do mesmo capítulo usa 0,3 mg/kg (p. 112)", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 109) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.3, max: 0.3, via: "IV", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 112) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.2, max: 0.3, via: "IV", inicio: "2 a 3 min", duracao: "30 a 45 min", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 52) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.1, max: 0.4, via: "IV", condicao: "trauma cranioencefálico grave", fonte: f("sbp2", "seção 31, cap. 13, Trauma cranioencefálico, tabela 1", 1198) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.1, max: 0.1, via: "IV", condicao: "trauma, normovolêmico", fonte: f("sbp2", "seção 35, cap. 25, Peculiaridades da criança traumatizada", 1730) }
    ],
    sedacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 0.05, max: 0.1, via: "IV", obs: "sedação antes de procedimentos", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1172) },
      { situacao: "padrao", unidade: "mg/kg", min: 0.1, max: 0.1, via: "IM", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1172) },
      { situacao: "padrao", unidade: "mg/kg", min: 0.2, max: 0.2, via: "nasal", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1172) },
      { situacao: "padrao", unidade: "mg/kg", min: 0.5, max: 1, via: "VO", teto: 20, inicio: "20 a 30 min", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1172) },
      { situacao: "padrao", unidade: "mg/kg", min: 0.3, max: 1, via: "retal", inicio: "cerca de 10 min", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1172) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.1, max: 0.4, via: "não separada por via", teto: 10, fonte: f("soperj", "cap. 6, Sedação e analgesia", 73) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.1, max: 0.5, via: "IV", condicao: "máximo total de 10 mg acima de 5 anos e 6 mg abaixo de 5 anos", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1564) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.1, max: 0.15, via: "IM", teto: 10, fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1564) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.2, max: 0.3, via: "nasal", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1564) }
    ],
    infusao: [
      { situacao: "alternativa", unidade: "mcg/kg/min", min: 3, max: 10, via: "IV", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1172) },
      { situacao: "alternativa", unidade: "mg/kg/h", min: 0.1, max: 0.5, via: "IV", fonte: f("soperj", "cap. 6, Sedação e analgesia", 73) }
    ],
    apresentacoes: [
      { texto: "Ampola: 3 mL = 15 mg", concentracao: 5, unidade: "mg/mL", fonte: f("sbp2", "seção 31, cap. 13, Trauma cranioencefálico, tabela 1", 1198) },
      { texto: "Ampola: 5 mL = 5 mg", concentracao: 1, unidade: "mg/mL", fonte: f("sbp2", "seção 31, cap. 13, Trauma cranioencefálico, tabela 1", 1198) },
      { texto: "Ampola: 10 mL = 50 mg", concentracao: 5, unidade: "mg/mL", fonte: f("sbp2", "seção 31, cap. 13, Trauma cranioencefálico, tabela 1", 1198) }
    ],
    indicacoes: [
      { texto: "Pressão arterial normal, crise asmática e estado de mal epiléptico", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 111) }
    ],
    cuidados: [
      { texto: "Depressão respiratória e hipotensão; cautela no choque séptico e no politrauma", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 52) },
      { texto: "Sem efeito analgésico; reversível com flumazenil", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 109) }
    ]
  },
  {
    id: "cetamina", nome: "Cetamina (quetamina)", classe: "dissociativo",
    intubacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 1, max: 4, via: "IV", inicio: "1 a 2 min", duracao: "10 a 30 min", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 109) },
      { situacao: "alternativa", unidade: "mg/kg", min: 1, max: 2, via: "IV", inicio: "45 a 60 s", duracao: "10 a 20 min", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 52) }
    ],
    sedacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 1, max: 1.5, via: "IV", obs: "dose acima da terapêutica só aumenta efeito dissociativo; o Tratado manda aplicar em 1 a 2 minutos e permite repetir a cada 10 minutos (v. 2, p. 1173)", fonte: f("usp", "cap. 78, Sedação e analgesia em procedimentos de emergência", 1485) },
      { situacao: "padrao", unidade: "mg/kg", min: 4, max: 5, via: "IM", obs: "junto com atropina 0,01 mg/kg e midazolam 0,1 mg/kg", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1173) },
      { situacao: "alternativa", unidade: "mg/kg", min: 1, max: 1.5, via: "IV", inicio: "1 a 2 min", duracao: "recuperação em 30 a 60 min", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1173) },
      { situacao: "alternativa", unidade: "mg/kg", min: 5, max: 5, via: "VO", obs: "junto com atropina 0,02 mg/kg e midazolam 0,5 a 1 mg/kg", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1173) },
      { situacao: "alternativa", unidade: "mg/kg", min: 1, max: 2, via: "IV", condicao: "sedação (para analgesia, 2 a 4 mg/kg)", fonte: f("soperj", "cap. 6, Sedação e analgesia", 74) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.5, max: 2, via: "IV", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1561) },
      { situacao: "alternativa", unidade: "mg/kg", min: 2, max: 5, via: "IM", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1561) },
      { situacao: "alternativa", unidade: "mg/kg", min: 5, max: 10, via: "VO", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1561) }
    ],
    infusao: [
      { situacao: "alternativa", unidade: "mcg/kg/min", min: 5, max: 20, via: "IV", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1561) },
      { situacao: "alternativa", unidade: "mcg/kg/min", min: 10, max: 40, via: "IV", fonte: f("soperj", "cap. 6, Sedação e analgesia", 74) },
      { situacao: "alternativa", unidade: "mg/kg/h", min: 1, max: 4, via: "IV", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1173) }
    ],
    apresentacoes: [
      { texto: "Ketamin S: 50 mg/mL", concentracao: 50, unidade: "mg/mL", fonte: f("usp", "cap. 5, Choque, tabela 2", 137) },
      { texto: "Ampola: 1 mL = 50 mg", concentracao: 50, unidade: "mg/mL", fonte: f("sbp2", "seção 31, cap. 13, Trauma cranioencefálico, tabela 1", 1198) }
    ],
    indicacoes: [
      { texto: "Hipotensão e doença reativa das vias aéreas; escolha na crise asmática", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 113) }
    ],
    cuidados: [
      { texto: "Menores de 3 meses, via aérea instável, cirurgia traqueal recente, estenose traqueal, hipertensão intracraniana, glaucoma, psicose, doença da tireoide e doença cardiovascular", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1173) },
      { texto: "Menores de 3 meses e pacientes com esquizofrenia", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1561) },
      { texto: "Evitar em hipertensão arterial, trauma ocular, glaucoma, distúrbios psiquiátricos, da tireoide e convulsões", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 113) },
      { texto: "Laringoespasmo, aumento de secreção e salivação, alucinações", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 52) }
    ]
  },
  {
    id: "propofol", nome: "Propofol", classe: "sedativo-hipnótico",
    intubacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 1, max: 2, via: "IV", inicio: "0,5 a 1 min", duracao: "10 a 15 min", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 109) },
      { situacao: "alternativa", unidade: "mg/kg", min: 1, max: 1.5, via: "IV", condicao: "hemodinamicamente estável", inicio: "15 a 45 s", duracao: "5 a 10 min", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 52) },
      { situacao: "alternativa", unidade: "mg/kg", min: 1, max: 2, via: "IV", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1565) }
    ],
    sedacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 1, max: 2, via: "IV", obs: "depois 0,5 mg/kg a cada 30 minutos, se necessário", fonte: f("soperj", "cap. 6, Sedação e analgesia", 74) },
      { situacao: "alternativa", unidade: "mg/kg", min: 1, max: 2.5, via: "IV", inicio: "0,5 a 2 min", duracao: "5 a 20 min", obs: "depois 0,5 mg/kg quando necessário", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1173) }
    ],
    infusao: [],
    apresentacoes: [],
    indicacoes: [
      { texto: "Estado de mal epiléptico com estabilidade hemodinâmica", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 52) }
    ],
    cuidados: [
      { texto: "Evitar em hipotensão ou choque", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 112) },
      { texto: "Não administrar em alérgicos a ovo e soja", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 112) },
      { texto: "Apneia, dor à injeção, síndrome da infusão do propofol", fonte: f("soperj", "cap. 6, Sedação e analgesia", 74) }
    ]
  },
  {
    id: "etomidato", nome: "Etomidato", classe: "sedativo-hipnótico",
    intubacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 0.2, max: 0.4, via: "IV", inicio: "1 min", duracao: "10 a 15 min", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 109) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.1, max: 0.3, via: "IV", teto: 20, duracao: "10 a 15 min", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1563) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.3, max: 0.3, via: "IV", inicio: "15 a 45 s", duracao: "10 a 12 min", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 53) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.2, max: 0.3, via: "IV", condicao: "trauma cranioencefálico grave", fonte: f("sbp2", "seção 31, cap. 13, Trauma cranioencefálico, tabela 1", 1198) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.3, max: 0.3, via: "IV", condicao: "trauma, hipovolêmico", fonte: f("sbp2", "seção 35, cap. 25, Peculiaridades da criança traumatizada", 1730) }
    ],
    sedacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 0.1, max: 0.1, via: "IV", inicio: "menos de 1 min", duracao: "5 a 10 min", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1173) }
    ],
    infusao: [],
    apresentacoes: [
      { texto: "Ampola: 1 mL = 2 mg", concentracao: 2, unidade: "mg/mL", fonte: f("sbp2", "seção 31, cap. 13, Trauma cranioencefálico, tabela 1", 1198) }
    ],
    indicacoes: [
      { texto: "Hipotensão e trauma, em especial de crânio", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 112) }
    ],
    cuidados: [
      { texto: "Contraindicado de rotina na suspeita de sepse ou choque séptico", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 113) },
      { texto: "Não indicado na sequência rápida da criança com sepse", fonte: f("sbp1", "seção 3, cap. 14, Abordagem da sepse e choque séptico", 277) },
      { texto: "Mioclonia, vômitos, sem analgesia", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1173) }
    ]
  },
  {
    id: "tiopental", nome: "Tiopental", classe: "barbitúrico",
    intubacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 2, max: 5, via: "IV", duracao: "10 a 30 min", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 108) },
      { situacao: "alternativa", unidade: "mg/kg", min: 3, max: 5, via: "IV", inicio: "menos de 30 s", duracao: "5 a 10 min", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 53) }
    ],
    sedacao: [
      { situacao: "alternativa", unidade: "mg/kg", min: 3, max: 5, via: "IV", inicio: "menos de 1 min", duracao: "10 a 45 min", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1173) }
    ],
    infusao: [],
    apresentacoes: [],
    indicacoes: [
      { texto: "Aumento da PIC, trauma de crânio, meningite e mal epiléptico", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 108) }
    ],
    cuidados: [
      { texto: "Contraindicado na porfiria; hipotensão, broncoespasmo, laringoespasmo, anafilaxia; sem analgesia", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 108) },
      { texto: "Precaução em asmáticos", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1566) }
    ]
  },
  {
    id: "diazepam", nome: "Diazepam", classe: "benzodiazepínico",
    intubacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 0.2, max: 0.4, via: "IV", inicio: "2 a 4 min", duracao: "30 a 90 min", obs: "início lento; não é a escolha usual", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 109) }
    ],
    sedacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 0.05, max: 0.1, via: "IV", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1172) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.05, max: 0.2, via: "IV", fonte: f("soperj", "cap. 6, Sedação e analgesia", 73) }
    ],
    infusao: [],
    apresentacoes: [
      { texto: "Ampola: 2 mL = 10 mg", concentracao: 5, unidade: "mg/mL", fonte: f("sbp2", "seção 31, cap. 13, Trauma cranioencefálico, tabela 1", 1198) }
    ],
    indicacoes: [],
    cuidados: [
      { texto: "Não aplicar por via intramuscular", fonte: f("soperj", "cap. 6, Sedação e analgesia", 73) }
    ]
  },
  {
    id: "succinilcolina", nome: "Succinilcolina", classe: "bloqueador neuromuscular despolarizante",
    intubacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 1, max: 2, via: "IV", condicao: "menos de 10 kg", inicio: "15 a 30 s; condição de intubação em 45 a 60 s", duracao: "3 a 5 min", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 110) },
      { situacao: "padrao", unidade: "mg/kg", min: 1, max: 1.5, via: "IV", condicao: "10 kg ou mais", inicio: "15 a 30 s; condição de intubação em 45 a 60 s", duracao: "3 a 5 min", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 110) },
      { situacao: "alternativa", unidade: "mg/kg", min: 2, max: 2, via: "IV", condicao: "menores de 2 anos", inicio: "30 a 60 s", duracao: "4 a 6 min", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 53) },
      { situacao: "alternativa", unidade: "mg/kg", min: 1, max: 1.5, via: "IV", condicao: "crianças maiores e adolescentes", inicio: "30 a 60 s", duracao: "4 a 6 min", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 53) },
      { situacao: "alternativa", unidade: "mg/kg", min: 2, max: 2, via: "IV", condicao: "lactentes (crianças: 1 a 1,5 mg/kg; dobrar para uso IM)", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1176) },
      { situacao: "alternativa", unidade: "mg/kg", min: 3, max: 4, via: "IM", teto: 150, fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1566) },
      { situacao: "alternativa", unidade: "mg/kg", min: 2, max: 2, via: "IV", condicao: "menos de 10 kg (mais de 10 kg: 1 mg/kg)", fonte: f("sbp2", "seção 35, cap. 25, Peculiaridades da criança traumatizada", 1730) }
    ],
    sedacao: [],
    infusao: [],
    apresentacoes: [],
    indicacoes: [],
    cuidados: [
      { texto: "Glaucoma, miotonia, paraplegia, doenças neuromusculares, hiperpotassemia, lesão com esmagamento, lesão ocular, trauma ou queimadura recente (48 a 72 horas), hipertermia maligna ou deficiência de colinesterase no antecedente", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 114) },
      { texto: "Absolutas: distrofias musculares, encefalopatia grave, mais de 48 horas após queimadura, trauma múltiplo ou evento cerebral agudo, esmagamento com rabdomiólise, hipertermia maligna no paciente ou em parente, hipercalemia grave. Relativas: PIC ou pressão intraocular aumentada, deficiência de pseudocolinesterase", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 54) },
      { texto: "Evitar em fraturas múltiplas de ossos longos, esmagamento e TCE", fonte: f("sbp2", "seção 31, cap. 4, Politraumatizado", 1115) },
      { texto: "Não usar na intoxicação por inibidor da colinesterase: o efeito se prolonga", fonte: f("sbp1", "seção 7, cap. 1, Intoxicações exógenas agudas", 635) },
      { texto: "Evitar na criança queimada, pelo risco de hipercalemia", fonte: f("usp", "cap. 14, Lesões térmicas", 265) }
    ]
  },
  {
    id: "rocuronio", nome: "Rocurônio", classe: "bloqueador neuromuscular não despolarizante",
    intubacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 0.9, max: 1.2, via: "IV", inicio: "30 a 60 s; condição de intubação em 30 a 90 s", duracao: "25 a 60 min", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 110) },
      { situacao: "alternativa", unidade: "mg/kg", min: 1, max: 1, via: "IV", inicio: "30 a 60 s", duracao: "30 a 40 min", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 54) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.6, max: 1.2, via: "IV", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1176) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.6, max: 1.2, via: "IV", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1565) }
    ],
    sedacao: [],
    infusao: [],
    apresentacoes: [
      { texto: "Ampola: 1 mL = 10 mg", concentracao: 10, unidade: "mg/mL", fonte: f("sbp2", "seção 31, cap. 13, Trauma cranioencefálico, tabela 1", 1198) }
    ],
    indicacoes: [
      { texto: "Bloqueador de escolha na sequência rápida", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 54) },
      { texto: "1 mg/kg dá melhores condições de intubação que 0,6 mg/kg", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 114) }
    ],
    cuidados: [
      { texto: "Aumenta a frequência cardíaca", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 110) },
      { texto: "Evitar na insuficiência hepática aguda; preferir atracúrio ou cisatracúrio", fonte: f("sbp1", "seção 18, cap. 7, Insuficiência hepática aguda", 1785) }
    ]
  },
  {
    id: "vecuronio", nome: "Vecurônio", classe: "bloqueador neuromuscular não despolarizante",
    intubacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 0.15, max: 0.2, via: "IV", inicio: "30 a 90 s; condição de intubação em 90 a 240 s", duracao: "30 a 90 min", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 110) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.08, max: 0.1, via: "IV", condicao: "1 a 10 anos", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1566) }
    ],
    sedacao: [],
    infusao: [],
    apresentacoes: [],
    indicacoes: [],
    cuidados: [
      { texto: "Início mais lento que o do rocurônio e duração maior que a da succinilcolina", fonte: f("usp", "cap. 4, Sequência rápida de intubação", 110) }
    ]
  },
  {
    id: "atracurio", nome: "Atracúrio", classe: "bloqueador neuromuscular não despolarizante",
    intubacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 0.5, max: 0.5, via: "IV", condicao: "TCE ou hipertensão intracraniana, segundo a figura 2", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1176) }
    ],
    sedacao: [],
    infusao: [],
    apresentacoes: [],
    indicacoes: [],
    cuidados: []
  },
  {
    id: "sugamadex", nome: "Sugamadex", classe: "reversor de bloqueador neuromuscular",
    intubacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 16, max: 16, via: "IV", condicao: "bloqueio profundo pelo rocurônio", inicio: "3 min", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 54) },
      { situacao: "alternativa", unidade: "mg/kg", min: 2, max: 16, via: "IV", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1566) }
    ],
    sedacao: [],
    infusao: [],
    apresentacoes: [],
    indicacoes: [],
    cuidados: [
      { texto: "Arritmias, inclusive bradicardia", fonte: f("soperj", "cap. 4, Sequência rápida de intubação", 54) }
    ]
  },
  {
    id: "dexmedetomidina", nome: "Dexmedetomidina", classe: "alfa-2 agonista",
    intubacao: [],
    sedacao: [
      { situacao: "padrao", unidade: "mcg/kg", min: 1, max: 1, via: "IV em 30 min", condicao: "dose de ataque", fonte: f("usp", "cap. 78, Sedação e analgesia em procedimentos de emergência", 1487) },
      { situacao: "alternativa", unidade: "mcg/kg", min: 1, max: 1, via: "IV em 10 min", condicao: "dose de ataque", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1173) },
      { situacao: "alternativa", unidade: "mcg/kg", min: 0.25, max: 3, via: "IV", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1562) }
    ],
    infusao: [
      { situacao: "padrao", unidade: "mcg/kg/h", min: 0.5, max: 1, via: "IV", fonte: f("usp", "cap. 78, Sedação e analgesia em procedimentos de emergência", 1488) },
      { situacao: "alternativa", unidade: "mcg/kg/h", min: 0.3, max: 1, via: "IV", fonte: f("soperj", "cap. 6, Sedação e analgesia", 74) },
      { situacao: "alternativa", unidade: "mcg/kg/h", min: 0.2, max: 0.7, via: "IV", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1173) },
      { situacao: "alternativa", unidade: "mcg/kg/h", min: 0.2, max: 1, via: "IV", obs: "máximo 1,4 mcg/kg/h", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1562) }
    ],
    apresentacoes: [
      { texto: "100 mcg/mL; 1 ampola (2 mL) em 48 mL de soro fisiológico dá 4 mcg/mL", concentracao: 100, unidade: "mcg/mL", fonte: f("soperj", "cap. 6, Sedação e analgesia", 74) }
    ],
    indicacoes: [],
    cuidados: [
      { texto: "Hipotensão e bradicardia; só em paciente estável e monitorado", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1173) }
    ]
  },
  {
    id: "flumazenil", nome: "Flumazenil", classe: "antagonista de benzodiazepínico",
    intubacao: [],
    sedacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 0.01, max: 0.01, via: "IV em 15 s", teto: 0.2, obs: "repetir a cada minuto até o total de 0,05 mg/kg ou 1 mg (apêndice, p. 1563)", fonte: f("usp", "cap. 18, Intoxicações exógenas", 346) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.01, max: 0.01, via: "IV em 15 s", teto: 0.2, obs: "até a dose total de 0,05 mg/kg ou 1 mg (até 4 vezes)", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1563) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.01, max: 0.02, via: "IV em 15 s", obs: "máximo de 0,2 a 0,3 mg; depois 0,01 mg/kg, máximo de 0,1 mg a cada minuto", fonte: f("sbp1", "seção 7, cap. 1, Intoxicações exógenas agudas", 634) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.01, max: 0.02, via: "IV em 15 s", obs: "máximo de 0,2 a 0,3 mg; depois 0,01 mg/kg, máximo de 0,1 mg a cada minuto", fonte: f("soperj", "cap. 59, Intoxicações exógenas, quadro 2", 599) }
    ],
    infusao: [],
    apresentacoes: [],
    indicacoes: [],
    cuidados: [
      { texto: "Não usar se o benzodiazepínico foi dado para controlar o mal epiléptico", fonte: f("usp", "cap. 18, Intoxicações exógenas", 346) },
      { texto: "Risco de crises convulsivas", fonte: f("usp", "cap. 78, Sedação e analgesia em procedimentos de emergência", 1483) }
    ]
  },
  {
    id: "naloxona", nome: "Naloxona", classe: "antagonista de opioide",
    intubacao: [],
    sedacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 0.1, max: 0.1, via: "IV, SC, IM ou traqueal", teto: 2, condicao: "menos de 20 kg (USP: menos de 5 anos ou menos de 20 kg)", obs: "a cada 2 a 3 minutos; máximo cumulativo de 10 mg", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1565) },
      { situacao: "padrao", unidade: "mg", fixa: [2, 2], via: "IV, SC, IM ou traqueal", condicao: "mais de 20 kg (USP: mais de 5 anos ou mais de 20 kg): dose fixa de 2 mg", obs: "a cada 2 a 3 minutos; máximo cumulativo de 10 mg", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 1", 1565) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.1, max: 0.1, via: "IV", condicao: "recém-nascido e criança até 20 kg", obs: "mais de 20 kg: mínimo de 2 mg; pode ser IM", fonte: f("sbp1", "seção 7, cap. 1, Intoxicações exógenas agudas", 634) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.1, max: 0.1, via: "IV, IM, SC ou traqueal", teto: 2, condicao: "recém-nascido e crianças até 20 kg", obs: "mais de 20 kg: mínimo de 2 mg", fonte: f("soperj", "cap. 59, Intoxicações exógenas, quadro 2", 599) }
    ],
    infusao: [],
    apresentacoes: [],
    indicacoes: [],
    cuidados: []
  },
  {
    id: "tramadol", nome: "Tramadol", classe: "opioide fraco",
    intubacao: [],
    sedacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 1, max: 2, via: "IV, VO, SC ou IM", inicio: "20 a 30 min", duracao: "3 a 7 h", obs: "a cada 4 a 6 horas", fonte: f("soperj", "cap. 6, Sedação e analgesia", 72) },
      { situacao: "alternativa", unidade: "mg/kg", min: 1, max: 2, via: "IV, VO, SC ou IM", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1171) },
      { situacao: "alternativa", unidade: "mg/kg", min: 1, max: 2, via: "VO", teto: 100, obs: "4 a 6 vezes ao dia; máximo de 400 mg/dia", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 2", 1587) }
    ],
    infusao: [],
    apresentacoes: [],
    indicacoes: [],
    cuidados: [
      { texto: "Contraindicado em convulsivos", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1171) }
    ]
  },
  {
    id: "cetorolaco", nome: "Cetorolaco", classe: "anti-inflamatório",
    intubacao: [],
    sedacao: [
      { situacao: "padrao", unidade: "mg/kg", min: 0.5, max: 1, via: "IV ou IM", teto: 15, obs: "a cada 6 horas; máximo de 60 mg/dia; não usar por mais de 2 dias; uso off-label em menores de 16 anos, a partir de 6 meses", fonte: f("soperj", "cap. 6, Sedação e analgesia", 72) },
      { situacao: "alternativa", unidade: "mg/kg", min: 0.5, max: 0.5, via: "IV", teto: 15, condicao: "2 a 16 anos, dose única", fonte: f("usp", "Apêndice, Medicamentos habitualmente usados no pronto-socorro, tabela 2", 1571) }
    ],
    infusao: [],
    apresentacoes: [],
    indicacoes: [],
    cuidados: [
      { texto: "Lesão renal aguda, lesão gastrointestinal e alteração plaquetária", fonte: f("soperj", "cap. 6, Sedação e analgesia", 72) }
    ]
  }
];

export const anestesicosLocais: AnestesicoLocal[] = [
  { id: "lidocaina", nome: "Lidocaína", sem: 5, com: 7, fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1172), concentracoes: [{ rotulo: "1%", mgPorMl: 10, fonte: f("sbp2", "seção 31, cap. 13, Trauma cranioencefálico, tabela 1", 1198) }, { rotulo: "2%", mgPorMl: 20, fonte: f("sbp2", "seção 31, cap. 13, Trauma cranioencefálico, tabela 1", 1198) }] },
  { id: "bupivacaina", nome: "Bupivacaína", sem: 2, com: 3, duracao: "3 a 6 horas", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1171), concentracoes: [{ rotulo: "0,5%", mgPorMl: 5, fonte: f("usp", "cap. 19, Escorpionismo e araneísmo", 355) }] },
  { id: "ropivacaina", nome: "Ropivacaína", sem: 2, com: 3, duracao: "3 a 6 horas", fonte: f("sbp2", "seção 31, cap. 10, Sedação e analgesia", 1171), concentracoes: [] }
];
