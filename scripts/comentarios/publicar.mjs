// Publica os comentários das questões no site. Pode rodar quantas vezes quiser.
//
// Uso (na raiz do repositório):
//   node scripts/comentarios/publicar.mjs                 lê ../conteudo-ped/claude/comentarios e grava public/provas/comentarios
//   node scripts/comentarios/publicar.mjs <pasta>         lê de outra pasta (ou use a variável PED_COMENTARIOS)
//   node scripts/comentarios/publicar.mjs --conferir      não grava; sai com erro se o publicado estiver diferente da origem
//
// A origem fica fora do repositório (tep-<ano>.json ou discursiva-<ano>.json, chave "<ano>-<numero>"). O que sai daqui:
//   public/provas/comentarios/tep-<ano>.json ou discursiva-<ano>.json   comentários da prova, por número da questão, sem os campos internos
//   public/provas/comentarios/indice.json      quantos comentários cada prova tem (o site lê este primeiro)
// O site só baixa o arquivo da prova quando uma questão dela é corrigida. O tep-<ano>.json ou discursiva-<ano>.json das questões não é tocado.
// Comentário com problema não é publicado e aparece na lista de erros; os outros seguem.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { publicarProva, serializar } from "./publicacao.mjs";

const PROVAS = "public/provas";
const DESTINO = join(PROVAS, "comentarios");
const args = process.argv.slice(2);
const conferir = args.includes("--conferir");
const origem = resolve(args.find((a) => !a.startsWith("--")) ?? process.env.PED_COMENTARIOS ?? "../conteudo-ped/claude/comentarios");
const ler = (caminho) => JSON.parse(readFileSync(caminho, "utf8"));

if (!existsSync(origem)) {
  console.log("Pasta de comentários não encontrada: " + origem + (conferir ? " (nada a conferir)" : ""));
  process.exit(conferir ? 0 : 1);
}

const catalogo = new Set(ler(join(PROVAS, "catalogo.json")).map((p) => p.id));
const erros = [], desatualizados = [];
let gravados = 0;
if (!conferir) mkdirSync(DESTINO, { recursive: true });

function gravar(nome, conteudo) {
  const caminho = join(DESTINO, nome);
  const atual = existsSync(caminho) ? readFileSync(caminho, "utf8").replace(/\r\n/g, "\n") : ""; // o git no Windows pode trocar o fim de linha
  if (atual === conteudo) return;
  if (conferir) desatualizados.push(nome);
  else { writeFileSync(caminho, conteudo); gravados++; }
}

for (const arquivo of readdirSync(origem).filter((n) => /^(?:tep|discursiva)-\d{4}\.json$/.test(n)).sort()) {
  const id = arquivo.replace(".json", "");
  if (!catalogo.has(id)) { erros.push(id + ": prova fora do catálogo"); continue; }
  let dados;
  // Outro agente pode estar gravando este arquivo agora: se vier pela metade, a publicação anterior fica como está.
  try { dados = ler(join(origem, arquivo)); } catch (e) { erros.push(arquivo + ": não é um JSON válido agora (" + e.message + ")"); continue; }
  const { saida, erros: ruins } = publicarProva(id, dados, ler(join(PROVAS, arquivo)));
  erros.push(...ruins);
  // Trava: a origem pode estar parcial. Nunca apaga comentário que já está no site.
  const noSite = existsSync(join(DESTINO, arquivo)) ? ler(join(DESTINO, arquivo)) : {};
  const sumiriam = Object.keys(noSite).filter((n) => !(n in saida));
  if (sumiriam.length) { erros.push(id + ": a origem não tem " + sumiriam.length + " comentário(s) que já estão no site; nada foi trocado"); continue; }
  if (Object.keys(saida).length) gravar(arquivo, serializar(saida));
  console.log(id + ": " + Object.keys(saida).length + " comentários" + (ruins.length ? ", " + ruins.length + " recusados" : ""));
}

// O índice sai do que está publicado, para nunca apontar para arquivo que não existe.
if (!conferir || existsSync(DESTINO)) {
  // Vale para qualquer prova do catálogo, inclusive as de outras bancas. A ordem que o índice já tinha é mantida.
  const caminho = join(DESTINO, "indice.json");
  const antes = existsSync(caminho) ? Object.keys(ler(caminho)) : [];
  const publicados = readdirSync(DESTINO).filter((n) => n.endsWith(".json") && n !== "indice.json").map((n) => n.slice(0, -5)).filter((id) => catalogo.has(id)).sort();
  const indice = {};
  for (const id of [...antes.filter((id) => publicados.includes(id)), ...publicados]) indice[id] ??= Object.keys(ler(join(DESTINO, id + ".json"))).length;
  gravar("indice.json", serializar(indice));
}

if (erros.length) console.error("\nNão publicados:\n" + erros.join("\n"));
if (conferir && desatualizados.length) console.error("\nDiferentes da origem (rode node scripts/comentarios/publicar.mjs): " + desatualizados.join(", "));
if (!conferir) console.log(gravados ? gravados + " arquivo(s) atualizado(s) em " + DESTINO : "Nada mudou.");
process.exit(erros.length || desatualizados.length ? 1 : 0);
