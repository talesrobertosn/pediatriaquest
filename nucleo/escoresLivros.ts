// Escores com itens, pontos e faixas transcritos da especificação de 22/12/2026: PAS, NIH e Wood modificada.

import { origemPropria } from "./livros.js";
import { AVISO_PADRAO, erro, numero } from "./tipos.js";
import type { Entrada, Ferramenta, Linha, Secao } from "./tipos.js";
import { validar } from "./validar.js";

export type Faixa = [ate: number, rotulo: string];
export const lerFaixa = (faixas: Faixa[], total: number): string => faixas.find(([ate]) => total <= ate)![1];
export const escolhaComPontos = (id: string, rotulo: string, opcoes: Array<[pontos: number, rotulo: string]>): Entrada =>
  ({ id, rotulo, tipo: "escolha", opcoes: opcoes.map(([pontos, r]) => ({ id: "p" + pontos, rotulo: r, pontos })) });
const escolha = (id: string, rotulo: string, rotulos: string[], inicio: number): Entrada =>
  escolhaComPontos(id, rotulo, rotulos.map((r, i) => [i + inicio, r]));
export const pontosDe = (e: Entrada, v: unknown): number => e.opcoes!.find((o) => o.id === v)!.pontos!;

// PAS. Tratado v. 1, p. 228 e 229; SOPERJ, p. 257.
const ITENS_PAS: Array<[id: string, rotulo: string, pontos: number, ajuda?: string]> = [
  ["vomitos", "Náuseas ou vômitos", 1],
  ["anorexia", "Anorexia", 1],
  ["febre", "Febre", 1, "A SOPERJ usa acima de 38 °C. O Tratado não dá corte."],
  ["migracao", "Migração da dor para a fossa ilíaca direita", 1],
  ["sensibilidade", "Sensibilidade na fossa ilíaca direita", 2],
  ["percussao", "Dor na fossa ilíaca direita ao tossir, à percussão ou ao pular", 2],
  ["leucocitose", "Leucócitos acima de 10.000/mm³", 1],
  ["neutrofilia", "Neutrófilos acima de 7.500/mm³", 1]
];
const PAS_TRATADO: Faixa[] = [[3, "negativo"], [7, "necessária investigação"], [10, "sugestivo de apendicite aguda"]];
const PAS_SOPERJ: Faixa[] = [
  [2, "risco baixo (pode ter alta com orientação de retorno)"],
  [6, "risco moderado (imagem, cirurgião ou observação)"],
  [10, "risco alto (avaliação com cirurgião, imagem de urgência ou as duas)"]
];
const entradasPas: Entrada[] = ITENS_PAS.map(([id, rotulo, pontos, ajuda]) => ({
  id, rotulo: `${rotulo} (${pontos} ${pontos === 1 ? "ponto" : "pontos"})`, tipo: "simnao", ...(ajuda ? { ajuda } : {})
}));

export const pas: Ferramenta = {
  id: "pas",
  nome: "PAS, escore pediátrico de apendicite",
  grupo: "Pronto-socorro",
  publico: "Criança e adolescente com dor abdominal e suspeita de apendicite",
  descricao: "Oito itens do quadro clínico e do hemograma, de 0 a 10 pontos.",
  entradas: entradasPas,
  metodo: "Soma dos itens presentes. Tratado 2025: 0 a 3, 4 a 7 e 8 a 10. SOPERJ 2023: 0 a 2, 3 a 6 e 7 a 10.",
  cuidado: "O escore não inclui ultrassonografia, e um exame negativo não exclui apendicite. Com suspeita clínica, a orientação é internar e reavaliar em algumas horas.",
  origem: origemPropria("pas"),
  revisao: "pendente",
  calcular(valores) {
    const erros = validar(entradasPas, valores);
    if (Object.keys(erros).length) return erro(erros);
    const presentes = ITENS_PAS.filter(([id]) => valores[id] === true);
    const total = presentes.reduce((s, [, , p]) => s + p, 0);
    const divergem = total === 3 || total === 7;
    return {
      ok: true, erros: {},
      linhas: [{ rotulo: "Total", valor: String(total), unidade: "de 10" }],
      interpretacao: `Tratado 2025: ${lerFaixa(PAS_TRATADO, total)}. SOPERJ 2023: ${lerFaixa(PAS_SOPERJ, total)}.`,
      criterios: presentes.map(([, rotulo, p]) => `${rotulo}: ${p}`),
      ...(divergem ? { alertas: [`Com ${total} pontos, os dois livros dão leituras diferentes. As duas aparecem aqui, e a escolha está com a pediatra.`] } : {}),
      secoes: [{
        titulo: "Leitura em cada livro",
        lista: [
          "Tratado SBP 2025, v. 1, p. 229: 0 a 3, negativo; 4 a 7, necessária investigação; 8 a 10, sugestivo de apendicite aguda.",
          "SOPERJ 2023, p. 257: 0 a 2, risco baixo; 3 a 6, risco moderado; 7 a 10, risco alto."
        ]
      }],
      avisos: ["A tomografia é exceção na apendicite aguda. Tratado SBP 2025, v. 1, p. 230.", AVISO_PADRAO]
    };
  }
};

