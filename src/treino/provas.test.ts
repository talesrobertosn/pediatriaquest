import {expect,test} from "vitest";
import {catalogar} from "../paginas/Provas";
import {confirmar,juntarNotas,pontuar} from "./sessao/motor";
import {dadosReais} from "./provaReal";
import {eventosDe,porProva} from "./desempenho/calculos";
import {registros} from "./historico";
import type {Questao} from "./tipos";

const q:Questao={id:"tep-2024:1",numero:1,prova:{id:"tep-2024",tipo:"objetiva",ano:2024,nome:"TEP",total:1,corrigidas:0,fonte:""},
  area:"",tema:"",subtema:"",gabarito:null,provavel:"B",comentada:true};
test("Correção provável entra no desempenho e no último erro, sem virar gabarito da prova real",()=>{
  expect(pontuar({...q,provavel:undefined,destaque:"B"},"B")).toBeNull();
  expect(pontuar({...q,gabarito:"A"},"B")).toBe(false);
  expect(dadosReais({...q,id:"tep-2019:1"},{"2019-1":{B:80}})).toBeNull();
  const dados={historico:[confirmar(q,{valor:"A"},"treino",1)],notas:{},favoritas:[]};
  expect(catalogar([q],dados)[0]).toMatchObject({erros:[q.id],estados:["Sem gabarito oficial","Resposta provável","Comentada"]});
  dados.historico.push(confirmar(q,{valor:"B"},"treino",2));
  expect(catalogar([q],dados)[0].erros).toEqual([]);
  const ev=eventosDe(dados.historico,new Map([[q.id,q]]));
  expect(porProva([q],ev,ev)[0]).toMatchObject({provavel:true,certas:1,total:2});
});
test("A discursiva só fecha com todos os itens e uma avaliação parcial antecipa a revisão",()=>{
  expect(juntarNotas({0:"certa"},2)).toBeUndefined();
  const d={...q,prova:{...q.prova,tipo:"discursiva" as const},provavel:undefined};
  const avaliar=(notas:Parameters<typeof juntarNotas>[0])=>confirmar(d,{avaliacao:juntarNotas(notas,2)},"treino",100);
  const parcial=avaliar({0:"certa",1:"errada"});
  expect(parcial).toMatchObject({certa:true,confianca:"duvida"});
  expect(avaliar({0:"errada",1:"errada"}).certa).toBe(false);
  const certa=avaliar({0:"certa",1:"certa"});
  const registro=(t:typeof certa)=>registros({historico:[t],notas:{},favoritas:[]})[d.id];
  expect(registro(parcial).proximaRevisao!).toBeLessThan(registro(certa).proximaRevisao!);
});
