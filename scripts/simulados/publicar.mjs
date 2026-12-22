// node scripts/simulados/publicar.mjs [pasta] [--conferir]
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { serializar } from "../comentarios/publicacao.mjs";
import { indexarOficiais, publicarCaderno } from "./publicacao.mjs";

const args = process.argv.slice(2);
const conferir = args.includes("--conferir");
const origem = resolve(args.find(a => !a.startsWith("--")) ?? process.env.PED_SIMULADOS ?? "../conteudo-ped/claude/simulados");
const destino = "public/provas";
const ler = nome => JSON.parse(readFileSync(join(destino,nome+".json"),"utf8"));
if (!existsSync(origem)) {
  console.log("Pasta de simulados não encontrada: " + origem);
  process.exit(conferir ? 0 : 1);
}
const catalogo = ler("catalogo"), temas = ler("temas");
const oficiais = indexarOficiais(catalogo.filter(p=>p.tipo!=="simulado").map(p=>({...p,questoes:ler(p.id)})));
const indice = existsSync(join(destino,"comentarios/indice.json")) ? ler("comentarios/indice") : {};
const erros = [], diferentes = [];

function gravar(nome, conteudo) {
  const caminho = join(destino,nome+".json");
  if (existsSync(caminho) && readFileSync(caminho,"utf8").replace(/\r\n/g,"\n") === conteudo) return;
  diferentes.push(nome);
  if (!conferir) writeFileSync(caminho,conteudo);
}

let aceitos = 0;
for (const arquivo of readdirSync(origem).filter(n=>n.endsWith(".json")).sort()) {
  const id = arquivo.slice(0,-5);
  let dados;
  try { dados = JSON.parse(readFileSync(join(origem,arquivo),"utf8")); }
  catch { erros.push(arquivo + ": JSON inválido"); continue; }
  const lote = publicarCaderno(id,dados,oficiais);
  erros.push(...lote.erros);
  if (!lote.prova) continue; // Uma origem ilegível ou toda recusada preserva a última edição.
  aceitos++;
  if (!conferir) mkdirSync(join(destino,"comentarios"),{recursive:true});
  gravar(id,serializar(lote.questoes));
  gravar("comentarios/"+id,serializar(lote.comentarios));
  indice[id] = lote.prova.total;
  const pos = catalogo.findIndex(p=>p.id===id);
  catalogo[pos < 0 ? catalogo.length : pos] = lote.prova;
  for (const chave of Object.keys(temas))
    if (chave.startsWith(id+":") && !lote.temas[chave]) delete temas[chave];
  Object.assign(temas,lote.temas);
}
if (aceitos) {
  gravar("catalogo",JSON.stringify(catalogo));
  gravar("temas",JSON.stringify(temas)+"\n");
  gravar("comentarios/indice",serializar(Object.fromEntries(Object.keys(indice).sort().map(id=>[id,indice[id]]))));
}
if (erros.length) console.error("Não publicados:\n"+erros.join("\n"));
if (diferentes.length) console.log((conferir?"Diferentes da origem: ":"Atualizados: ")+diferentes.join(", "));
else console.log("Nada mudou.");
if (erros.length || (conferir && diferentes.length)) process.exitCode = 1;