// NIH. Tratado v. 2, p. 1123.
const FR_NIH: Array<[idadeAte: number, rotulo: string, umAte: number, doisAte: number]> = [
  [3, "2 a 3 anos", 34, 39], [5, "4 a 5 anos", 30, 35], [12, "6 a 12 anos", 26, 30], [Infinity, "mais de 12 anos", 23, 27]
];
export const pontosFrequencia = (anos: number, fr: number): number => {
  const [, , um, dois] = FR_NIH.find(([ate]) => anos <= ate)!;
  return fr <= um ? 1 : fr <= dois ? 2 : 3;
};
const NIH: Faixa[] = [[7, "leve"], [10, "moderado"], [11, "limite entre moderado e grave"], [15, "grave"]];
const itensNih: Entrada[] = [
  escolha("spo2", "Saturação de O₂", ["Maior que 95% em ar ambiente", "90 a 95% em ar ambiente", "Menor que 90% em ar ambiente ou com O₂ suplementar"], 1),
  escolha("ausculta", "Ausculta", ["Normal ou sibilos no final da expiração", "Sibilos expiratórios", "Sibilos inspiratórios e expiratórios, sons diminuídos ou ambos"], 1),
  { ...escolha("retracao", "Retração", ["Ausente ou intercostal", "Intercostal ou subesternal", "Intercostal, subesternal e supraclavicular"], 1),
    ajuda: "O livro repete \"intercostal\" em 1 e em 2 pontos." },
  escolha("dispneia", "Dispneia", ["Fala em frases, ou murmúrios e balbucios", "Fala em frases parciais ou emite choros curtos", "Fala palavras isoladas ou frases curtas, ou grunhidos"], 1)
];
const entradasNih: Entrada[] = [
  { id: "anos", rotulo: "Idade", tipo: "numero", unidade: "anos completos", min: 2, max: 18, inteiro: true, ajuda: "O quadro do livro começa aos 2 anos." },
  { id: "fr", rotulo: "Frequência respiratória", tipo: "numero", unidade: "por minuto", min: 5, max: 120, inteiro: true },
  ...itensNih,
  { id: "picoFluxo", rotulo: "Pico de fluxo expiratório", tipo: "numero", unidade: "% do previsto", min: 1, max: 150, opcional: true,
    ajuda: "Preencha só se for conhecido e confiável. Nesse caso, ele vale no lugar do escore." }
];

