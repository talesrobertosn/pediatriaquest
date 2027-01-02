import {expect,it} from "vitest";
import {tempoOculto,cronometrar,prazoEsgotado,type Estado} from "./motor";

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
it("permite pausar até o último milissegundo e mantém o saldo durante a suspensão",()=>{
  const parcial=cronometrar(base,{id:"Z"},26000,10000);
  expect(prazoEsgotado(parcial,60999)).toBe(false);
  expect(prazoEsgotado(parcial,61000)).toBe(true);
  expect(prazoEsgotado(parcial,111000)).toBe(true);
  expect(prazoEsgotado({...parcial,limite:0},111000)).toBe(false);
  expect(prazoEsgotado({...parcial,pausada:true},201000)).toBe(false);
  const volta={...parcial,inicio:201000};
  expect(prazoEsgotado(volta,235999)).toBe(false);
  expect(prazoEsgotado(volta,236000)).toBe(true);
});
it("separa tempos visíveis após três ausências e troca de ID",()=>{
  const troca=cronometrar(base,{id:"Z"},16000,tempoOculto(base,6000,11000));
  const oculto=tempoOculto(troca,26000,36000)+tempoOculto(troca,56000,96000);
  const fim=cronometrar(troca,{id:"Y"},96000,oculto);
  expect([fim.decorrido,fim.itens.Z.tempo,fim.itens.Y.tempo]).toEqual([60000,10000,30000]);
});
