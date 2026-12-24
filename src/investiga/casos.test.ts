import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import type { Caso, Doenca, Grupo } from "../../nucleo/investiga";
import { alternativas, casoDoDia, codigoDoCaso, sortearCaso } from "./casos";
import { filtrarAchados } from "./Pistas";

const json = (n: string) => JSON.parse(readFileSync("public/investiga/" + n + ".json", "utf8"));
const casos: Caso[] = json("casos"), doencas: Doenca[] = json("doencas"), grupos: Grupo[] = json("achados").grupos;

test("todo caso oferece cinco hipóteses e a resposta está entre elas", () => {
  for (const c of casos) {
    const ids = alternativas(c, doencas).map((d) => d.id);
    expect(ids).toHaveLength(5);
    expect(ids).toContain(c.esperado);
  }
});
test("o código guardado no navegador do aluno não mudou", () => {
  expect(codigoDoCaso({ esperado: "x", marcados: ["ab", "abc"] })).toBe("x#65");
});
test("o caso do dia muda à meia-noite e fica dentro da lista", () => {
  const manha = casoDoDia(casos.length, new Date(2026, 11, 24, 0, 5));
  expect(casoDoDia(casos.length, new Date(2026, 11, 24, 23, 55))).toBe(manha);
  expect(casoDoDia(casos.length, new Date(2026, 11, 25, 0, 5))).not.toBe(manha);
  expect(casos[manha]).toBeDefined();
});
test("o sorteio respeita a idade, evita o caso aberto e prefere os não resolvidos", () => {
  const idade = "adolescente";
  const doGrupo = casos.map((_, i) => i).filter((i) => casos[i].marcados.includes(idade));
  const [falta, aberto, ...feitos] = doGrupo;
  const album = feitos.map((i) => codigoDoCaso(casos[i]));
  expect(sortearCaso(casos, aberto, idade, album, () => 0.99)).toBe(falta);
  const tudo = doGrupo.map((i) => codigoDoCaso(casos[i]));
  expect(doGrupo).toContain(sortearCaso(casos, aberto, idade, tudo, () => 0));
  expect(sortearCaso(casos, aberto, idade, tudo, () => 0)).not.toBe(aberto);
});
test("a busca aceita o nome da queixa, várias palavras e texto sem acento", () => {
  const ids = (t: string) => filtrarAchados(grupos, t).map((a) => a.id);
  expect(ids("falta de ar")).toContain("esforco-para-respirar");
  expect(ids("ictericia 24")).toHaveLength(1);
  expect(ids("zzz")).toEqual([]);
  expect(filtrarAchados(grupos, "a").some((a) => a.id.includes("ancestralidade"))).toBe(false);
});
