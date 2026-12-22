import { computeZScore, normalCdf } from "../terceiros/pedi-growth/src/calculator.js";
import { lookupLms } from "../terceiros/pedi-growth/src/lms.js";
import type { LmsRow } from "../terceiros/pedi-growth/src/types.js";
import pesoM06 from "../terceiros/pedi-growth/src/data/wfa-boys-0-5.json";
import pesoF06 from "../terceiros/pedi-growth/src/data/wfa-girls-0-5.json";
import pesoM07 from "../terceiros/pedi-growth/src/data/wfa-boys-5-10.json";
import pesoF07 from "../terceiros/pedi-growth/src/data/wfa-girls-5-10.json";
import alturaM06 from "../terceiros/pedi-growth/src/data/lhfa-boys-0-5.json";
import alturaF06 from "../terceiros/pedi-growth/src/data/lhfa-girls-0-5.json";
import alturaM07 from "../terceiros/pedi-growth/src/data/hfa-boys-5-19.json";
import alturaF07 from "../terceiros/pedi-growth/src/data/hfa-girls-5-19.json";
import imcM06 from "../terceiros/pedi-growth/src/data/bfa-boys-0-5.json";
import imcF06 from "../terceiros/pedi-growth/src/data/bfa-girls-0-5.json";
import imcM07 from "../terceiros/pedi-growth/src/data/bfa-boys-5-19.json";
import imcF07 from "../terceiros/pedi-growth/src/data/bfa-girls-5-19.json";
import { AVISO_PADRAO, erro, numero } from "./tipos.js";
import type { Ferramenta, Resultado, Valores } from "./tipos.js";

type Medida = "peso" | "estatura" | "imc";
type Tabelas = Record<"masculino" | "feminino", LmsRow[]>;
interface Indicador {
  medida: Medida;
  rotulo: string;
  unidade: string;
  idOriginal: string;
  padrao: Tabelas;
  referencia: Tabelas;
  faixa?: [number, number];
}

// Cortes SISVAN/OMS descritos em classify.ts, com limites superiores inclusivos
// conforme a auditoria, seção 3.5. O motor funde as duas faixas de obesidade.
function classificar(medida: Medida, z: number, referencia2007: boolean): string {
  if (medida === "peso") {
    if (z < -3) return "Peso muito baixo para a idade";
    if (z < -2) return "Peso baixo para a idade";
    return z <= 2 ? "Peso adequado para a idade" : "Peso elevado para a idade";
  }
  if (medida === "estatura") {
    if (z < -3) return "Estatura muito baixa para a idade";
    return z < -2 ? "Estatura baixa para a idade" : "Estatura adequada para a idade";
  }
  if (z < -3) return "Magreza acentuada";
  if (z < -2) return "Magreza";
  if (z <= 1) return "Eutrofia";
  if (z <= 2) return referencia2007 ? "Sobrepeso" : "Risco de sobrepeso";
  if (z <= 3) return referencia2007 ? "Obesidade" : "Sobrepeso";
  return referencia2007 ? "Obesidade grave" : "Obesidade";
}

export function referenciaOms(medida: Medida, sexo: keyof Tabelas, idade: number) {
  const { padrao, referencia } = indicadores.find(i => i.medida === medida)!;
  const indice = idade >= 61 ? idade : Math.min(1856, Math.round(idade * 30.4375));
  return lookupLms((idade >= 61 ? referencia : padrao)[sexo], indice);
}

