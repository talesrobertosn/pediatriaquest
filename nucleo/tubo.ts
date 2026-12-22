// Tubo traqueal: calibre, marca no lábio e lâmina. Tabelas e fórmulas da especificação de 22/12/2026.

import { camposIdade, idadeEmMeses } from "./doses.js";
import { origemPropria } from "./livros.js";
import { AVISO_PADRAO, erro, numero } from "./tipos.js";
import type { Ferramenta, Linha, Resultado, Secao, Valores } from "./tipos.js";
import { validar } from "./validar.js";

// Tratado v. 1, p. 829. 34 semanas e 2.000 g caem em duas linhas, como no livro.
export const NEONATAL = [
  { ig: "menos de 28 semanas", peso: "menos de 1.000 g", tubo: "2,5", sonda: "6", lamina: "00", cabeIg: (s: number) => s < 28, cabePeso: (g: number) => g < 1000 },
  { ig: "28 a 34 semanas", peso: "1.000 a 2.000 g", tubo: "3,0", sonda: "6 ou 8", lamina: "0", cabeIg: (s: number) => s >= 28 && s <= 34, cabePeso: (g: number) => g >= 1000 && g <= 2000 },
  { ig: "34 a 38 semanas", peso: "2.000 a 3.000 g", tubo: "3,5", sonda: "8", lamina: "1", cabeIg: (s: number) => s >= 34 && s <= 38, cabePeso: (g: number) => g >= 2000 && g <= 3000 },
  { ig: "mais de 38 semanas", peso: "mais de 3.000 g", tubo: "3,5 ou 4,0", sonda: "8", lamina: "1", cabeIg: (s: number) => s > 38, cabePeso: (g: number) => g > 3000 }
];

// Tratado v. 1, p. 830: última semana de cada faixa e marca no lábio superior, em cm.
const PROFUNDIDADE: Array<[ate: number, cm: number]> = [[24, 5.5], [26, 6], [29, 6.5], [32, 7], [34, 7.5], [37, 8], [40, 8.5], [Infinity, 9]];
export const profundidadeNeonatal = (semanas: number): number => PROFUNDIDADE.find(([ate]) => semanas <= ate)![1];

// USP, p. 245 e 246. "ate" é o último mês completo da faixa.
const USP = [
  { ate: 5, faixa: "0 a 6 meses", peso: "3,5 kg", lamina: "1 reta", tubo: "3,0 a 3,5 sem balonete" },
  { ate: 11, faixa: "6 a 12 meses", peso: "7 kg", lamina: "1 reta ou curva", tubo: "3,5 a 4,0 com ou sem balonete" },
  { ate: 47, faixa: "1 a 3 anos", peso: "10 a 12 kg", lamina: "1 curva", tubo: "4,0 a 4,5 com ou sem balonete" },
  { ate: 95, faixa: "4 a 7 anos", peso: "16 a 18 kg", lamina: "2 curva", tubo: "5,0 a 5,5 sem balonete" },
  { ate: 131, faixa: "8 a 10 anos", peso: "24 a 30 kg", lamina: "2 a 3 curva", tubo: "5,5 a 6,5 com balonete" }
];
export const linhaUsp = (meses: number) => USP.find((l) => meses <= l.ate);

/** Diâmetro interno antes de arredondar. Até 2 anos vem da tabela; acima, da fórmula com os anos completos. */
export const diametro = (meses: number): { com: number; sem: number; daFormula: boolean } => {
  if (meses < 12) return { com: 3, sem: 3.5, daFormula: false };
  if (meses <= 24) return { com: 3.5, sem: 4, daFormula: false };
  const anos = Math.floor(meses / 12);
  return { com: anos / 4 + 3.5, sem: anos / 4 + 4, daFormula: true };
};

/** Fórmula do prematuro: idade gestacional dividida por 10, sem balonete. */
export const diametroPrematuro = (semanas: number): number => semanas / 10;

/** Meio milímetro mais próximo. No empate exato (x,25 e x,75) devolve os dois vizinhos. */
export const calibres = (di: number): number[] => {
  const dobro = di * 2;
  const baixo = Math.floor(dobro);
  const resto = dobro - baixo;
  if (resto === 0.5) return [baixo / 2, (baixo + 1) / 2];
  return [Math.round(dobro) / 2];
};

