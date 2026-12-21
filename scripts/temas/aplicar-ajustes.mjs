// Uso (na raiz do repositório):
//   node scripts/temas/aplicar-ajustes.mjs             aplica as correções em public/provas/temas.json
//   node scripts/temas/aplicar-ajustes.mjs --conferir  só confere; sai com erro se faltar aplicar
//   node scripts/temas/aplicar-ajustes.mjs --contagem  mostra a contagem do arquivo como está, sem aplicar
// Rode de novo sempre que o temas.json for gerado outra vez. Ver .fila/resposta-classificacao-temas.md.
import { readFileSync, writeFileSync } from "node:fs";
import { aplicar, conferirMapa, contar } from "./ajustes.mjs";

const PROVAS = "public/provas/";
const ler = (caminho) => JSON.parse(readFileSync(caminho, "utf8"));
const modo = process.argv[2] ?? "";

const ajustes = ler("scripts/temas/ajustes-temas.json");
const erros = conferirMapa(ajustes);
if (erros.length) { console.error(erros.join("\n")); process.exit(1); }

const texto = readFileSync(PROVAS + "temas.json", "utf8");
const temas = JSON.parse(texto);
const idsDoTep = ler(PROVAS + "catalogo.json").filter((p) => p.id.startsWith("tep-"))
  .flatMap((p) => ler(PROVAS + p.id + ".json").map((q) => p.id + ":" + q.numero));

function mostrar(titulo, t) {
  const c = contar(t, idsDoTep);
  const ordem = (m) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt"));
  console.log("\n" + titulo);
  console.log("Objetivas do TEP: " + c.total + " | com tema: " + (c.total - c.sem) + " | sem classificação: " + c.sem);
  console.log("Áreas: " + c.areas.size + " | assuntos distintos (área > assunto): " + c.assuntos.size);
  console.log("Por área: " + ordem(c.areas).map(([n, v]) => n + " " + v).join("; "));
  if (c.emDuasAreas.length) console.log("Assuntos em duas áreas: " + c.emDuasAreas.join("; "));
  if (modo === "--assuntos" || modo === "--contagem") for (const [n, v] of ordem(c.assuntos)) console.log(String(v).padStart(4) + "  " + n);
  return c;
}

if (modo === "--contagem") { mostrar("Como está", temas); process.exit(0); }

const novo = aplicar(temas, ajustes);
const orfaos = Object.keys(ajustes.porId).filter((id) => !(id in temas));
if (orfaos.length) console.warn("Correções para questões que não estão no temas.json: " + orfaos.join(", "));
const mudou = Object.keys(temas).filter((id) => temas[id].tema !== novo[id].tema || temas[id].subtema !== novo[id].subtema);

if (modo === "--conferir") {
  if (mudou.length) { console.error("Faltam " + mudou.length + " correções. Rode: node scripts/temas/aplicar-ajustes.mjs"); process.exit(1); }
  mostrar("Classificação conferida", temas);
  process.exit(0);
}

mostrar("Antes", temas);
mostrar("Depois", novo);
console.log("\nQuestões alteradas nesta execução: " + mudou.length);
if (mudou.length) writeFileSync(PROVAS + "temas.json", JSON.stringify(novo) + (texto.endsWith("\n") ? "\n" : ""));
