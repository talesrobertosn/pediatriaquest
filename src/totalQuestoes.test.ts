import {readFileSync} from "node:fs";
import {expect,it} from "vitest";
import {milQuestoes} from "./totalQuestoes";

it("o número da propaganda acompanha o acervo publicado",()=>{
  const catalogo:{total:number}[]=JSON.parse(readFileSync("public/provas/catalogo.json","utf8"));
  expect(milQuestoes).toBe(Math.floor(catalogo.reduce((s,p)=>s+p.total,0)/1000));
});