const mm = (v: number): string => v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const unir = (v: number[], escrever: (n: number) => string): string => v.map(escrever).join(" ou ");
const marca = (di: number): string => unir(calibres(di).map((c) => 3 * c), (n) => numero(n, 1));

const AVISOS = [
  "Tenha à mão um tubo menor e um maior. Confirme sempre a posição do tubo.",
  AVISO_PADRAO
];
const BALONETE = "Mantenha a pressão do balonete abaixo de 20 a 25 cmH2O. Tratado SBP 2025, v. 2, p. 1089.";
const MASCARA: Secao = {
  titulo: "Máscara laríngea",
  texto: "Recomendada para recém-nascido de 34 semanas ou mais e com mais de 2.000 g. Para outras idades, os livros consultados não trazem o tamanho por peso.",
  fonte: "Tratado SBP 2025, v. 1, p. 829"
};

const recemNascido = (valores: Valores): Resultado => {
  const ig = valores.ig as number | undefined;
  const peso = valores.pesoNascer as number | undefined;
  if (ig === undefined && peso === undefined) return erro({ geral: "Informe a idade gestacional, o peso ou os dois." });
  const porIg = ig === undefined ? NEONATAL : NEONATAL.filter((l) => l.cabeIg(ig));
  const porPeso = peso === undefined ? NEONATAL : NEONATAL.filter((l) => l.cabePeso(peso));
  const comuns = porIg.filter((l) => porPeso.includes(l));
  const linhas = comuns.length ? comuns : NEONATAL.filter((l) => porIg.includes(l) || porPeso.includes(l));
  const juntar = (campo: "tubo" | "sonda" | "lamina") => [...new Set(linhas.map((l) => l[campo]))].join(" ou ");

  const avisos: string[] = [];
  if (!comuns.length) avisos.push("A idade gestacional e o peso caem em linhas diferentes da tabela. As duas aparecem abaixo.");
  else if (linhas.length > 1) avisos.push("Este valor está no limite entre duas linhas da tabela do livro. As duas aparecem abaixo. Informar a idade gestacional e o peso ajuda a decidir.");
  if (ig === undefined) avisos.push("A marca no lábio depende da idade gestacional.");

  const saida: Linha[] = [{ rotulo: "Tubo, diâmetro interno", valor: juntar("tubo"), unidade: "mm" }];
  if (ig !== undefined) saida.push({ rotulo: "Marca no lábio superior", valor: numero(profundidadeNeonatal(ig), 1), unidade: "cm" });
  saida.push({ rotulo: "Lâmina reta", valor: juntar("lamina") }, { rotulo: "Sonda traqueal", valor: juntar("sonda"), unidade: "F" });

  const outras = ["Recém-nascido a termo: 3,0 mm sem balonete; com balonete, uso infrequente. Tratado SBP 2025, v. 1, p. 169."];
  if (ig !== undefined && ig < 37) {
    outras.push(`Fórmula do prematuro (idade gestacional ÷ 10, sem balonete): ${mm(diametroPrematuro(ig))} mm. É valor de conta, nem sempre existe como tubo: a tabela vem primeiro. Tratado SBP 2025, v. 1, p. 169.`);
    outras.push("Prematuro, na tabela da USP: lâmina 0 reta e tubo de 2,5 a 3,0 mm sem balonete. USP 2023, p. 245.");
  }
  return {
    ok: true, erros: {}, linhas: saida, avisos: [...avisos, ...AVISOS],
    secoes: [
      { titulo: "Linhas da tabela usadas", fonte: "Tratado SBP 2025, v. 1, p. 829 (material) e p. 830 (profundidade)",
        lista: linhas.map((l) => `${l.ig}, ${l.peso}: tubo ${l.tubo} mm, sonda ${l.sonda} F, lâmina reta ${l.lamina}.`) },
      { titulo: "O que mais os livros trazem", lista: outras },
      MASCARA
    ]
  };
};