export const asmaNih: Ferramenta = {
  id: "asma-nih",
  nome: "Crise de asma: pontuação do NIH",
  grupo: "Pronto-socorro",
  publico: "Criança e adolescente com crise de asma, a partir de 2 anos",
  descricao: "Gravidade da crise de asma em cinco itens, de 5 a 15 pontos.",
  entradas: entradasNih,
  metodo: "Cinco itens de 1 a 3 pontos. 5 a 7: leve. 8 a 10: moderado. 11: limite. 12 a 15: grave. Pico de fluxo: maior que 70% leve, 50 a 70% moderado, menor que 50% grave.",
  cuidado: "O livro avisa que muitos escores de asma carecem de validação suficiente. Use junto com o exame e a impressão de quem examina.",
  origem: origemPropria("asma-nih"),
  revisao: "pendente",
  calcular(valores) {
    const erros = validar(entradasNih, valores);
    if (Object.keys(erros).length) return erro(erros);
    const fr = valores.fr as number;
    const pontos: Array<[string, number]> = [
      [`Frequência respiratória de ${fr} por minuto`, pontosFrequencia(valores.anos as number, fr)],
      ...itensNih.map((e): [string, number] => [e.rotulo, pontosDe(e, valores[e.id])])
    ];
    const total = pontos.reduce((s, [, p]) => s + p, 0);
    const pf = valores.picoFluxo as number | undefined;
    const linhas: Linha[] = [{ rotulo: "Total", valor: String(total), unidade: "de 15" }];
    let interpretacao = `Pelo escore: ${lerFaixa(NIH, total)}.`;
    if (pf !== undefined) {
      const leitura = pf > 70 ? "leve" : pf >= 50 ? "moderado" : "grave";
      linhas.push({ rotulo: "Pico de fluxo", valor: numero(pf, 1), unidade: "%" });
      interpretacao = `Pelo pico de fluxo, que vale no lugar do escore: ${leitura}. ${interpretacao}`;
    }
    const secoes: Secao[] = [{
      titulo: "Faixas da frequência respiratória", fonte: "Tratado SBP 2025, v. 2, p. 1123",
      lista: FR_NIH.map(([, r, um, dois]) => `${r}: até ${um}, 1 ponto; ${um + 1} a ${dois}, 2 pontos; ${dois + 1} ou mais, 3 pontos.`)
    }];
    return {
      ok: true, erros: {}, linhas, interpretacao, secoes,
      criterios: pontos.map(([r, p]) => `${r}: ${p}`),
      ...(total === 11 ? { alertas: ["O livro imprime 8 a 11 como moderado e 11 a 15 como grave: o 11 está nas duas faixas. Aqui ele aparece como limite."] } : {}),
      avisos: [AVISO_PADRAO]
    };
  }
};

// Wood modificada. Tratado v. 2, p. 1123 e 1124.
const WOOD: Faixa[] = [[5, "o livro não nomeia esta faixa"], [7, "insuficiência respiratória"], [10, "falência respiratória"]];
const entradasWood: Entrada[] = [
  { ...escolha("cianose", "Cianose ou PaO₂", ["Sem cianose; PaO₂ maior que 70 em ar ambiente", "Cianose em FiO₂ 21%; PaO₂ menor que 70 em FiO₂ 21%", "Cianose em FiO₂ 40%; PaO₂ menor que 70 em FiO₂ 40% ou mais"], 0),
    ajuda: "O livro não diz onde entra o valor exato de 70." },
  escolha("ruido", "Ruído inspiratório", ["Normal", "Desigual", "Diminuído ou ausente"], 0),
  escolha("musculatura", "Uso de musculatura acessória", ["Sem", "Moderado", "Acentuado"], 0),
  escolha("consciencia", "Nível de consciência", ["Normal", "Deprimido ou agitado", "Coma"], 0),
  escolha("sibilo", "Sibilo expiratório", ["Mínimo", "Moderado", "Acentuado"], 0)
];

export const asmaWood: Ferramenta = {
  id: "asma-wood",
  nome: "Crise de asma: escala de Wood modificada",
  grupo: "Pronto-socorro",
  publico: "Criança com crise de asma. O livro não dá faixa de idade.",
  descricao: "Risco de insuficiência respiratória na crise de asma, de 0 a 10 pontos.",
  entradas: entradasWood,
  metodo: "Cinco itens de 0 a 2 pontos. Maior que 5: insuficiência respiratória. Maior que 7: falência respiratória.",
  cuidado: "Um total de 0 a 5 não quer dizer crise leve: o livro não nomeia essa faixa. Use junto com o exame e a impressão de quem examina.",
  origem: origemPropria("asma-wood"),
  revisao: "pendente",
  calcular(valores) {
    const erros = validar(entradasWood, valores);
    if (Object.keys(erros).length) return erro(erros);
    const total = entradasWood.reduce((s, e) => s + pontosDe(e, valores[e.id]), 0);
    const leitura = lerFaixa(WOOD, total);
    return {
      ok: true, erros: {},
      linhas: [{ rotulo: "Total", valor: String(total), unidade: "de 10" }],
      interpretacao: leitura[0]!.toUpperCase() + leitura.slice(1) + ".",
      avisos: [AVISO_PADRAO]
    };
  }
};
