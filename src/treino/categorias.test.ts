import {readFileSync} from "node:fs";
import {expect,it} from "vitest";
import {categoria,especialidades,listaCategorias} from "./categorias";
import type {Prova} from "./tipos";

const catalogo:Prova[]=JSON.parse(readFileSync("public/provas/catalogo.json","utf8"));
const p=(id:string,nome:string)=>({id,nome,tipo:"externa" as const});

it("separa cada caderno por quem faz a prova",()=>{
  expect(categoria(p("a","SES-PE · Grupo 04, Pediatria 2023"))).toBe("r4");
  expect(categoria(p("b","SES-PE · Concurso, Cirurgia pediátrica 2013"))).toBe("concurso");
  expect(categoria(p("c","UFPR · Acesso direto, pediatria 2021"))).toBe("r1");
  expect(categoria(p("d","Revalida · Pediatria 2011"))).toBe("revalida");
  expect(categoria(p("e","Prefeitura de Olinda · Pediatra 2011"))).toBe("concurso");
  expect(categoria(p("sbp-ten-2018","SBP · Neonatologia 2018"))).toBe("ten");
  expect(categoria({id:"tep-2019",nome:"TEP 2019",tipo:"objetiva"})).toBeUndefined();
});
it("o acervo publicado enche todas as categorias e o endereço do caderno não contradiz a escolha",()=>{
  const externas=catalogo.filter(x=>x.tipo==="externa");
  for(const c of listaCategorias) expect(externas.some(x=>categoria(x)===c),c).toBe(true);
  for(const x of externas){
    const c=categoria(x);
    if(/acesso-direto/.test(x.id)) expect(["r1","revalida"],x.id).toContain(c);
    if(/-pr-|pre-requisito/.test(x.id)) expect(c,x.id).toBe("r4");
    if(/^(cebraspe|fgv|ibfc|ibade)-/.test(x.id)&&!/enare/.test(x.id)) expect(c,x.id).toBe("concurso");
  }
});
it("lê a especialidade no nome do caderno",()=>{
  expect(especialidades(p("a","UFG · Pré-requisito Pediatria, Nefrologia 2021"))).toEqual(["Nefrologia"]);
  expect(especialidades(p("b","GHC · Residência, Terapia intensiva pediátrica e neonatal 2026"))).toEqual(["Medicina intensiva","Neonatologia"]);
  expect(especialidades(p("c","Unicamp · Pediatria 2023"))).toEqual(["Pediatria geral"]);
});
