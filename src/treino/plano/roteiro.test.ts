import {test,expect} from "vitest";
import {normalizar} from "../ritmo";
import {roteiro} from "./roteiro";
import type {Dados,Questao} from "../tipos";
const hoje=Date.parse("2026-12-21T12:00:00Z");
const q:Questao[]=Array.from({length:120},(_,i)=>({id:"q"+i,numero:i+1,area:"",tema:i%2?"A":"B",subtema:"",gabarito:"A",
  prova:{id:"tep-2019",ano:2019,nome:"TEP",tipo:"objetiva",total:120,corrigidas:120,fonte:""}}));
const dados:Dados={historico:[],favoritas:[],notas:{}};
test("tempo, folgas, reta final e véspera sem duplicar as novas",()=>{
  const p=roteiro(q,dados,normalizar({minutos:15,dataProva:"2026-12-31",folgas:[0],retaFinal:3,novas:40}),hoje);
  expect(p.dias).toHaveLength(10);
  expect(p.metaNovas).toBe(60);
  expect(new Set(p.dias.flatMap(d=>d.novas)).size).toBe(60);
  expect(p.fora).toBe(60);
  expect(p.dias.slice(-4).every(d=>!d.novas.length)).toBe(true);
});
test("erros e lacunas têm prioridade e o orçamento desconta o que foi respondido",()=>{
  const p=roteiro(q,{...dados,historico:[{id:"q1",resposta:"B",certa:false,data:hoje,modo:"treino",segundos:15}]},normalizar({minutos:15}),hoje);
  expect(p.dias[0].revisar).toEqual(["q1"]);
  expect(p.dias[0].novas).toHaveLength(8);
  expect(p.dias[0].novas[0]).toBe("q3");
});
test("sem prova ou com data inválida preserva plano antigo",()=>{
  expect(normalizar({dataProva:"2026-02-29",limite:20,novas:5})).toMatchObject({dataProva:"",limite:20,novas:5});
  expect(roteiro(q,dados,normalizar({dataProva:"2026-12-21"}),hoje).dias).toHaveLength(0);
});
