// Escores cuja tabela não está nos livros da biblioteca: Capurro somático, Alvarado e PRAM.
// Itens, pontos e faixas vêm da chave "escoresForaDosLivros" da especificação de 22/12/2026.

import { escolhaComPontos, lerFaixa, pontosDe } from "./escoresLivros.js";
import type { Faixa } from "./escoresLivros.js";
import { origemPropria } from "./livros.js";
import { AVISO_PADRAO, erro } from "./tipos.js";
import type { Entrada, Ferramenta } from "./tipos.js";
import { validar } from "./validar.js";

export const FONTES_ARTIGOS = {
  capurro: { texto: "Ministério da Saúde. Atenção à Saúde do Recém-Nascido, vol. 1, 2ª ed. atualizada, 2014, quadro 11, p. 172", url: "https://bvsms.saude.gov.br/bvs/publicacoes/atencao_saude_recem_nascido_v1.pdf" },
  alvarado: { texto: "Alvarado A. World J Emerg Surg, 2016;11:16", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4845369/" },
  pram: { texto: "Schuh S e cols. JAMA Netw Open, 2021, tabela 1", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC8290299/" }
};

// Capurro somático. Ministério da Saúde, 2014, quadro 11, p. 172, e AIDPI Neonatal, 2014, anexo IV.
const itensCapurro: Entrada[] = [
  escolhaComPontos("orelha", "Forma da orelha", [[0, "Chata, disforme; pavilhão não encurvado"], [8, "Pavilhão parcialmente encurvado na borda superior"], [16, "Pavilhão encurvado em toda a borda superior"], [24, "Pavilhão totalmente encurvado"]]),
  escolhaComPontos("glandula", "Tamanho da glândula mamária", [[0, "Não palpável"], [5, "Palpável, menor que 5 mm"], [10, "Palpável, entre 5 e 10 mm"], [15, "Palpável, maior que 10 mm"]]),
  escolhaComPontos("areola", "Formação da aréola (mamilo)", [[0, "Apenas visível"], [5, "Diâmetro menor que 7,5 mm; aréola lisa e chata"], [10, "Diâmetro maior que 7,5 mm; aréola pontiaguda, borda não elevada"], [15, "Diâmetro maior que 7,5 mm; aréola pontiaguda, borda elevada"]]),
  escolhaComPontos("pele", "Textura da pele", [[0, "Muito fina e gelatinosa"], [5, "Fina e lisa"], [10, "Algo mais grossa; discreta descamação superficial"], [15, "Grossa; marcas superficiais, descamação nas mãos e nos pés"], [20, "Grossa, enrugada, com marcas profundas"]]),
  escolhaComPontos("pregas", "Pregas plantares", [[0, "Sem pregas"], [5, "Marcas mal definidas na metade anterior"], [10, "Marcas bem definidas na metade anterior; sulcos no terço anterior"], [15, "Sulcos na metade anterior"], [20, "Sulcos em mais da metade anterior"]])
];

/** (soma + 204) ÷ 7, em semanas completas e dias. Nunca arredonda a semana para cima. */
export const idadeCapurro = (soma: number): { dias: number; semanas: number; resto: number } => {
  const dias = soma + 204;
  return { dias, semanas: Math.floor(dias / 7), resto: dias % 7 };
};
const contar = (n: number, um: string, varios: string): string => `${n} ${n === 1 ? um : varios}`;

export const capurroSomatico: Ferramenta = {
  id: "capurro-somatico",
  nome: "Capurro somático",
  grupo: "Neonatologia",
  publico: "Recém-nascido de 29 semanas ou mais, quando a data da última menstruação não é conhecida",
  descricao: "Estimativa da idade gestacional por cinco sinais físicos do recém-nascido.",
  entradas: itensCapurro,
  metodo: "Idade gestacional em dias = soma dos pontos + 204. A divisão por 7 dá as semanas completas, e o resto são os dias.",
  cuidado: "É estimativa. O manual AIDPI Neonatal dá margem de erro de uma semana para mais ou para menos.",
  fonteExterna: FONTES_ARTIGOS.capurro,
  origem: origemPropria("capurro-somatico"),
  revisao: "pendente",
  calcular(valores) {
    const erros = validar(itensCapurro, valores);
    if (Object.keys(erros).length) return erro(erros);
    const soma = itensCapurro.reduce((s, e) => s + pontosDe(e, valores[e.id]), 0);
    const { dias, semanas, resto } = idadeCapurro(soma);
    return {
      ok: true, erros: {},
      linhas: [
        { rotulo: "Idade gestacional estimada", valor: `${contar(semanas, "semana", "semanas")} e ${contar(resto, "dia", "dias")}` },
        { rotulo: "Em dias", valor: String(dias), unidade: "dias" },
        { rotulo: "Soma dos pontos", valor: String(soma), unidade: "de 94" }
      ],
      avisos: [
        "O menor resultado possível é 29 semanas e 1 dia. Abaixo disso, este método não serve: o dos livros é o New Ballard.",
        "São Paulo recomenda avaliar, de preferência, com 12 horas de vida (Manual de Neonatologia, 2018).",
        "A diretriz colombiana de prematuros (2013) recomenda não usar o Capurro ao nascer e preferir o New Ballard.",
        AVISO_PADRAO
      ],
      ...(dias === 257 || dias === 258
        ? { alertas: [`A tabela de dias do AIDPI mostra ${dias} dias como 37 semanas. Aqui vale a divisão por 7: ${semanas} semanas e ${resto} dias.`] }
        : {})
    };
  }
};

// Alvarado. Itens, pontos, cortes e faixas do artigo aberto de 2016, do próprio autor.
const ITENS_ALVARADO: Array<[id: string, rotulo: string, pontos: number]> = [
  ["migracao", "Migração da dor", 1],
  ["anorexia", "Anorexia, ou acetona na urina", 1],
  ["nauseas", "Náuseas ou vômitos", 1],
  ["defesa", "Dor localizada (defesa) no quadrante inferior direito", 2],
  ["descompressao", "Dor à descompressão", 1],
  ["temperatura", "Temperatura oral de 37,3 °C ou mais", 1],
  ["leucocitose", "Leucócitos acima de 10.000/mm³", 2],
  ["desvio", "Desvio à esquerda: segmentados acima de 75% ou bastões acima de 5%", 1]
];
const ALVARADO: Faixa[] = [
  [4, "O autor não dá nome a esta faixa. Pontuação baixa não exclui apendicite."],
  [6, "Compatível com apendicite: observar e reavaliar."],
  [8, "Apendicite provável."],
  [10, "Apendicite muito provável."]
];
const entradasAlvarado: Entrada[] = ITENS_ALVARADO.map(([id, rotulo, p]) => ({ id, rotulo: `${rotulo} (${contar(p, "ponto", "pontos")})`, tipo: "simnao" }));

export const alvarado: Ferramenta = {
  id: "alvarado",
  nome: "Escore de Alvarado (MANTRELS)",
  grupo: "Pronto-socorro",
  publico: "Escore geral de apendicite. Em criança, os livros de pediatria preferem o PAS.",
  descricao: "Oito itens do quadro clínico e do hemograma na suspeita de apendicite, de 0 a 10 pontos.",
  entradas: entradasAlvarado,
  metodo: "Soma dos itens presentes. Faixas do autor: 5 e 6, compatível; 7 e 8, provável; 9 e 10, muito provável. De 0 a 4, sem nome.",
  cuidado: "Os livros de pediatria da biblioteca (Tratado da SBP e SOPERJ) preferem o PAS. Uma revisão de 2011 achou o Alvarado inconsistente em crianças: ele superestima a probabilidade nas faixas intermediária e alta.",
  fonteExterna: FONTES_ARTIGOS.alvarado,
  origem: origemPropria("alvarado"),
  revisao: "pendente",
  calcular(valores) {
    const erros = validar(entradasAlvarado, valores);
    if (Object.keys(erros).length) return erro(erros);
    const presentes = ITENS_ALVARADO.filter(([id]) => valores[id] === true);
    const total = presentes.reduce((s, [, , p]) => s + p, 0);
    return {
      ok: true, erros: {},
      linhas: [{ rotulo: "Total", valor: String(total), unidade: "de 10" }],
      interpretacao: lerFaixa(ALVARADO, total),
      criterios: presentes.map(([, rotulo, p]) => `${rotulo}: ${p}`),
      avisos: [
        ...(total === 3 || total === 4 ? ["Com 3 ou 4 pontos, o autor orienta observar e repetir o escore ou usar o julgamento clínico."] : []),
        "Num estudo brasileiro com 76 crianças e adolescentes (IMIP, 2003), o corte de 7 deixou 15 casos de apendicite de fora, e o de 5 deixou 4.",
        AVISO_PADRAO
      ]
    };
  }
};

// PRAM. Tabela reproduzida em Schuh 2021, Cronin 2012 e SINA 2021. Redação nossa, sem validação da tradução.
const entradasPram: Entrada[] = [
  { id: "anos", rotulo: "Idade", tipo: "numero", unidade: "anos completos", min: 2, max: 17, inteiro: true, ajuda: "O escore foi validado de 2 a 17 anos." },
  escolhaComPontos("supraesternal", "O espaço acima do esterno afunda ao inspirar", [[0, "Não"], [2, "Sim"]]),
  escolhaComPontos("escalenos", "Os músculos escalenos contraem ao inspirar", [[0, "Não"], [2, "Sim"]]),
  { ...escolhaComPontos("entradaDeAr", "Entrada de ar", [[0, "Normal"], [1, "Reduzida só nas bases"], [2, "Reduzida em todo o pulmão"], [3, "Mínima ou ausente"]]), ajuda: "Se os lados forem diferentes, vale o pulmão pior." },
  { ...escolhaComPontos("sibilos", "Sibilos", [[0, "Sem sibilos"], [1, "Só ao expirar"], [2, "Ao inspirar e ao expirar"], [3, "Ouvidos sem estetoscópio, ou tórax silencioso com mínima entrada de ar"]]), ajuda: "Se os lados forem diferentes, vale o pulmão pior." },
  escolhaComPontos("saturacao", "Saturação de O₂", [[0, "95% ou mais"], [1, "92 a 94%"], [2, "Menor que 92%"]])
];
const PRAM_MANTENEDOR: Faixa[] = [[0, "sem nome"], [3, "leve"], [7, "moderada"], [8, "sem faixa"], [12, "grave"]];
const PRAM_JPED: Faixa[] = [[4, "leve"], [8, "moderada"], [12, "grave"]];

export const pram: Ferramenta = {
  id: "pram",
  nome: "Crise de asma: PRAM",
  grupo: "Pronto-socorro",
  publico: "Criança e adolescente de 2 a 17 anos com crise de asma",
  descricao: "Gravidade da crise de asma em cinco itens, de 0 a 12 pontos.",
  entradas: entradasPram,
  metodo: "Soma dos cinco itens. A idade só confere se a criança está na faixa em que o escore foi validado.",
  cuidado: "As fontes discordam nas faixas de gravidade, por isso duas leituras aparecem lado a lado. A tradução dos itens é nossa e não foi validada.",
  fonteExterna: FONTES_ARTIGOS.pram,
  origem: origemPropria("pram"),
  revisao: "pendente",
  calcular(valores) {
    const erros = validar(entradasPram, valores);
    if (Object.keys(erros).length) return erro(erros);
    const itens = entradasPram.filter((e) => e.opcoes);
    const total = itens.reduce((s, e) => s + pontosDe(e, valores[e.id]), 0);
    const [a, b] = [lerFaixa(PRAM_MANTENEDOR, total), lerFaixa(PRAM_JPED, total)];
    const alertas = a === b ? [] : [`Com ${total} pontos, as duas leituras são diferentes. Falta a pediatra escolher a faixa.`];
    if (total === 8) alertas.push("Outras duas fontes (JAMA Netw Open, 2021, e SINA, 2021) já chamam 8 pontos de grave.");
    return {
      ok: true, erros: {},
      linhas: [
        { rotulo: "Total", valor: String(total), unidade: "de 12" },
        { rotulo: "CHU Sainte-Justine, que mantém o escore", valor: a },
        { rotulo: "Jornal de Pediatria, 2026", valor: b }
      ],
      criterios: itens.map((e) => `${e.rotulo}: ${pontosDe(e, valores[e.id])}`),
      ...(alertas.length ? { alertas } : {}),
      secoes: [{
        titulo: "Faixas em cada fonte",
        lista: [
          "CHU Sainte-Justine: 1 a 3, leve; 4 a 7, moderada; 9 a 12, grave. O 0 e o 8 ficam sem faixa.",
          "Jornal de Pediatria, 2026 (coorte brasileira): 0 a 4, leve; 5 a 8, moderada; 9 a 12, grave.",
          "JAMA Netw Open, 2021, e SINA, 2021: 1 a 3, leve; 4 a 7, moderada; 8 a 12, grave."
        ]
      }],
      avisos: [
        "Mudança de 3 pontos ou mais é clinicamente importante, segundo o CHU Sainte-Justine.",
        "Os cortes de saturação valem ao nível do mar.",
        AVISO_PADRAO
      ]
    };
  }
};
