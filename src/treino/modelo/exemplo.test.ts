import {afterEach,expect,test,vi} from "vitest";
import {abrirGaveta,fecharGaveta,gavetaDoModelo} from "./gaveta";
import {dadosDeExemplo,questoesDeExemplo} from "./exemplo";
import type {Questao} from "../tipos";

const conta=vi.hoisted(()=>({visitante:true}));
vi.mock("../situacaoConta",()=>({exigeConta:()=>conta.visitante}));
afterEach(()=>{vi.unstubAllGlobals();conta.visitante=true});

const prova={id:"tep-2019",nome:"TEP",ano:2019,tipo:"objetiva" as const,total:0,corrigidas:0,fonte:""};
const questoes:Questao[]=["Neonatologia","Infectologia","Cardiologia"].flatMap((tema,t)=>Array.from({length:30+t*40},(_,i)=>({
  id:`tep-2019:${t*1000+i}`,prova,numero:t*1000+i,area:"Pediatria",tema,subtema:tema+" "+i%6,enunciado:"x",alternativas:["a","b","c","d"],gabarito:"B"})));

test("o exemplo leva o mesmo número de questões de cada tema: não conta quais mais caem",()=>{
  const n=new Map<string,number>();
  for(const q of questoesDeExemplo(questoes)) n.set(q.tema,(n.get(q.tema)??0)+1);
  expect(n.size).toBe(3);
  expect(new Set(n.values()).size).toBe(1);
});
test("o estudo de exemplo é sempre o mesmo e nunca está no futuro",()=>{
  const agora=Date.parse("2026-12-22T15:00:00Z"),ex=questoesDeExemplo(questoes),d=dadosDeExemplo(ex,agora);
  expect(d).toEqual(dadosDeExemplo(ex,agora));
  expect(d.historico.length).toBeGreaterThan(20);
  expect(d.historico.every(t=>t.data<=agora)).toBe(true);
  expect(d.historico.every(t=>t.certa===(t.resposta==="B"))).toBe(true);
  expect(d.notas).toEqual({});
});
test("a gaveta só vale para visitante, na página do exemplo, e só para chaves do estudo",()=>{
  vi.stubGlobal("location",{hash:"#/desempenho"});
  const valores=new Map<string,unknown>([["ped:ritmo:v1",{minutos:45}]]);
  abrirGaveta("desempenho",valores);
  expect(gavetaDoModelo("ped:ritmo:v1")).toBe(valores);
  expect(gavetaDoModelo("ped:calc:favoritas")).toBeUndefined();
  vi.stubGlobal("location",{hash:"#/treinar"});
  expect(gavetaDoModelo("ped:ritmo:v1")).toBeUndefined();
  vi.stubGlobal("location",{hash:"#/desempenho"});
  conta.visitante=false;
  expect(gavetaDoModelo("ped:ritmo:v1")).toBeUndefined();
  conta.visitante=true;
  fecharGaveta(valores);
  expect(gavetaDoModelo("ped:ritmo:v1")).toBeUndefined();
});
