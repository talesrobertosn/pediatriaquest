// Publica os resumos novos (padrão Orto) na Biblioteca do site. Pode rodar quantas vezes quiser.
//
// Uso (na raiz do repositório):
//   node scripts/resumos/publicar.mjs                 lê ../conteudo-ped/claude/resumos e atualiza public/biblioteca-tep.json
//   node scripts/resumos/publicar.mjs <pasta>         lê de outra pasta (ou use a variável PED_RESUMOS)
//   node scripts/resumos/publicar.mjs --conferir      não grava; sai com erro se o publicado estiver diferente da origem
//
// A origem fica fora do repositório: um arquivo <id>.json por resumo (formato em METODO-RESUMOS.md). Cada um substitui,
// em public/biblioteca-tep.json, o resumo de mesmo id; se não havia, é acrescentado. Os demais ficam como estão.
// Os campos internos (pendencias, questoesNaoCobertas) não são publicados.
// Resumo com problema não é publicado e aparece na lista de erros; os outros seguem.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { conferirBiblioteca, juntar, publicarResumo, serializar } from "./publicacao.mjs";

const DESTINO = "public/biblioteca-tep.json";
const PROVAS = "public/provas";
const args = process.argv.slice(2);
const conferir = args.includes("--conferir");
const origem = resolve(args.find((a) => !a.startsWith("--")) ?? process.env.PED_RESUMOS ?? "../conteudo-ped/claude/resumos");
const ler = (caminho) => JSON.parse(readFileSync(caminho, "utf8"));

if (!existsSync(origem)) {
  console.log("Pasta de resumos não encontrada: " + origem + (conferir ? " (nada a conferir)" : ""));
  process.exit(conferir ? 0 : 1);
}

const biblioteca = ler(DESTINO);
const temas = ler(join(PROVAS, "temas.json"));
const acervo = {
  // Áreas aceitas: as que a Biblioteca já usa e as grandes áreas da classificação das questões.
  areas: new Set([...biblioteca.map((r) => r.area), ...Object.values(temas).map((t) => t.tema)]),
  questoes: new Set(ler(join(PROVAS, "catalogo.json")).flatMap((p) => ler(join(PROVAS, p.id + ".json")).map((q) => p.id + ":" + q.numero))),
};

const erros = [], avisos = [], novos = [];
for (const arquivo of readdirSync(origem).filter((n) => n.endsWith(".json")).sort()) {
  const id = arquivo.replace(/\.json$/, "");
  let dados;
  // Outro agente pode estar gravando este arquivo agora: se vier pela metade, a publicação anterior fica como está.
  try { dados = ler(join(origem, arquivo)); } catch (e) { erros.push(arquivo + ": não é um JSON válido agora (" + e.message + ")"); continue; }
  if(dados?.versao==="compacto"&&!args.includes("--com-aprofundamento")){erros.push(id+": use --com-aprofundamento para o compacto");continue}
  const r = publicarResumo(id, dados, acervo);
  erros.push(...r.erros); avisos.push(...r.avisos);
  if (r.item) { novos.push(r.item); console.log(id + ": " + r.leitura.palavras + " palavras, " + r.leitura.minutos + " min, " + r.item.questoes.length + " questões, " + r.item.referencias.length + " referências"); }
}

const saida = juntar(biblioteca, novos);
erros.push(...conferirBiblioteca(saida));
const conteudo = serializar(saida);
const atual = readFileSync(DESTINO, "utf8").replace(/\r\n/g, "\n"); // o git no Windows pode trocar o fim de linha
const mudou = atual !== conteudo;
if (mudou && !conferir) writeFileSync(DESTINO, conteudo);

const padraoNovo = saida.filter((r) => Array.isArray(r.referencias)).length;
console.log("\nBiblioteca: " + saida.length + " resumos, " + padraoNovo + " no padrão novo, " + (saida.length - padraoNovo) + " antigos em reescrita.");
if (avisos.length) console.warn("\nAvisos:\n" + avisos.join("\n"));
if (erros.length) console.error("\nNão publicados:\n" + erros.join("\n"));
if (conferir && mudou) console.error("\nO publicado está diferente da origem (rode node scripts/resumos/publicar.mjs).");
if (!conferir) console.log(mudou ? DESTINO + " atualizado." : "Nada mudou.");
process.exit(erros.length || (conferir && mudou) ? 1 : 0);
