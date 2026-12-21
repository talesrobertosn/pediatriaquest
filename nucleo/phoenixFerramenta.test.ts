import { expect, it } from "vitest";
import { phoenixFerramenta as ferramenta } from "./phoenixFerramenta.js";
import { ferramentaPorId } from "./registro.js";

const base = { idadeMeses: 36, infeccaoSuspeita: true };

it("registra o Phoenix com apenas duas entradas obrigatórias", () => {
  expect(ferramentaPorId("phoenix")).toBe(ferramenta);
  expect(ferramenta.entradas.filter(e => !e.opcional).map(e => e.id)).toEqual(["infeccaoSuspeita", "idadeMeses"]);
  expect(ferramenta.calcular({}).erros).toHaveProperty("idadeMeses");
  expect(ferramenta.calcular({ idadeMeses: 0 }).erros).toHaveProperty("infeccaoSuspeita");
  const r = ferramenta.calcular({ ...base, idadeMeses: 0 });
  expect(r.linhas.map(l => l.valor)).toEqual(["0", "0", "0", "0", "0"]);
  expect(r.avisos.join(" ")).toContain("zero ponto");
  expect(r.interpretacao).toBe("Critérios não preenchidos");
});

it("reproduz a primeira vinheta de clinical_vignettes.R", () => {
  const r = ferramenta.calcular({ ...base, numeroVasoativos: "1", pressaoMediaMmHg: (67 + 2 * 32) / 3,
    plaquetasMilPorMicrolitro: 95, glasgow: 14 });
  expect(r.linhas.map(l => l.valor)).toEqual(["0", "2", "1", "0", "3"]);
  expect(r.interpretacao).toBe("Critérios de choque séptico preenchidos");
});

it("usa os seis anos descritos na segunda vinheta de clinical_vignettes.R", () => {
  const r = ferramenta.calcular({ ...base, idadeMeses: 72, glasgow: 8, pressaoMediaMmHg: 52,
    suporte: "invasiva", relacaoSpO2FiO2: 92 / 0.45, plaquetasMilPorMicrolitro: 120,
    lactatoMmolL: 2.9, inr: 1.7, dimeroDMgLFeu: 4.4, fibrinogenioMgDl: 120 });
  expect(r.linhas.map(l => l.valor)).toEqual(["2", "0", "2", "1", "5"]);
  expect(r.interpretacao).toBe("Critérios de sepse preenchidos");
});

it("distingue zero de ausência e exige suspeita de infecção mesmo com disfunção", () => {
  const r = ferramenta.calcular({ ...base, infeccaoSuspeita: false, suporte: "outro", relacaoPaO2FiO2: 0,
    numeroVasoativos: "2", pupilasFixasBilaterais: true, plaquetasMilPorMicrolitro: 0 });
  expect(r.linhas.map(l => l.valor)).toEqual(["1", "2", "1", "2", "6"]);
  expect(r.interpretacao).toBe("Critérios não preenchidos");
});

it.each([2, 3, 15, 16])("valida Glasgow de %i pontos", glasgow => {
  expect(ferramenta.calcular({ ...base, glasgow }).ok).toBe(glasgow >= 3 && glasgow <= 15);
});

it.each([{ idadeMeses: -1 }, { lactatoMmolL: -1 }, { inr: NaN }, { numeroVasoativos: "3" }])(
  "rejeita entrada inválida %o", dados => expect(ferramenta.calcular({ ...base, ...dados }).ok).toBe(false)
);
