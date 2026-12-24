import {describe, expect, it} from "vitest";
import {cenaDaPose, repertorio, sortear} from "./repertorio";

describe("gestos dos retratos", () => {
  it("evita repetir e alcança todas as outras opções da mesma cena", () => {
    for (const opcoes of Object.values(repertorio)) {
      for (const anterior of opcoes) {
        const alternativas = [0, 0.9999].map(acaso => sortear(opcoes, anterior, acaso));
        expect(alternativas).toEqual(opcoes.filter(gesto => gesto !== anterior));
      }
    }
  });
  it("guarda os saltos para os troféus e deixa a turma estudar ou dormir em paz", () => {
    for (const quem of ["gigi", "pepe", "tata"]) {
      expect(cenaDaPose("estudando", quem)).toBe("leitura");
      expect(cenaDaPose("soneca", quem)).toBe("descanso");
      expect(cenaDaPose("trofeu", quem)).toBe("alegria");
    }
    for (const cena of [repertorio.leitura, repertorio.descanso]) {
      expect(cena).not.toContain("festa");
      expect(cena).not.toContain("risada");
    }
  });
});
