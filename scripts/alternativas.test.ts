import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

type Questao = { numero: number; alternativas: string[]; gabarito: string };

// Verificar depois da limpeza dos rodapés e das correções manuais do gerador.
// Não ignorar caixa, pontuação ou unidades, que podem mudar uma resposta.
function repetidas(id: string, q: Questao) {
  const grupos = new Map<string, string[]>();
  q.alternativas.forEach((texto, i) => {
    const chave = texto.normalize("NFC").trim().replace(/\s+/gu, " ");
    const letras = grupos.get(chave) ?? [];
    letras.push(String.fromCharCode(65 + i));
    grupos.set(chave, letras);
  });
  return [...grupos.values()].filter(letras => letras.length > 1).map(letras =>
    [id, q.numero, letras.join(""), letras.includes(q.gabarito) ? "gabarito" : "distratores"].join(":")
  );
}

it("distingue colisão do gabarito de distratores iguais, preservando caixa e sinais", () => {
  const alternativas = [" ação\n 1 ", "ac\u0327a\u0303o 1", "mL", "ML", "+1", "-1", "mL"];
  expect(repetidas("teste", { numero: 7, alternativas, gabarito: "B" })).toEqual([
    "teste:7:AB:gabarito", "teste:7:CG:distratores"
  ]);
});

// Pendências em e8ea3fc para conferência com os cadernos. Remover cada
// registro após a correção. Não usar esta lista para validar respostas.
const pendentes = new Set([
  "ses-pe-2024-acesso-direto-pediatria:67:DE:gabarito",
  "ses-pe-2020-ii-grupo-04-pediatria:29:BE:distratores",
  "fgv-2022-semsa-manaus-es-medico-intensivista-neonatologista:70:AB:distratores",
  "fgv-2014-osasco-pediatra:54:BD:distratores",
  "ufsc-2015-acesso-direto:75:BE:distratores",
  "ibfc-2020-ebserh-gastroenterologia-pediatrica:50:AD:distratores",
  "ibfc-2020-ebserh-infectologia-pediatrica:49:BD:distratores",
  "ibfc-2023-ebserh-pediatria:53:BE:distratores",
  "ibfc-2023-ebserh-reumatologia-pediatrica:38:AD:distratores",
]);

it("impede novas alternativas idênticas nos arquivos finais das bancas externas", () => {
  const ler = (id: string) => JSON.parse(readFileSync("public/provas/" + id + ".json", "utf8"));
  const novas: string[] = [];
  let total = 0;
  for (const prova of ler("catalogo")) {
    if (prova.tipo !== "externa") continue;
    const questoes: Questao[] = ler(prova.id);
    total += questoes.length;
    for (const q of questoes) {
      for (const caso of repetidas(prova.id, q)) {
        if (!pendentes.has(caso)) novas.push(caso);
      }
    }
  }
  expect(total).toBeGreaterThan(0);
  expect(novas).toEqual([]);
});
