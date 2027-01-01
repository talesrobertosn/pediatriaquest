import {expect,it} from "vitest";
import {tempoOculto,cronometrar,type Estado} from "./motor";

const base:Estado={inicio:1000,limite:60000,decorrido:0,pos:0,assinatura:"simulado:Z",itens:{},pausada:false,fim:false};
it("desconta apenas a parte oculta anterior ao fim do simulado",()=>{
  const oculto=tempoOculto(base,51000,91000);
  expect(oculto).toBe(10000);
  const fim=cronometrar(base,{id:"Z"},91000,oculto);
  expect(fim.decorrido).toBe(60000);
  expect(fim.itens.Z.tempo).toBe(50000);
  expect(tempoOculto(base,62000,91000)).toBe(0);
});
it("recarga após o prazo preserva o tempo medido e não reabre a sessão encerrada",()=>{
  const salvo=cronometrar(base,{id:"Z"},31000);
  const e:Estado=JSON.parse(JSON.stringify(salvo));
  const fim=cronometrar(e,{id:"Z"},82000,tempoOculto(e,e.inicio,82000));
  expect(fim.itens.Z.tempo).toBe(30000);
  expect(fim.decorrido).toBe(60000);
  const encerrada={...fim,fim:true};
  expect(cronometrar(encerrada,{id:"Z"},99000)).toBe(encerrada);
});
it("pausa não consome o prazo e o treino sem limite continua descontando toda a ausência",()=>{
  const pausa={...base,pausada:true};
  expect(tempoOculto(pausa,1000,80000)).toBe(0);
  expect(cronometrar(pausa,{id:"Z"},80000)).toBe(pausa);
  const volta={...base,inicio:80000};
  expect(tempoOculto(volta,70000,82000)).toBe(2000);
  expect(tempoOculto({...base,limite:0},10000,90000)).toBe(80000);
});
