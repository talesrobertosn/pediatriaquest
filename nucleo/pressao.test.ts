import { expect, it } from "vitest";
import { calculateBp } from "../terceiros/pedi-bp/src/calculator.js";
import { pressao } from "./pressao.js";
import { ferramentaPorId } from "./registro.js";
import { numero } from "./tipos.js";

const base = { sexo: "masculino", idade: 155, estatura: 180, sistolica: 100, diastolica: 65 };

it.each([[55, 95], [95, 95]])("bloqueia a pressão %i/%i antes do cálculo", (sistolica, diastolica) => {
  const r = pressao.calcular({ ...base, sistolica, diastolica });
  expect(r.ok).toBe(false);
  expect(r.erros.diastolica).toContain("sistólica");
  expect(r.linhas).toEqual([]);
});

it("registra a ferramenta e exige todos os dados", () => {
  expect(ferramentaPorId("pressao")).toBe(pressao);
  for (const { id } of pressao.entradas) {
    expect(pressao.calcular({ ...base, [id]: undefined }).erros).toHaveProperty(id);
  }
});

it.each([
  [12, 75, "feminino"], [23.5, 85, "masculino"], [24, 87, "feminino"],
  [144, 150, "masculino"], [155, 180, "masculino"], [165, 160, "feminino"], [204, 175, "masculino"]
] as const)("confere os dois percentis com AAP 2017 forçada aos %i meses", async (idade, estatura, sexo) => {
  const referencia = await calculateBp({
    sex: sexo === "masculino" ? "male" : "female", ageMonths: idade, heightCm: estatura,
    systolic: base.sistolica, diastolic: base.diastolica, source: "aap2017"
  });
  const r = pressao.calcular({ ...base, idade, estatura, sexo });
  expect(r.linhas.map(l => l.valor)).toEqual([numero(referencia.systolic!.percentile), numero(referencia.diastolic!.percentile)]);
});

it.each([{ idade: 11 }, { idade: 205 }, { estatura: 0 }, { sistolica: Infinity }, { diastolica: -1 }])(
  "rejeita medida inválida ou idade sem referência %o", dados => expect(pressao.calcular({ ...base, ...dados }).ok).toBe(false)
);

it.each([
  [155, 119, 65, "Normal"], [155, 120, 65, "PA Elevada"],
  [155, 130, 65, "HAS Estágio 1"], [155, 140, 65, "HAS Estágio 2"],
  [155, 100, 80, "HAS Estágio 1"], [155, 100, 90, "HAS Estágio 2"],
  [24, 110, 60, "HAS Estágio 1"], [24, 120, 60, "HAS Estágio 2"],
  [156, 119, 79, "Normal"], [156, 129, 79, "PA Elevada"],
  [156, 130, 79, "HAS Estágio 1"], [156, 120, 80, "HAS Estágio 1"],
  [156, 139, 90, "HAS Estágio 2"], [156, 140, 79, "HAS Estágio 2"]
] as const)("aplica a tabela 3 aos %i meses com %i/%i", (idade, sistolica, diastolica, categoria) => {
  expect(pressao.calcular({ ...base, idade, estatura: idade === 24 ? 87 : 180, sistolica, diastolica }).interpretacao).toBe(categoria);
});
