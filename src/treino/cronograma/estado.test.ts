import {beforeEach,expect,test,vi} from "vitest";
import {chaveAntiga,chaveEstado,exportarCronograma,gravarEstado,importarCronograma,lerEstado,migrarV1,normalizarEstado,normalizarOpcoes} from "./estado";
import {chaveRitmo,normalizar} from "../ritmo";
import * as conta from "../situacaoConta";
import {abrirGaveta,fecharGaveta} from "../modelo/gaveta";

let guardado=new Map<string,string>();
beforeEach(()=>{
  guardado=new Map();
  vi.stubGlobal("localStorage",{getItem:(k:string)=>guardado.get(k)??null,setItem:(k:string,v:string)=>{guardado.set(k,v)},removeItem:(k:string)=>{guardado.delete(k)}});
});
const H="2026-12-21";

test("migra ped:cronograma:v1 sem perder começo, vista, aviso visto nem a leitura do dia",()=>{
  guardado.set(chaveAntiga,JSON.stringify({inicio:"2026-12-01",vista:"mes",tour:true,leitura:"2026-12-20"}));
  const e=lerEstado();
  expect(e).toMatchObject({v:2,inicio:"2026-12-01",vista:"mes",tour:true,marcas:{"2026-12-20":{leitura:true}},reservas:{},sessoes:[]});
  expect(e.opcoes).toEqual(normalizarOpcoes());
  // O novo formato foi gravado e o antigo continua onde estava.
  expect(JSON.parse(guardado.get(chaveEstado)!)).toMatchObject({v:2,inicio:"2026-12-01"});
  expect(guardado.has(chaveAntiga)).toBe(true);
  // Na segunda leitura vale o formato novo, mesmo que o antigo mude.
  guardado.set(chaveAntiga,JSON.stringify({inicio:"2020-01-01"}));
  expect(lerEstado().inicio).toBe("2026-12-01");
});
test("formato antigo vazio, estranho ou ausente vira um estado vazio válido",()=>{
  expect(migrarV1({tour:true})).toMatchObject({v:2,tour:true,marcas:{}});
  expect(migrarV1({inicio:"ontem",vista:"ano",leitura:5}).inicio).toBeUndefined();
  expect(migrarV1(null).sessoes).toEqual([]);
  expect(lerEstado()).toMatchObject({v:2,marcas:{},atualizadoEm:0});
  expect(guardado.size).toBe(0);
});
test("normalização descarta o que não é dado do cronograma",()=>{
  const e=normalizarEstado({opcoes:{diasLeves:[2,2,9,"x"],qtdLeve:7,semanasDificeis:["2026-12-21","lixo"],diaErros:8,provaExtra:{nome:" <b>Prova  X</b> ",data:"2027-02-30"},comecarPor:"",dominadas:["A","A",3]},
    marcas:{"2026-12-21":{leitura:true,mini:"feito",meta:{total:10.4,novas:-3,desconto:"x"}},lixo:{leitura:true}},
    reservas:{"2026-12-25":{em:5,ids:["q1","q1",""]},"2026-12-26":{ids:["q2"]}},
    sessoes:[{chave:"a",tipo:"dia",dia:H,n:3,inicio:1},{chave:"b",tipo:"qualquer",dia:H}]});
  expect(e.opcoes).toEqual({diasLeves:[2],qtdLeve:15,semanasDificeis:["2026-12-21"],diaErros:null,provaExtra:null,comecarPor:null,dominadas:["A"]});
  expect(e.marcas).toEqual({"2026-12-21":{leitura:true,meta:{total:10,novas:0,desconto:0}}});
  expect(e.reservas).toEqual({"2026-12-25":{em:5,ids:["q1"]}});
  expect(e.sessoes).toEqual([{chave:"a",tipo:"dia",dia:H,alvo:H,n:3,inicio:1}]);
  expect(normalizarOpcoes({provaExtra:{nome:"Prova de residência",data:"2027-01-10"}}).provaExtra).toEqual({nome:"Prova de residência",data:"2027-01-10"});
});
test("gravar carimba a alteração e poda o que tem mais de 45 dias",()=>{
  const e=normalizarEstado({marcas:{"2026-10-01":{leitura:true},"2026-12-20":{leitura:true}},reservas:{"2026-10-02":{em:1,ids:["q1"]}},opcoes:{semanasDificeis:["2026-09-07","2026-12-21"]}});
  const novo=gravarEstado(e,H,1000)!;
  expect(novo.atualizadoEm).toBe(1000);
  expect(Object.keys(novo.marcas)).toEqual(["2026-12-20"]);
  expect(novo.reservas).toEqual({});
  expect(novo.opcoes.semanasDificeis).toEqual(["2026-12-21"]);
  expect(gravarEstado(novo,H,500)!.atualizadoEm).toBe(1001);
});
test("exporta plano, opções e marcas num objeto só e importa em outro aparelho",()=>{
  guardado.set(chaveRitmo,JSON.stringify({dataProva:"2027-03-01",minutos:60,novas:10,folgas:[0],teto:30,retaFinal:7,limite:30}));
  gravarEstado(normalizarEstado({inicio:"2026-12-01",vista:"mes",tour:true,opcoes:{diasLeves:[3],diaErros:6},marcas:{[H]:{leitura:true,meta:{total:12,novas:10,desconto:0}}},
    reservas:{"2026-12-25":{em:9,ids:["q1"]}},sessoes:[{chave:"a",tipo:"dia",dia:H,n:3,inicio:1}],planejada:{em:"2026-12-01",novas:10}}),H,2000);
  const pacote=exportarCronograma();
  expect(pacote).toMatchObject({formato:"ped-cronograma",v:2,atualizadoEm:2000,inicio:"2026-12-01",plano:{dataProva:"2027-03-01",minutos:60,folgas:[0]},
    opcoes:{diasLeves:[3],diaErros:6},marcas:{[H]:{leitura:true}},reservas:{"2026-12-25":{em:9,ids:["q1"]}},planejada:{novas:10}});
  // O que é só do aparelho não viaja.
  expect(pacote).not.toHaveProperty("sessoes");
  expect(pacote).not.toHaveProperty("vista");
  expect(pacote).not.toHaveProperty("tour");

  // Outro aparelho, com vista e sessões próprias e um cronograma mais antigo.
  guardado=new Map();
  gravarEstado(normalizarEstado({vista:"semana",sessoes:[{chave:"local",tipo:"mini",dia:H,n:30,inicio:1}],opcoes:{diaErros:1}}),H,1500);
  expect(importarCronograma(JSON.parse(JSON.stringify(pacote)),H)).toBe("ok");
  const e=lerEstado();
  expect(e).toMatchObject({inicio:"2026-12-01",vista:"semana",atualizadoEm:2000,opcoes:{diasLeves:[3],diaErros:6},planejada:{novas:10}});
  expect(e.sessoes.map(s=>s.chave)).toEqual(["local"]);
  expect(JSON.parse(guardado.get(chaveRitmo)!)).toMatchObject({dataProva:"2027-03-01",minutos:60});
  // Atualização antiga (ou a mesma de novo) é recusada, a não ser à força.
  expect(importarCronograma(pacote,H)).toBe("antigo");
  expect(importarCronograma({...pacote,atualizadoEm:1000,opcoes:{diaErros:2}},H)).toBe("antigo");
  expect(lerEstado().opcoes.diaErros).toBe(6);
  expect(importarCronograma({...pacote,atualizadoEm:1000,opcoes:{diaErros:2}},H,true)).toBe("ok");
  expect(lerEstado().opcoes.diaErros).toBe(2);
});
test("importação recusa formato desconhecido e plano inválido sem tocar no que está salvo",()=>{
  gravarEstado(normalizarEstado({inicio:"2026-12-01"}),H,10);
  const antes=guardado.get(chaveEstado);
  expect(importarCronograma(null,H)).toBe("invalido");
  expect(importarCronograma({formato:"outro",v:2,atualizadoEm:99},H)).toBe("invalido");
  expect(importarCronograma({formato:"ped-cronograma",v:3,atualizadoEm:99},H)).toBe("invalido");
  expect(importarCronograma({formato:"ped-cronograma",v:2,atualizadoEm:99,plano:{minutos:7}},H)).toBe("invalido");
  expect(guardado.get(chaveEstado)).toBe(antes);
  // Sem plano no pacote (cronograma abandonado no outro aparelho), o plano local sai.
  guardado.set(chaveRitmo,JSON.stringify({minutos:60}));
  expect(importarCronograma({formato:"ped-cronograma",v:2,atualizadoEm:99,plano:null},H)).toBe("ok");
  expect(guardado.has(chaveRitmo)).toBe(false);
});