const crianca = (valores: Valores): Resultado => {
  const meses = idadeEmMeses(valores, 2);
  if (meses < 1) return erro({ meses: "Com menos de 1 mês, use a opção Recém-nascido." });
  const d = diametro(meses);
  const usp = linhaUsp(meses);
  const linhas: Linha[] = [
    { rotulo: "Tubo com balonete", valor: unir(calibres(d.com), mm), unidade: "mm" },
    { rotulo: "Marca no lábio, com balonete", valor: marca(d.com), unidade: "cm" },
    { rotulo: "Tubo sem balonete", valor: unir(calibres(d.sem), mm), unidade: "mm" },
    { rotulo: "Marca no lábio, sem balonete", valor: marca(d.sem), unidade: "cm" }
  ];
  if (usp) linhas.push({ rotulo: "Lâmina", valor: usp.lamina });

  const conta = d.daFormula
    ? [
        `Com balonete: idade em anos ÷ 4 + 3,5 = ${numero(d.com)} mm.`,
        `Sem balonete: idade em anos ÷ 4 + 4 = ${numero(d.sem)} mm.`,
        "Acima, o valor vai para o meio milímetro mais próximo. No empate, aparecem os dois calibres. Esse arredondamento é proposta nossa, não está no livro."
      ]
    : [`Até 2 anos vale a tabela: ${mm(d.com)} mm com balonete e ${mm(d.sem)} mm sem balonete.`];
  conta.push("Marca no lábio superior: 3 vezes o diâmetro interno. A regra só vale para o tubo ideal da idade.");

  return {
    ok: true, erros: {}, linhas,
    avisos: [
      BALONETE,
      ...(usp ? [] : ["A tabela da USP vai até 10 anos: a lâmina não aparece e o calibre pede conferência."]),
      ...AVISOS
    ],
    secoes: [
      { titulo: "Como a conta foi feita", lista: conta, fonte: "Tratado SBP 2025, v. 1, p. 169; USP 2023, p. 116" },
      ...(usp ? [{ titulo: "Tabela da USP para comparar", texto: `${usp.faixa}, ${usp.peso}: tubo de ${usp.tubo}, lâmina ${usp.lamina}.`, fonte: `USP 2023, p. ${usp.ate === 131 ? 246 : 245}` }] : []),
      { titulo: "Com ou sem balonete",
        texto: "O Tratado 2025 (v. 2, p. 1089) e a USP 2023 (p. 118) preferem o tubo com balonete, por isso ele vem primeiro. O capítulo de cirurgia do mesmo Tratado (v. 2, p. 1730) prefere o tubo sem balonete e reserva o balonete para maiores de 7 anos.",
        fonte: "Tratado SBP 2025, v. 2, p. 1089 e 1730; USP 2023, p. 118" },
      MASCARA
    ]
  };
};

const ehRn = (v: Valores) => v.faixa === "recem-nascido";
const ehCrianca = (v: Valores) => v.faixa === "crianca";
const entradas: Ferramenta["entradas"] = [
  { id: "faixa", rotulo: "Faixa", tipo: "escolha", opcoes: [{ id: "recem-nascido", rotulo: "Recém-nascido" }, { id: "crianca", rotulo: "Criança, a partir de 1 mês" }] },
  { id: "ig", rotulo: "Idade gestacional", tipo: "numero", unidade: "semanas", min: 23, max: 42, inteiro: true, opcional: true, visivel: ehRn, ajuda: "Semanas completas. Necessária para a marca no lábio." },
  { id: "pesoNascer", rotulo: "Peso", tipo: "numero", unidade: "g", min: 400, max: 6000, opcional: true, visivel: ehRn, ajuda: "Informe a idade gestacional, o peso ou os dois." },
  ...camposIdade(2).map((e) => ({ ...e, visivel: (v: Valores) => ehCrianca(v) && (e.visivel?.(v) ?? true) }))
];

export const tuboTraqueal: Ferramenta = {
  id: "tubo-traqueal",
  nome: "Tubo traqueal: calibre, profundidade e lâmina",
  grupo: "Via aérea e sedação",
  publico: "Recém-nascido, criança e adolescente",
  descricao: "Diâmetro do tubo com e sem balonete, marca no lábio e lâmina, por idade, idade gestacional ou peso ao nascer.",
  entradas,
  metodo: "Recém-nascido: tabelas por idade gestacional e peso. De 1 mês a 2 anos: tabela por idade. Acima de 2 anos: idade ÷ 4 + 3,5 com balonete e idade ÷ 4 + 4 sem balonete. Marca no lábio: 3 vezes o diâmetro interno.",
  cuidado: "É ponto de partida para separar o material. A escolha final é de quem intuba, com um tubo menor e um maior à mão.",
  origem: origemPropria("tubo-traqueal"),
  revisao: "pendente",
  calcular(valores) {
    const erros = validar(entradas, valores);
    if (Object.keys(erros).length) return erro(erros);
    return ehRn(valores) ? recemNascido(valores) : crianca(valores);
  }
};
