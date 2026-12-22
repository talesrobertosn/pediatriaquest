import {describe,expect,it} from "vitest";
import {distribuirRevisoes,idsRevisaoHoje} from "../../estado/planoRevisao";
import {chaveDoDia} from "../../util/dia";
import {registros} from "../historico";
import type {Prova,Questao,Tentativa} from "../tipos";
import {atende,atrasos,estagios,eventosDe,FILTRO,motivo,movimento,ordenar,porDia,reincidente,resgatadas,resgate,resumoPeriodo,retencao,segundosPorRevisao,sequencia,serie,TODOS_SIMULADOS} from "./painel";

const DIA=86400000, agora=Date.parse("2026-12-20T15:00:00Z");
const t=(id:string,dias:number,certa:boolean|null,confianca:Tentativa["confianca"]="seguro",segundos=30):Tentativa=>
  ({id,resposta:"A",certa,data:agora-dias*DIA,segundos,confianca,modo:"treino"});
const mapa=(h:Tentativa[])=>registros({historico:[...h].sort((a,b)=>a.data-b.data),favoritas:[],notas:{}});
const sim={id:"ped-simulado-1",nome:"Ped Simulado 1",ano:2026,tipo:"simulado"} as Prova;
const q={id:"ped-simulado-1:1",prova:sim,numero:1,tema:"Neonatologia",subtema:"Sepse",area:"Pediatria"} as Questao;

describe("central de revisões",()=>{
  const historico=[t("a",40,false),t("a",30,true),t("a",5,false),t("b",20,true,"chute"),t("c",12,true),t("c",0,false),t("d",3,false,"duvida")];
  const r=mapa(historico);
  it("reconhece o erro que voltou",()=>{
    expect(reincidente(r.a)).toBe(true);
    expect(reincidente(r.c)).toBe(false);
  });
  it("a ordem recomendada põe o erro que voltou e o erro com certeza antes do acerto",()=>{
    expect(ordenar(["b","d","c","a"],r,new Map(),"recomendada",agora)).toEqual(["a","c","d","b"]);
    expect(ordenar(["b","d","c","a"],r,new Map([["b",4]]),"incidencia",agora)[0]).toBe("b");
    expect(motivo("a",r.a,new Map([["a",3]]),agora)).toBe("Erro que voltou a acontecer · Assunto que cai bastante · 5 dias de atraso");
  });
  it("filtra por área, por todos os Ped Simulados e por situação",()=>{
    expect(atende(q,r.d,{...FILTRO,prova:TODOS_SIMULADOS,areas:["Neonatologia"],estado:"erros"},agora)).toBe(true);
    expect(atende(q,r.d,{...FILTRO,areas:["Pneumologia"]},agora)).toBe(false);
    expect(atende(q,r.d,{...FILTRO,estado:"certeza"},agora)).toBe(false);
  });
  it("só a resposta repetida é revisão",()=>{
    const e=eventosDe(historico);
    expect(e.map(x=>x.id)).toEqual(["a","a","c"]);
    expect(serie(e,7,agora).map(d=>d.feitas)).toEqual([0,1,0,0,0,0,1]);
    expect(resumoPeriodo(e,30,agora)).toMatchObject({atual:{respostas:2,acerto:0,dias:2},anterior:{respostas:1,acerto:100}});
    expect(retencao(e).map(f=>f.n)).toEqual([0,0,3,0]);
  });
  it("conta entradas, conclusões, atrasos e estágios",()=>{
    const m=movimento(historico,60,agora);
    expect(m.reduce((s,d)=>s+d.entradas,0)).toBe(4);
    expect(estagios(r).map(x=>x.n)).toEqual([3,1,0,0]);
    expect(atrasos(r,agora).map(x=>x.n)).toEqual([1,2,1,0]);
    expect(resgatadas(historico)).toBe(2);
  });
  it("a questão refeita hoje volta amanhã, e a que errou pela primeira vez hoje continua hoje",()=>{
    const reg=mapa([t("x",5,false),t("x",0,false),t("y",0,false)]);
    expect([...idsRevisaoHoje(reg,{limite:null,folgas:[]},agora)]).toEqual(["y"]);
  });
  it("a retomada gradual segura o teto nos primeiros dias",()=>{
    const muitos=mapa(Array.from({length:60},(_,i)=>t("q"+i,10,false)));
    const dias=[...distribuirRevisoes(muitos,{limite:15,folgas:[],retomadaEm:chaveDoDia(agora)},30,agora).values()].map(l=>l.length);
    expect(dias).toEqual([5,5,5,10,10,10,10,5]);
  });
  it("o resgate diz quando a fila acaba e o que fica para depois da prova",()=>{
    const muitos=mapa(Array.from({length:12},(_,i)=>t("q"+i,10,false)));
    const p=resgate(muitos,{limite:5,folgas:[]},"2026-12-22",agora);
    expect([chaveDoDia(p.fim!),p.vencidas,p.depoisDaProva,p.necessario]).toEqual(["2026-12-22",12,2,6]);
  });
  it("tempo por revisão: 40 s até ter cinco, depois a média",()=>{
    expect(segundosPorRevisao(historico)).toBe(40);
    expect(segundosPorRevisao([t("a",9,true),...[1,2,3,4,5].map(i=>t("a",i,true,"seguro",60))])).toBe(60);
  });
  it("a folga não quebra a sequência",()=>{
    const feitos=new Map([["2026-12-17",{feitas:10}],["2026-12-19",{feitas:12}]]);
    // 18/12/2026 é sexta-feira.
    expect(sequencia(feitos,[],[5],agora)).toEqual({atual:2,maior:2,hojeConta:false});
    expect(sequencia(feitos,["2026-12-20"],[],agora)).toEqual({atual:2,maior:2,hojeConta:true});
    expect(porDia([]).size).toBe(0);
  });
});
