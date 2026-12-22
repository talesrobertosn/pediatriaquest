import {afterEach,expect,test,vi} from "vitest";
import {copiarVisitante} from "./TreinoVisitante";
import {chaveDados,gravar,selecionarEstudo,treinoVisitante} from "./historico";
import type {Dados,Questao} from "./tipos";

const id="tep-2019:10";
const questao:Questao={id,numero:10,area:"",tema:"",subtema:"",alternativas:["a","b","c","d"],gabarito:"B",
  prova:{id:"tep-2019",nome:"TEP",ano:2019,tipo:"objetiva",total:1,corrigidas:1,fonte:""}};
const mapa=new Map([[id,questao]]);
const visitante:Dados={historico:[{id,modo:"treino",data:100,resposta:"B",segundos:2,certa:false}],
  favoritas:[id],notas:{[id]:"Visitante"}};
const local:Dados={historico:[],favoritas:[id],notas:{[id]:"Conta"}};
afterEach(()=>vi.unstubAllGlobals());
test("cópia explícita recalcula resposta, preserva notas e não repete tentativas",()=>{
  const copia=copiarVisitante(local,visitante,mapa);
  expect(copia.historico[0].certa).toBe(true);
  expect(copia.favoritas).toEqual([id]);
  expect(copia.notas[id]).toContain("Conta");
  expect(copia.notas[id]).toContain("Visitante");
  expect(copiarVisitante(copia,visitante,mapa)).toEqual(copia);
  expect(visitante.historico[0].certa).toBe(false);
  expect(local.notas[id]).toBe("Conta");
});
test("recusa questões ausentes e colisão de respostas sem alterar a origem",()=>{
  expect(()=>copiarVisitante(local,visitante,new Map())).toThrow();
  expect(()=>copiarVisitante({...local,historico:[{...visitante.historico[0],resposta:"A"}]},visitante,mapa)).toThrow();
  expect(visitante.historico[0].resposta).toBe("B");
});
test("a conta que herdou o armazenamento antigo nunca aparece como visitante",()=>{
  const registro=new Map();
  vi.stubGlobal("window",new EventTarget());
  vi.stubGlobal("StorageEvent",Event);
  vi.stubGlobal("localStorage",{getItem:(k:string)=>registro.get(k),setItem:(k:string,v:string)=>registro.set(k,v)});
  gravar(chaveDados,local);
  selecionarEstudo("ana",true);
  expect(treinoVisitante()).toBeNull();
  selecionarEstudo(null);
  expect(treinoVisitante()).toBeNull();
  gravar(chaveDados,visitante);
  selecionarEstudo("bia");
  expect(treinoVisitante()).toEqual(visitante);
});
