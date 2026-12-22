// Confere os baralhos de public/flashcards e refaz o índice que o site lê. Pode rodar quantas vezes quiser.
//
// Uso (na raiz do repositório):
//   node scripts/flashcards/publicar.mjs              confere tudo e grava public/flashcards/indice.json
//   node scripts/flashcards/publicar.mjs --conferir   não grava; sai com erro se houver problema ou índice velho
//
// Qualquer cartão com problema impede a gravação do índice: cartão sem fonte, id repetido, figura ou questão que não existe.
// As regras estão em publicacao.mjs; npm test faz a mesma conferência.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { conferirBaralhos, serializar } from "./publicacao.mjs";
import { lerArquivos, INDICE } from "./arquivos.mjs";

const conferir = process.argv.includes("--conferir");
const { arquivos, acervo, erros: ilegiveis } = lerArquivos();
const { erros, indice } = conferirBaralhos(arquivos, acervo);
const todos = [...ilegiveis, ...erros];
const novo = serializar(indice);
const atual = existsSync(INDICE) ? readFileSync(INDICE, "utf8").replace(/\r\n/g, "\n") : "";
const total = indice.baralhos.reduce((n, b) => n + b.ids.length, 0);

if (todos.length) console.error("Problemas:\n" + todos.join("\n"));
else if (atual === novo) console.log(`${indice.baralhos.length} baralhos, ${total} cartões. Nada mudou.`);
else if (conferir) console.error("Índice desatualizado: rode node scripts/flashcards/publicar.mjs");
else { writeFileSync(INDICE, novo); console.log(`${indice.baralhos.length} baralhos, ${total} cartões. Índice gravado.`); }
process.exit(todos.length || (conferir && atual !== novo) ? 1 : 0);
