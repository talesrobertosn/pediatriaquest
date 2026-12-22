import { statSync } from "node:fs";
import { caminhoFigura } from "./resumos/blocos.mjs";

export function existeFigura(arquivo) {
  return caminhoFigura(arquivo) && !!statSync("public/figuras/"+arquivo,{throwIfNoEntry:false})?.isFile();
}
