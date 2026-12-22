import { describe, expect, it } from "vitest";
import { acharAssuntos, questaoPeloEndereco } from "./buscaQuestoes";

describe("busca de questão no menu", () => {
  const existe = (id: string) => ["tep-2019:12", "ped-simulado-puberdade:3"].includes(id);
  it("acha a questão pelo endereço, escrito de vários jeitos", () => {
    for (const t of ["tep-2019:12", "TEP 2019 12", "tep 2019 questão 12", "TEP 2019, nº 12", "tep 2019 012"]) expect(questaoPeloEndereco(t, existe), t).toBe("tep-2019:12");
    expect(questaoPeloEndereco("Ped Simulado Puberdade 3", existe)).toBe("ped-simulado-puberdade:3");
  });
  it("não inventa questão que não existe", () => {
    for (const t of ["tep 2019", "tep 2019 99", "asma", "12", ""]) expect(questaoPeloEndereco(t, existe), t).toBeNull();
  });
  it("acha o assunto pelo começo das palavras", () => {
    const lista = [["Sepse neonatal", "sepse neonatal"], ["Sepse", "sepse"], ["Asma", "asma"]].map(([subtema, w]) => ({ subtema, w: w.split(" ") }));
    expect(acharAssuntos(lista, ["sep"]).map((a) => a.subtema)).toEqual(["Sepse", "Sepse neonatal"]);
    expect(acharAssuntos(lista, ["neo", "sep"]).map((a) => a.subtema)).toEqual(["Sepse neonatal"]);
  });
});
