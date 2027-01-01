import {expect,it} from "vitest";
import {resumoDoCatalogo,resumosDoDia} from "./apoio";

const ficha={id:"x",titulo:"X",area:"Emergência",minutos:10,versao:"compacto" as const};
it("mantém o endereço, a duração e o estado da versão aberta pela Biblioteca",()=>{
  const r=resumoDoCatalogo(ficha);
  expect(r.minutos).toBe(10);
  expect(r.id).toBe("x");
  expect(r.tema).toBe("Emergências");
  const temas=new Map([["Emergências",2]]);
  expect(resumosDoDia([r],temas,["x"])[0].lido).toBe(false);
  expect(resumosDoDia([r],temas,["x-compacto"])[0].lido).toBe(true);
  const inteiro=resumoDoCatalogo({...ficha,versao:undefined});
  expect(resumosDoDia([inteiro],temas,["x-compacto"])[0].lido).toBe(false);
  expect(resumosDoDia([inteiro],temas,["x"])[0].lido).toBe(true);
});

it("reúne os temas antigos sem repetir sugestões nem ultrapassar duas por área",()=>{
  const itens=["Hemato-onco","Hemato-oncologia","Hemato-onco"].map((area,i)=>
    resumoDoCatalogo({...ficha,area,id:"z"+i}));
  const temas=new Map([["Hemato-onco",1],["Hemato-oncologia",2]]);
  const lista=resumosDoDia(itens,temas,["z0-compacto"]);
  expect(lista.map(l=>[l.resumo.id,l.questoes])).toEqual([["z1",3],["z2",3]]);
  expect(resumosDoDia(itens,new Map([["Hemato-onco",1]]),[])).toHaveLength(2);
  expect(resumosDoDia(itens,new Map(),[])).toEqual([]);
  expect(resumosDoDia(null,temas,[])).toEqual([]);
});
