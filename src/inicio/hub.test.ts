import {expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {PRINCIPAIS,ROTAS_DO_SITE} from "../componentes/portal/rotas";
import {ATALHOS,QUADROS} from "./atalhos";

const destinos=[...QUADROS,...ATALHOS.map(p=>p.destino)];
it("toda ferramenta principal do menu está no Início, uma vez só",()=>{
  expect(PRINCIPAIS.map(p=>p.destino).filter(d=>!destinos.includes(d))).toEqual([]);
  expect(new Set(destinos).size).toBe(destinos.length);
});
it("todo atalho abre uma página que existe e todo quadro está desenhado",()=>{
  for(const d of destinos) expect(ROTAS_DO_SITE).toContain(d.split("/")[1]);
  const fonte=readFileSync("src/inicio/Quadros.tsx","utf8");
  for(const d of QUADROS) expect(fonte).toContain(`destino="${d}"`);
});
