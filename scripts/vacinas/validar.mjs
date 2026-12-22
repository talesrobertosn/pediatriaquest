import { readFileSync } from "node:fs";
import { validar } from "./formato.mjs";

try {
  const arquivo = process.argv[2] ?? new URL("../../public/vacinas/calendario.json", import.meta.url);
  const c = validar(JSON.parse(readFileSync(arquivo, "utf8")));
  console.log(`Calendário válido com ${c.vacinas.length} vacinas e ${c.fontes.length} fontes.`);
} catch (erro) {
  console.error(erro.message);
  process.exitCode = 1;
}
