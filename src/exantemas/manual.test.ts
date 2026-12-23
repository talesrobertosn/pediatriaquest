import { expect, test } from "vitest";
import { readFileSync, mkdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { gerar } from "../../scripts/exantemas/gerar.mjs";
import { endereco, quadro, limites, noDia, opcoes, resultado, type Banco } from "./modelo";
import { PRINCIPAIS, ROTAS_DO_SITE } from "../componentes/portal/rotas";
import { validarPacote } from "../treino/pacote";
const ler = (nome: string) => JSON.parse(readFileSync("public/exantemas/" + nome + ".json", "utf8"));
const banco: Banco = { grupos: ler("achados").grupos, doencas: ler("doencas"), casos: ler("casos") };
const d = banco.doencas.find((d) => d.id === "sarampo")!;
test("geração com uma ficha e 60 fichas isoladas, campos privados e validação", () => {
  const base = mkdtempSync(join(tmpdir(), "manual-"));
  try {
    for (const p of ["doencas", "casos"]) mkdirSync(join(base, p));
    const gravar = (nome: string, dados: unknown) =>
      writeFileSync(join(base, nome + ".json"), JSON.stringify(dados));
    gravar("achados", ler("achados"));
    const fonte = { livro: "sbp1", pagina: 1, trecho: "teste" };
    const criar = (i: number) => ({
      id: "teste-" + i,
      nome: "Teste " + i,
      grupo: d.grupo,
      origem: d.origem,
      gravidade: d.gravidade,
      naoPerder: false,
      idades: d.idades,
      fonteIdade: fonte,
      achados: [{ id: d.achados[0].id, peso: "comum", porque: "teste", fonte }],
      lacunas: [],
      revisao: "teste",
      tempo: null,
      corpo: null,
    });
    gravar("doencas/teste-0", criar(0));
    const um = gerar(base);
    expect(um.doencas).toHaveLength(1);
    expect(um.doencas[0].fonteIdade).toEqual({ obra: "Tratado SBP, 6ª ed., vol. 1", pagina: 1 });
    expect(JSON.stringify(um)).not.toMatch(/"(trecho|lacunas|revisao)":/);
    for (let i = 1; i < 60; i++) gravar("doencas/teste-" + i, criar(i));
    const ds = gerar(base).doencas;
    expect(resultado(ds, [d.achados[0].id]).hipoteses).toHaveLength(60);
    expect(opcoes(ds[0], ds)).toHaveLength(4);
    for (const [campo, valor] of Object.entries({
      tempo: { febre: [3, 1], fonte },
      fonteIdade: {},
      corpo: { passos: [["invalido"]], fonte },
      achados: [{ id: "invalido" }],
      resumo: "invalido",
      questoes: ["invalido"],
    })) {
      gravar("doencas/teste-0", { ...criar(0), [campo]: valor });
      expect(() => gerar(base)).toThrow();
    }
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
test("classificação real em um toque, alertas, exigências e próxima pergunta", () => {
  const c = banco.casos.find((c) => c.esperado === d.id)!;
  const marca = d.achados.find((a) => a.peso === "marca")!.id;
  expect(resultado([d], [marca]).alertas[0].doenca.id).toBe(d.id);
  expect(resultado([{ ...d, exigeUmDe: ["outro"] }], [marca]).hipoteses).toEqual([]);
  const r = resultado(banco.doencas, c.marcados);
  expect(r.hipoteses.slice(0, 3).some((h) => h.doenca.id === d.id)).toBe(true);
  expect(r.perguntas.length).toBeGreaterThan(0);
  for (const c of banco.casos) {
    const certa = banco.doencas.find((d) => d.id === c.esperado)!;
    const op = opcoes(certa, banco.doencas);
    expect(new Set(op).size, c.id).toBe(4);
    expect(op).toContain(certa.nome);
  }
});
test("eixo comum, extremos inclusivos, passos cumulativos e ausência de tempo", () => {
  expect(limites([d])).toEqual({ min: -6, max: 4 });
  expect(noDia(d, -5).febre).toBe(false);
  expect(noDia(d, -4).febre).toBe(true);
  expect(noDia(d, 4).febre).toBe(true);
  expect(noDia(d, -1).regioes).toEqual([]);
  expect(noDia(d, 0).regioes).toEqual(d.corpo!.passos[0]);
  expect(noDia(d, 3).marcos).toHaveLength(1);
  expect(noDia(d, 3).regioes).toEqual(d.corpo!.passos.flat());
  expect(noDia({ ...d, tempo: null }, 0).regioes).toEqual(d.corpo!.passos.flat());
  expect(limites([d, { ...d, tempo: { ...d.tempo!, contagio: [-9, 12] } }])).toEqual({ min: -9, max: 12 });
});
test("menu, consulta compartilhada e volta da ficha preservam uma idade e só termos conhecidos", () => {
  expect(PRINCIPAIS.map((p) => p.destino)).toContain("/exantemas");
  expect(ROTAS_DO_SITE).toContain("exantemas");
  const q = new URLSearchParams({ grupo: "lesao", achados: "rn,rn,lactente,invalido," + d.achados[0].id });
  const link = endereco(q, d.id);
  expect(link.startsWith("#/exantemas/sarampo?")).toBe(true);
  const volta = new URLSearchParams(link.split("?")[1]);
  expect(quadro(banco, volta)).toEqual(["rn", d.achados[0].id]);
  expect(endereco(volta, "", { grupo: "", achados: "" })).toBe("#/exantemas");
});
test("pacote sem internet permite apenas os três JSON do manual", () => {
  const pacote = (nome: string) =>
    validarPacote({
      versao: "ab".repeat(6),
      arquivos: ["index.html", "treino.json", "exantemas/" + nome + ".json"].map((nome) => ({
        nome,
        bytes: 1,
        integridade: "sha256-" + "A".repeat(43) + "=",
      })),
    });
  for (const n of ["achados", "doencas", "casos"]) expect(() => pacote(n)).not.toThrow();
  expect(() => pacote("rascunho")).toThrow();
});
