import { describe, it, expect } from "vitest";
import { classificar, investigar, type Doenca, type Achado } from "./investiga";
import { importar } from "../scripts/investiga/publicar.mjs";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const fonte = { obra: "Livro fictício", pagina: 1 };
const nota = { texto: "Texto de teste", fonte };
const achado = (id: string, peso: Achado["peso"]): Achado => ({ id, peso, fonte, porque: "Motivo de teste" });
const banco: Doenca[] = Array.from("ABCDE", (id, i) => ({
  id,
  nome: "Doença de teste " + id,
  grupo: "teste",
  gravidade: i === 2 ? "urgencia" : "ambulatorio",
  naoPerder: i === 0,
  idades: { um: 3, dois: 0, tres: 1, quatro: 1, cinco: 1, seis: 1, sete: 1, oito: 1 },
  fonteIdade: fonte,
  achados: [
    achado("a", "marca"),
    achado("b", "comum"),
    achado("c", "possivel"),
    achado("d", "contra"),
    achado("e", "contra"),
    achado("p" + i, "marca"),
    achado("ancestralidade-x", "comum"),
  ],
  exigeUmDe: i === 4 ? ["b"] : [],
  alarmes: [nota],
  comoConfirmar: [nota],
  primeiroPasso: nota,
  naoConfundir: [],
}));
describe("Gigi Investiga", () => {
  it("pede mais, sem contar repetições nem dúvidas", () => {
    expect(investigar(banco, ["a", "a"], ["d"], ["b"])).toEqual({
      faltam: 1,
      hipoteses: [],
      alertas: [],
      perguntas: [],
    });
  });
  it("ordena por gravidade e nome, sem depender da ordem de entrada", () => {
    const m = ["um", "a", "b", "c"];
    const r = investigar(banco, m);
    expect(r.hipoteses.map((h) => h.doenca.id)).toEqual(["C", "A", "B", "D", "E"]);
    expect(r.hipoteses[0]).toMatchObject({ pontos: 12, faixa: "combina muito" });
    expect(investigar([...banco].reverse(), m.reverse())).toEqual(r);
    expect(r.perguntas).toEqual(["p0", "p1", "p2", "p3", "p4"]);
    expect(investigar(banco, m, ["p0"], ["p1"]).perguntas).toEqual(["p2", "p3", "p4"]);
  });
  it("aplica idade e pré-requisitos antes dos alertas", () => {
    expect(investigar(banco, ["dois", "a", "b"]).alertas).toHaveLength(0);
    expect(investigar(banco, ["dois", "a", "b"]).hipoteses).toHaveLength(0);
    expect(investigar(banco, ["um", "a", "c"]).hipoteses).toHaveLength(4);
    expect(investigar(banco, ["um", "a", "c"]).hipoteses[0].faixa).toBe("combina");
  });
  it("salva o alerta mesmo com saldo negativo e não usa a idade para salvar a lista", () => {
    const r = investigar(banco, ["um", "a", "d", "e"]);
    expect(r.hipoteses).toHaveLength(0);
    expect(r.alertas[0].pontos).toBe(0);
    expect(investigar(banco, ["um", "c", "p0"]).alertas).toHaveLength(1);
    expect(investigar(banco, ["um", "c", "p1"]).alertas).toHaveLength(0);
  });
  it("desconta apenas marca negada e distingue motivos e faltantes", () => {
    const h = classificar(banco, ["b", "c"], ["a", "d", "e"]).hipoteses[0];
    expect(h.pontos).toBe(2);
    expect(h.faixa).toBe("pode ser");
    expect(h.contra.map((x) => x.pontos)).toEqual([-2]);
    expect(h.somou.map((x) => x.pontos)).toEqual([3, 1]);
    expect(h.faltam.map((x) => x.id)).toContain("p2");
  });
  it("valida antes de exportar e remove notas até nas fontes", () => {
    const dir = mkdtempSync(join(tmpdir(), "inv-"));
    try {
      for (const p of ["doencas", "casos", "provas"]) mkdirSync(join(dir, p));
      const gravar = (p: string, x: unknown) => writeFileSync(join(dir, p + ".json"), JSON.stringify(x));
      const grupo = (id: string, ids: string[]) => ({
        id,
        nome: id,
        itens: ids.map((id) => ({ id, rotulo: id })),
      });
      gravar("achados", {
        grupos: [
          grupo("idade", Object.keys(banco[0].idades)),
          grupo("geral", [...new Set(banco.flatMap((d) => d.achados.map((x) => x.id)))]),
        ],
      });
      gravar("provas/temas", {});
      gravar("biblioteca-tep", []);
      for (const d of banco)
        gravar("doencas/" + d.id, {
          ...d,
          segundaLeitura: "privado",
          termosNovos: ["privado"],
          fonteIdade: { ...fonte, nota: "privado" },
        });
      gravar("casos/teste", [{ esperado: "A", marcados: ["a", "b", "um"], obs: "privado" }]);
      expect(JSON.stringify(importar(dir, dir))).not.toContain("privado");
      for (const defeito of [
        { idades: {} },
        { fonteIdade: {} },
        { questoes: ["x"] },
        { resumo: "x" },
        { exigeUmDe: ["ancestralidade-x"] },
        { achados: [achado("x", "marca")] },
        { achados: [achado("a", "marca"), achado("a", "contra")] },
        { achados: [achado("ancestralidade-x", "contra")] },
      ]) {
        gravar("doencas/A", { ...banco[0], ...defeito });
        expect(() => importar(dir, dir)).toThrow();
      }
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});
