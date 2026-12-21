import { describe, expect, it } from "vitest";
import { crescimento } from "./crescimento.js";

const [peso, estatura, imc] = crescimento;
const masculino = { sexo: "masculino", idade: 0 };

describe("Crescimento pela OMS", () => {
  // L, M e S das tabelas diárias no dia 487 (16 meses) e mensais no último mês.
  it.each([
    [peso, "masculino", 16, 0.0343, 10.5228, 0.11041],
    [peso, "feminino", 16, -0.2478, 9.8124, 0.12303],
    [estatura, "masculino", 16, 1, 80.2113, 0.03222],
    [estatura, "feminino", 16, 1, 78.6055, 0.03555],
    [imc, "masculino", 16, -0.5082, 16.3335, 0.07913],
    [imc, "feminino", 16, -0.4623, 15.9017, 0.08693],
    [peso, "masculino", 120, -0.6764, 31.1586, 0.16305],
    [peso, "feminino", 120, -0.5958, 31.8578, 0.17262],
    [estatura, "masculino", 228, 1, 176.5432, 0.04134],
    [estatura, "feminino", 228, 1, 163.1548, 0.04009],
    [imc, "masculino", 228, -0.8419, 22.1883, 0.12948],
    [imc, "feminino", 228, -0.7496, 21.4269, 0.14441]
  ] as const)("mediana de $0.nome, sexo $1, idade $2 meses", (f, sexo, idade, _l, m, _s) => {
    expect(f.revisao).toBe("pendente");
    const r = f.calcular({ sexo, idade, [f.entradas[2].id]: m });
    expect(r.linhas.map(l => l.valor)).toEqual(["0,00", "50"]);
    expect(r.interpretacao).toMatch(/adequad|Eutrofia/);
  });

  // wfa-boys-0-5, dia 0. Z = ((peso / 3,3464)^0,3487 - 1) / (0,3487 × 0,14602).
  // 4 kg dão 1,260619 e 2,8 kg dão -1,183661.
  it.each([[4, "1,26", "89,6"], [2.8, "-1,18", "11,9"]] as const)(
    "confere LMS ao nascer com %s kg", (valor, z, percentil) => {
      const r = peso.calcular({ ...masculino, peso: valor });
      expect(r.linhas.map(l => l.valor)).toEqual([z, percentil]);
    }
  );

  // Acima de +3, a medida para Z 3,10 é M(+3) + 0,1 × (M(+3) - M(+2)).
  it.each([
    [0, 14.77287, "1,00", "Eutrofia"],
    [0, 16.3263, "2,00", "Risco de sobrepeso"],
    [0, 18.1, "3,00", "Sobrepeso"],
    [0, 18.27734, "3,10", "Obesidade"],
    [61, 16.6451, "1,00", "Eutrofia"],
    [61, 18.25888, "2,00", "Sobrepeso"],
    [61, 19.1711, "2,50", "Obesidade"],
    [61, 20.16562, "3,00", "Obesidade"],
    [61, 20.35630, "3,10", "Obesidade grave"]
  ] as const)("aos %i meses, IMC %s e Z %s", (idade, valor, z, classe) => {
    const r = imc.calcular({ ...masculino, idade, imc: valor });
    expect(r.linhas[0].valor).toBe(z);
    expect(r.interpretacao).toBe(classe);
  });

  it("mantém o padrão de 2006 no último dia da tabela", () => {
    expect(imc.calcular({ ...masculino, idade: 1856 / 30.4375, imc: 15.184 }).linhas[0].valor).toBe("0,00");
  });
  it("inclui Z igual a +2 no peso adequado", () => {
    expect(peso.calcular({ ...masculino, idade: 61, peso: 24.16545 }).interpretacao).toBe("Peso adequado para a idade");
  });
  it("pede conferência de peso além de três desvios", () => {
    expect(peso.calcular({ ...masculino, peso: 6 }).avisos).toHaveLength(1);
  });
  it("explica o limite de dez anos", () => {
    expect(peso.calcular({ ...masculino, idade: 120.01, peso: 30 }).erros.idade).toContain("10 anos");
  });
  it.each([
    [estatura, { ...masculino, idade: 229, estatura: 170 }, "idade"],
    [imc, { ...masculino, idade: 229, imc: 20 }, "idade"],
    [peso, { ...masculino, idade: -1, peso: 3 }, "idade"],
    [peso, { ...masculino, idade: "", peso: 3 }, "idade"],
    [peso, { ...masculino, sexo: "", peso: 3 }, "sexo"],
    [peso, { ...masculino, peso: "" }, "peso"],
    [peso, { ...masculino, peso: 3000 }, "peso"],
    [estatura, { ...masculino, estatura: 0.5 }, "estatura"],
    [imc, { ...masculino, imc: -1 }, "imc"],
    [imc, { ...masculino, imc: Infinity }, "imc"]
  ] as const)("rejeita entrada inválida %#", (f, valores, campo) => {
    const r = f.calcular(valores);
    expect(r.ok).toBe(false);
    expect(r.erros[campo]).toBeTruthy();
    expect(r.linhas).toEqual([]);
  });
});
