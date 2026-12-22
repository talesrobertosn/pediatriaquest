// Leitura dos baralhos e do acervo do disco, para o publicar.mjs e para o teste.
import { existsSync, readdirSync, readFileSync } from "node:fs";

const PASTA = "public/flashcards";
export const INDICE = PASTA + "/indice.json";
const ler = (caminho) => JSON.parse(readFileSync(caminho, "utf8"));

export function lerArquivos() {
  const erros = [], arquivos = [];
  for (const nome of readdirSync(PASTA, { recursive: true }).map((n) => n.replaceAll("\\", "/")).sort()) {
    if (!nome.endsWith(".json") || nome === "indice.json") continue;
    try { arquivos.push({ caminho: nome.slice(0, -5), baralho: ler(PASTA + "/" + nome) }); }
    catch (e) { erros.push(nome + ": não é um JSON válido (" + e.message + ")"); }
  }
  const questoes = new Set(ler("public/provas/catalogo.json").flatMap(({ id }) => ler("public/provas/" + id + ".json").map((q) => id + ":" + q.numero)));
  return { arquivos, erros, acervo: { biblioteca: ler("public/biblioteca-tep.json"), classes: ler("public/provas/temas.json"), questoes, temFigura: (a) => existsSync("public/" + a) } };
}
