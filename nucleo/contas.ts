// Contas em português, calculadas pelo motor copiado do pediatric-calculators (terceiros/pediatric-calculators).
// Aqui só há tradução e apresentação: fórmulas, limites e faixas aceitas são os do motor original.

import { calculatorById } from "../terceiros/pediatric-calculators/lib/catalog";
import { evaluate } from "../terceiros/pediatric-calculators/lib/engine";
import { AVISO_PADRAO, erro, numero } from "./tipos.js";
import type { Entrada, Ferramenta, Resultado, Valores } from "./tipos.js";

interface DefConta {
  id: string;
  idOriginal: string;
  nome: string;
  grupo: string;
  publico: string;
  descricao: string;
  metodo: string;
  cuidado: string;
  /** Rótulo e ajuda de cada campo do motor, pela chave original. */
  campos: Record<string, { rotulo: string; ajuda?: string }>;
  /** Rótulo de cada linha de resultado, na ordem do motor. */
  linhas: string[];
}

const unidades: Record<string, string> = {
  kg: "kg",
  cm: "cm",
  days: "dias",
  years: "anos",
  "%": "%",
  "mL/hour": "mL/h",
  "mL/day": "mL/dia",
  "mg/kg/min": "mg/kg/min",
  "g/day": "g/dia",
  "m²": "m²",
  "kg/m²": "kg/m²"
};

const unidade = (u: string): string => {
  const t = unidades[u];
  if (t === undefined) throw new Error("Unidade sem tradução: " + u);
  return t;
};

const conta = (def: DefConta): Ferramenta => {
  const original = calculatorById.get(def.idOriginal);
  if (!original) throw new Error("Conta não encontrada no motor: " + def.idOriginal);
  const entradas: Entrada[] = original.fields.map((f) => {
    const t = def.campos[f.key];
    if (!t) throw new Error("Campo sem tradução: " + def.idOriginal + "." + f.key);
    return {
      id: f.key,
      rotulo: t.rotulo,
      tipo: "numero",
      unidade: unidade(f.unit),
      min: f.min,
      max: f.max,
      ...(f.integer ? { inteiro: true } : {}),
      ...(t.ajuda ? { ajuda: t.ajuda } : {})
    };
  });
  return {
    id: def.id,
    nome: def.nome,
    grupo: def.grupo,
    publico: def.publico,
    descricao: def.descricao,
    entradas,
    metodo: def.metodo,
    cuidado: def.cuidado,
    origem: { projeto: "ssk185-ux/pediatric-calculators", pasta: "terceiros/pediatric-calculators", licenca: "MIT", idOriginal: def.idOriginal },
    revisao: "pendente",
    calcular: (valores: Valores): Resultado => {
      const erros: Record<string, string> = {};
      const numeros: Record<string, number> = {};
      for (const e of entradas) {
        const v = valores[e.id];
        if (typeof v !== "number" || !Number.isFinite(v)) erros[e.id] = "Preencha este campo com um número.";
        else if (e.inteiro && !Number.isInteger(v)) erros[e.id] = "Use um número inteiro.";
        else if (v < (e.min as number) || v > (e.max as number)) erros[e.id] = `Fora da faixa aceita: ${numero(e.min as number)} a ${numero(e.max as number)} ${e.unidade}.`;
        else numeros[e.id] = v;
      }
      if (Object.keys(erros).length) return erro(erros);
      const r = evaluate(original, numeros);
      if (!r.output) return erro({ geral: "Não foi possível calcular com estes valores." });
      if (r.output.results.length !== def.linhas.length) return erro({ geral: "Resultado sem tradução." });
      return {
        ok: true,
        erros: {},
        linhas: r.output.results.map((linha, i) => ({
          rotulo: def.linhas[i] as string,
          valor: typeof linha.value === "number" ? numero(linha.value, linha.digits ?? 2) : String(linha.value),
          unidade: unidade(linha.unit)
        })),
        avisos: [AVISO_PADRAO]
      };
    }
  };
};

