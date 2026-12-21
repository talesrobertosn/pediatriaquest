import {describe,it,expect} from "vitest";
import {calcular} from "./motor";
import type {Dados,Tentativa} from "../tipos";
const agora=Date.parse("2026-12-21T01:50:00Z");
const evento=(data:number):Tentativa=>({id:"1",data,modo:"treino",certa:null,resposta:"A",segundos:2});
const dados:Dados={historico:[],notas:{},favoritas:[]};
describe("Álbum local",()=>{
  it("começa sem conquistas",()=>expect(calcular(dados,[],[],agora).emblemas.some(e=>e.ganhou)).toBe(false));
  it("preserva o histórico completo e usa o dia de São Paulo",()=>{
    const historico=Array.from({length:35},(_,i)=>evento(agora-86400000*Math.floor(i/5)-i));
    const a=calcular({...dados,historico},[],[],agora);
    expect(a.sequencia.atual).toBe(7);
    expect(a.semana.at(-1)).toEqual({data:"2026-12-20",n:5});
    expect(a.emblemas.find(e=>e.id===3)?.ganhou).toBe(false);
    expect(calcular({...dados,historico},[],[],agora+86400000).sequencia.emRisco).toBe(true);
    expect(calcular({...dados,historico},[],[],agora+172800000).sequencia.atual).toBe(0);
  });
  it("reconhece uma revisão de erro, sem premiar acerto inexistente",()=>{
    const a=calcular({...dados,historico:[{...evento(agora-1),certa:false},evento(agora)]},[],[],agora);
    expect(a.emblemas.filter(e=>e.ganhou).map(e=>e.id)).toContain(6);
    expect(a.emblemas.find(e=>e.id===3)?.ganhou).toBe(false);
  });

  it("exige entrega completa e distingue limite de tempo e cronograma",()=>{
    const rodada={chave:"a",inicio:agora,ids:["1","2"],modo:"simulado" as const,titulo:"Uma sessão"};
    const estado={pos:0,fim:true,itens:{"1":{valor:"A"},"2":{valor:" "}},limite:5000,decorrido:3000,inicio:agora,pausada:false,assinatura:"simulado:1|2"};
    const medalhas=()=>calcular(dados,[],[{rodada,estado}],agora,true).emblemas.filter(e=>e.ganhou).map(e=>e.id);
    expect(medalhas()).toEqual([21]);
    estado.itens["2"].valor="B";
    expect(medalhas()).toEqual([9,12,21]);
    estado.limite=0;
    expect(medalhas()).toEqual([12,21]);
  });
});
