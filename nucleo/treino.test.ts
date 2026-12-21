import {describe,expect,it} from "vitest";
import {acrescentar,registros} from "../src/treino/historico";
import type {Dados,Questao} from "../src/treino/tipos";
import {confirmar,pontuar,abrir,cronometrar,estadoItem} from "../src/treino/sessao/motor";
import {filtrar,padrao,indexar,montarSessao} from "../src/treino/filtros/motor";
import {dominada,revisarHoje} from "../src/estado/revisao";
import {escolherQuestaoDoDia} from "../src/estado/questaoDoDia";
import {calcularStreak} from "../src/estado/streak";

const base:Dados={historico:[],favoritas:[],notas:{}};
const q:Questao={id:"teste:1",numero:1,area:"Pediatria",tema:"Saúde",subtema:"A",enunciado:"Teste",alternativas:["Um","Dois","Três","Quatro"],gabarito:"A",
  prova:{id:"teste",ano:2019,tipo:"objetiva",nome:"Teste",total:1,corrigidas:1,fonte:""}};
const itens=Array.from({length:40},(_,i)=>({...q,id:"teste:"+(i+1),numero:i+1}));
const agora=Date.now();
const t=confirmar(q,{valor:"A",confianca:"chute"},"treino",agora);

describe("Treino e revisão",()=>{
  it("não atribui nota ao destaque ou à resposta livre",()=>{
    expect(pontuar({...q,gabarito:null,destaque:"A"},"A")).toBeNull();
    expect(pontuar({...q,prova:{...q.prova,tipo:"discursiva"}},"A")).toBeNull();
  });
  it("preserva o resultado do simulado até a entrega",()=>{
    expect(estadoItem(q,{valor:"A"},true,false)).not.toBe("Acerto");
    expect(estadoItem(q,{valor:"A",enviada:true},true,true)).toBe("Acerto");
  });
  it("não conta uma tentativa duas vezes ao recuperar o histórico",()=>{
    const dados=acrescentar(acrescentar(base,[t]),[t]);
    expect(dados.historico).toHaveLength(1);
    expect(registros(dados)[q.id].acertos).toBe(1);
  });
  it("devolve um chute em um dia e um erro de imediato",()=>{
    const r=registros(acrescentar(base,[t]))[q.id];
    expect(revisarHoje(r,agora)).toBe(false);
    expect(revisarHoje(r,agora+86400000)).toBe(true);
    expect(revisarHoje(registros(acrescentar(base,[{...t,certa:false}]))[q.id],agora)).toBe(true);
    expect(dominada(r)).toBe(false);
  });
  it("mantém cinco respostas na meta diária",()=>{
    const cinco=itens.slice(0,5).map(x=>({...t,id:x.id}));
    expect(calcularStreak(registros(acrescentar(base,cinco)),agora).metaHojeAtingida).toBe(true);
  });
  it("combina busca sem acento, situação e ordem reproduzível",()=>{
    const lista=filtrar(indexar(itens,acrescentar(base,[t])),{...padrao,busca:"saude"});
    expect(lista.length).toBe(39);
    expect(montarSessao(lista,padrao,2)).toEqual(montarSessao(lista,padrao,2));
    expect(escolherQuestaoDoDia(itens,"2026-12-21")).toEqual(escolherQuestaoDoDia(itens,"2026-12-21"));
  });
  it("respeita pausa e limite do relógio",()=>{
    const e={...abrir("x",[q],"simulado"),inicio:agora,limite:3000};
    expect(cronometrar({...e,pausada:true},q,agora+5000).decorrido).toBe(0);
    expect(cronometrar(e,q,agora+5000).decorrido).toBe(3000);
  });
});