test("falha no primeiro plano desfaz a criação do ritmo e permite nova tentativa",()=>{
  const plano=normalizar({minutos:15,folgas:[1]});
  const estado=normalizarEstado({});
  vi.spyOn(localStorage,"setItem").mockImplementationOnce((k,v)=>{guardado.set(k,v)})
    .mockImplementationOnce(()=>{throw new DOMException("X","QuotaExceededError")});
  expect(gravarEstado(estado,H,1,plano)).toBeNull();
  expect(guardado.size).toBe(0);
  expect(gravarEstado(estado,H,2,plano)).toMatchObject({atualizadoEm:2});
  expect(guardado.has(chaveEstado)).toBe(true);
  expect(JSON.parse(guardado.get(chaveRitmo)!)).toEqual(plano);
});

test("na demonstração as duas partes do ajuste ficam somente em memória",()=>{
  const valores=new Map<string,unknown>();
  vi.stubGlobal("location",{hash:"#/cronograma"});
  const visitante=vi.spyOn(conta,"exigeConta").mockReturnValue(true);
  abrirGaveta("cronograma",valores);
  try{
    const plano=normalizar({minutos:15,folgas:[1]});
    const salvo=gravarEstado(normalizarEstado({}),H,1,plano);
    expect(valores.get(chaveRitmo)).toEqual(plano);
    expect(valores.get(chaveEstado)).toEqual(salvo);
    expect(guardado.size).toBe(0);
  }finally{fecharGaveta(valores);visitante.mockRestore();vi.unstubAllGlobals()}
});
