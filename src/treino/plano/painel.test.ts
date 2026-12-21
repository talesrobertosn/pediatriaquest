import {test,expect} from "vitest";
import {normalizar} from "../ritmo";
import {roteiro} from "./roteiro";
import {assuntosEmRisco,constancia,diaDeMini,errosPendentes,etapas,historicoDosDias,idsDoTema,idsMiniSimulado,previsao,temasParaMelhorar,temasParados} from "./painel";
import type {Dados,Questao,Tentativa} from "../tipos";

const hoje=Date.parse("2026-12-21T15:00:00Z"),DIA=86400000;
const q:Questao[]=Array.from({length:120},(_,i)=>({id:"q"+i,numero:i+1,area:"",tema:i%2?"A":"B",subtema:i%4===1?"Asma":"Sem subtema",gabarito:"A",
  prova:{id:"tep-2019",ano:2019,nome:"TEP",tipo:"objetiva",total:120,corrigidas:120,fonte:""}}));
const t=(id:string,certa:boolean,dias:number,minuto=0):Tentativa=>({id,resposta:certa?"A":"B",certa,data:hoje-dias*DIA+minuto*60000,modo:"treino",segundos:20});
const com=(historico:Tentativa[]):Dados=>({historico:historico.sort((a,b)=>a.data-b.data),favoritas:[],notas:{}});

test("histórico por dia separa novas de repetidas e soma os temas",()=>{
  const d=com([t("q0",true,2),t("q1",false,2,1),t("q1",true,0,-2),t("q2",true,0,-1)]);
  const dias=historicoDosDias(q,d,hoje);
  expect(dias.get("2026-12-19")).toMatchObject({n:2,novas:2,certas:1,validas:2});
  expect(dias.get("2026-12-21")).toMatchObject({n:2,novas:1,certas:2});
  expect(dias.get("2026-12-19")!.temas.get("A")).toBe(1);
});
test("erros pendentes saem quando a questão é acertada e contam como resolvidos",()=>{
  const d=com([t("q1",false,3),t("q3",false,1),t("q5",false,1,1),t("q1",true,0)]);
  const e=errosPendentes(q,d,hoje);
  expect(e.pendentes.sort()).toEqual(["q3","q5"]);
  expect(e.dias).toEqual([{chave:"2026-12-20",ids:["q5","q3"]}]);
  expect(e.resolvidos).toBe(1);
});
test("previsão usa a média dos dias estudados e respeita as folgas",()=>{
  const plano=normalizar({minutos:60,dataProva:"2027-03-21",folgas:[0],novas:20});
  const d=com([...Array.from({length:10},(_,i)=>t("q"+i,true,1,i)),...Array.from({length:20},(_,i)=>t("q"+(i+10),true,3,i))]);
  const p=roteiro(q,d,plano,hoje);
  const v=previsao(p,historicoDosDias(q,d,hoje),plano);
  expect(v.ritmo).toBe(15);
  expect(p.pendentes).toBe(90);
  // 90 questões a 15 por dia são 6 dias de estudo a partir de hoje (segunda): termina no sábado.
  expect(v.termina).toBe("2026-12-26");
  expect(v.limite).toBe("2027-03-20");
  expect(v.folga).toBeGreaterThan(0);
  expect(previsao(roteiro(q,com([]),plano,hoje),new Map(),plano)).toMatchObject({ritmo:null,termina:null});
});
test("temas abaixo da média vêm primeiro e tema com poucas respostas fica sem dados",()=>{
  const d=com([...[1,3,5,7].map((i,k)=>t("q"+i,k===0,1,k)),...[0,2,4,6].map((i,k)=>t("q"+i,true,1,10+k))]);
  const {temas,media}=temasParaMelhorar(roteiro(q,d,normalizar({}),hoje));
  expect(media).toBe(63);
  expect(temas.map(x=>[x.nome,x.situacao,x.acerto])).toEqual([["A","melhorar",25],["B","forte",100]]);
  expect(temasParaMelhorar(roteiro(q,com([]),normalizar({}),hoje)).temas[0].situacao).toBe("sem-dados");
});
test("constância: cumprido com a meta da sequência, folga não conta e antes do primeiro dia fica de fora",()=>{
  const d=com([...Array.from({length:5},(_,i)=>t("q"+i,true,3,i)),t("q9",true,2)]);
  const c=constancia(historicoDosDias(q,d,hoje),normalizar({folgas:[0]}),"2026-12-21");
  expect(c.ultimos.slice(-4).map(x=>x.estado)).toEqual(["cumprido","parcial","folga","hoje"]);
  expect(c.ultimos[0].estado).toBe("antes");
  expect(c.aderencia).toBe(50);
});
test("tema parado, sessão do tema, assunto em risco e mini-simulado",()=>{
  const d=com([t("q1",false,20),t("q5",false,20,1),t("q9",false,20,2),t("q3",true,20,3),t("q0",true,1)]);
  expect(temasParados(q,d,hoje)).toEqual([{nome:"A",erros:3,dias:20}]);
  expect(idsDoTema(q,d,"A",5).slice(0,4)).toEqual(["q1","q5","q9","q7"]);
  expect(assuntosEmRisco(q,d)).toEqual([{tema:"A",assunto:"Asma",total:30,vistas:3,certas:0,acerto:0}]);
  expect(idsMiniSimulado(q,d,4)).toEqual(["q1","q5","q9","q3"]);
  expect(diaDeMini("2026-12-21","2027-01-04")).toBe(true);
  expect(diaDeMini("2026-12-21","2026-12-21")).toBe(false);
});
test("etapas até a prova, com e sem reta final",()=>{
  expect(etapas(normalizar({dataProva:"2027-01-20",retaFinal:7}),"2026-12-01","2026-12-21").map(e=>[e.id,e.de,e.ate]))
    .toEqual([["novas","2026-12-01","2027-01-13"],["final","2027-01-13","2027-01-20"],["prova","2027-01-20","2027-01-21"]]);
  expect(etapas(normalizar({dataProva:"2027-01-20"}),"2026-12-21","2026-12-21").map(e=>e.id)).toEqual(["novas","prova"]);
  expect(etapas(normalizar({}),"2026-12-21","2026-12-21")).toEqual([]);
});
