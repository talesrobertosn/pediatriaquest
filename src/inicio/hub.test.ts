import {expect,it} from "vitest";
import {PRINCIPAIS,ROTAS_DO_SITE} from "../componentes/portal/rotas";
import {ACOMPANHAR,CONSULTAR,ESTUDAR} from "./Hub";

const destinos=[...CONSULTAR,...ESTUDAR,...ACOMPANHAR].map(p=>p.destino);
it("toda ferramenta principal do menu está no Início, uma vez só",()=>{
  expect(PRINCIPAIS.map(p=>p.destino).filter(d=>!destinos.includes(d))).toEqual([]);
  expect(new Set(destinos).size).toBe(destinos.length);
});
it("todo cartão abre uma página que existe",()=>{
  for(const d of destinos) expect(ROTAS_DO_SITE).toContain(d.split("/")[1]);
});
