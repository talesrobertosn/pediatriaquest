import { readFileSync, existsSync } from "node:fs";
import { expect, test } from "vitest";

const ler = (id:string) => JSON.parse(readFileSync("public/provas/"+id+".json","utf8"));
const catalogo = ler("catalogo");

// A banca usou a mesma questão em dois cadernos e as duas já estavam publicadas. Ficam as duas, para não perder o histórico do aluno.
const reusadas = new Set([
  "ses-pe-2026-grupo-12-r3-oncologia-pediatrica:13","ses-pe-2026-grupo-22-neurologia-pediatrica:26","ses-pe-2026-grupo-22-neurologia-pediatrica:35",
  "ufg-2020-nefrologia-pediatrica:2","ufg-2020-pneumologia-pediatrica:5",
  "ses-pe-2024-acesso-direto-pediatria:67"
]);

test("Catálogo sem duplicatas e com todas as figuras", () => {
  const ids = new Set();
  const textos = new Set();
  for (const prova of catalogo) {
    expect(ids.has(prova.id)).toBe(false);
    ids.add(prova.id);
    const itens = ler(prova.id);
    expect(itens.length).toBe(prova.total);
    const numeros = new Set();
    let chaves = 0;
    for (const q of itens) {
      expect(numeros.has(q.numero)).toBe(false);
      numeros.add(q.numero);
      if (q.imagem) expect(existsSync("public/provas/"+q.imagem)).toBe(true);
      if (q.enunciado) {
        // Mesmo texto com outra figura é outra questão.
        const texto = [q.enunciado,...(q.alternativas ?? []),prova.tipo==="externa" ? q.imagem ?? "" : ""].join("").normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g,"");
        expect(textos.has(texto), prova.id+":"+q.numero).toBe(reusadas.has(prova.id+":"+q.numero));
        textos.add(texto);
      } else {
        expect(prova.tipo).toBe("externa");
        expect(q.pagina).toBeGreaterThan(0);
      }
      if (q.gabarito) {
        chaves++;
        expect(q.letras ?? "ABCDE".slice(0,q.alternativas.length)).toContain(q.gabarito);
        expect(q.destaque).toBeUndefined();
      }
    }
    expect(chaves).toBe(prova.corrigidas);
  }
});

test("Marcações incertas não entram na nota", () => {
  expect(ler("tep-2021").find((q:{numero:number})=>q.numero===14).gabarito).toBeNull();
  for(const id of ["tep-2023","tep-2024"]) {
    for(const q of ler(id)) expect(q.gabarito).toBeNull();
  }
});