function ferramenta({ medida, rotulo, unidade, idOriginal, faixa }: Indicador): Ferramenta {
  const max = medida === "peso" ? 120 : 228;
  return {
    id: medida + "-para-idade",
    nome: rotulo + " para a idade",
    grupo: "Crescimento",
    publico: `Do nascimento aos ${max / 12} anos`,
    descricao: "Escore Z, percentil e classificação por sexo e idade.",
    metodo: "Método LMS da OMS. Padrão de 2006 até o fim do mês 60 e referência de 2007 a partir de 61 meses.",
    cuidado: AVISO_PADRAO,
    revisao: "pendente",
    origem: {
      projeto: "iurileao-hub/pedi-growth", pasta: "terceiros/pedi-growth",
      licenca: "MIT para o código. Tabelas da OMS conforme NOTICE.md.", idOriginal
    },
    entradas: [
      { id: "sexo", tipo: "escolha", rotulo: "Sexo", opcoes: [
        { id: "masculino", rotulo: "Masculino" }, { id: "feminino", rotulo: "Feminino" }
      ] },
      { id: "idade", tipo: "numero", rotulo: "Idade", unidade: "meses", min: 0, max },
      { id: medida, tipo: "numero", rotulo, unidade,
        ...(faixa && { min: faixa[0], max: faixa[1] }),
        ...(medida === "estatura" && { ajuda: "Antes de 2 anos, meça deitado. A partir de 2 anos, meça em pé." })
      }
    ],
    calcular(valores: Valores): Resultado {
      const { sexo, idade } = valores;
      const valor = valores[medida];
      if (sexo !== "masculino" && sexo !== "feminino") return erro({ sexo: "Escolha o sexo." });
      if (typeof idade !== "number" || !Number.isFinite(idade) || idade < 0 || idade > max) {
        return erro({ idade: `A OMS fornece ${rotulo.toLowerCase()} para a idade de 0 a ${max} meses (${max / 12} anos).` });
      }
      if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
        return erro({ [medida]: `Informe um valor positivo em ${unidade}.` });
      }
      if (faixa && (valor < faixa[0] || valor > faixa[1])) {
        return erro({ [medida]: `Confira a medida. A faixa aceita é de ${numero(faixa[0])} a ${faixa[1]} ${unidade}.` });
      }

      // Ferramenta é síncrona. Usamos as tabelas diretamente com a conversão de lms.ts.
      // A tabela diária termina no dia 1856. A mensal começa no mês 61.
      const referencia2007 = idade >= 61;
      const lms = referenciaOms(medida, sexo, idade);
      if (!lms) return erro({ idade: "Idade sem referência na tabela da OMS." });
      const z = computeZScore(valor, lms);
      if (!Number.isFinite(z)) return erro({ [medida]: "Confira a medida e a unidade." });
      const [inteira, decimal = ""] = numero(z, 2).split(",");
      return {
        ok: true, erros: {},
        linhas: [
          { rotulo: "Escore Z", valor: inteira + "," + decimal.padEnd(2, "0") },
          { rotulo: "Percentil", valor: numero(normalCdf(z) * 100, 1) }
        ],
        interpretacao: classificar(medida, z, referencia2007),
        avisos: medida === "peso" && Math.abs(z) > 3 ? ["Confirme o peso e a idade informados."] : []
      };
    }
  };
}

// Faixas de entrada provisórias de ideias/brainstorm/06-calculadoras-e-escalas.md, item 4.
const indicadores: Indicador[] = [
  {
    medida: "peso", rotulo: "Peso", unidade: "kg", idOriginal: "weight-for-age", faixa: [0.3, 150],
    padrao: { masculino: pesoM06, feminino: pesoF06 },
    referencia: { masculino: pesoM07, feminino: pesoF07 }
  },
  {
    medida: "estatura", rotulo: "Comprimento ou estatura", unidade: "cm", idOriginal: "length-height-for-age",
    faixa: [25, 210], padrao: { masculino: alturaM06, feminino: alturaF06 },
    referencia: { masculino: alturaM07, feminino: alturaF07 }
  },
  {
    medida: "imc", rotulo: "IMC", unidade: "kg/m²", idOriginal: "bmi-for-age",
    padrao: { masculino: imcM06, feminino: imcF06 },
    referencia: { masculino: imcM07, feminino: imcF07 }
  }
];

export const crescimento: Ferramenta[] = indicadores.map(ferramenta);