const peso = { rotulo: "Peso" };

export const hidratacaoManutencao = conta({
  id: "hidratacao-manutencao",
  idOriginal: "maintenance-fluids",
  nome: "Hidratação de manutenção (Holliday-Segar)",
  grupo: "Hidratação e glicose",
  publico: "Criança fora do período neonatal",
  descricao: "Volume de manutenção pelo método diário (100-50-20) e pelo método por hora (4-2-1).",
  metodo: "Por dia: 100 mL/kg nos primeiros 10 kg, 50 mL/kg nos 10 kg seguintes e 20 mL/kg acima de 20 kg, com teto de 2.400 mL/dia. Por hora: 4, 2 e 1 mL/kg nas mesmas faixas, com teto de 100 mL/h. A porcentagem informada é aplicada a cada método.",
  cuidado: "Não vale para recém-nascido nem prematuro, cetoacidose diabética, queimadura ou reanimação. É estimativa inicial: ajustar pela doença, pelo estado de hidratação e pelos eletrólitos. Os dois métodos não dão exatamente o mesmo número.",
  campos: {
    weight: peso,
    ageDays: { rotulo: "Idade", ajuda: "A partir de 29 dias de vida. Para recém-nascido, usar a meta neonatal prescrita." },
    percent: { rotulo: "Fração da manutenção plena", ajuda: "100 para manutenção plena." }
  },
  linhas: ["Método diário, ajustado", "Método diário dividido por 24", "Método 4-2-1, ajustado"]
});

export const taxaInfusaoGlicose = conta({
  id: "taxa-infusao-glicose",
  idOriginal: "glucose-infusion-rate",
  nome: "Taxa de infusão de glicose (TIG)",
  grupo: "Hidratação e glicose",
  publico: "Recém-nascido e criança",
  descricao: "Glicose oferecida por uma solução, a partir da concentração, da vazão e do peso.",
  metodo: "TIG (mg/kg/min) = concentração de glicose (%) × vazão (mL/h) ÷ (6 × peso em kg).",
  cuidado: "Considera uma única fonte de glicose venosa. Somar todas as infusões com glicose para a TIG total. Não escolhe a meta nem o acesso venoso.",
  campos: { weight: peso, concentration: { rotulo: "Concentração de glicose" }, rate: { rotulo: "Vazão" } },
  linhas: ["Taxa de infusão de glicose", "Glicose oferecida"]
});

export const superficieCorporal = conta({
  id: "superficie-corporal",
  idOriginal: "body-surface-area",
  nome: "Superfície corporal (Mosteller)",
  grupo: "Crescimento e nutrição",
  publico: "Recém-nascido e criança",
  descricao: "Superfície corporal pela fórmula de Mosteller.",
  metodo: "Superfície corporal (m²) = raiz quadrada de (altura em cm × peso em kg ÷ 3.600).",
  cuidado: "É estimativa. Usar a fórmula que o protocolo de tratamento pedir. Esta conta não calcula dose.",
  campos: { weight: peso, height: { rotulo: "Comprimento ou altura" } },
  linhas: ["Superfície corporal"]
});

export const imc = conta({
  id: "imc",
  idOriginal: "bmi",
  nome: "Índice de massa corporal (IMC)",
  grupo: "Crescimento e nutrição",
  publico: "Criança e adolescente de 2 a 20 anos",
  descricao: "IMC a partir do peso e da altura.",
  metodo: "IMC (kg/m²) = peso em kg ÷ (altura em metros)².",
  cuidado: "As faixas de adulto não valem para criança. A interpretação pede o escore Z de IMC para idade e sexo.",
  campos: { weight: peso, height: { rotulo: "Altura" }, age: { rotulo: "Idade" } },
  linhas: ["Índice de massa corporal"]
});

export const contas: Ferramenta[] = [hidratacaoManutencao, taxaInfusaoGlicose, superficieCorporal, imc];
