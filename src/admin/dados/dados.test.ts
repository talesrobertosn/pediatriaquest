import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,expect,test} from "vitest";
import {PRECOS} from "../../../supabase/functions/_shared/precos";
import type {Pessoa} from "../pessoas";
import {decimal,reais,somar,tabelaDePrecos,valorMensal} from "./dinheiro";
import {comAcesso,faltaPorDia,funil,porPeriodo,recebido,resumoAssinantes,ritmo} from "./calculos";
import {definicoes,lerFonte,type Assinante,type Cobranca,type IdFonte} from "./fontes";
import {andarMes,diaDe,diasNoMes,segundaDe} from "./tempo";
import {Mostrar} from "../ui/kit";
import {promessaAssinantes} from "../modulos/Assinantes";

const agora=new Date("2026-12-23T15:00:00Z");
const cobranca=(c:Partial<Cobranca>):Cobranca=>({id:"c",conta:null,nome:null,email:null,plano:"mensal",centavos:PRECOS.mensal.centavos,devolvidos:0,situacao:"aprovada",meio:"pix",criada:"2026-12-01T12:00:00Z",paga:"2026-12-01T12:00:00Z",primeira:true,motivo:null,...c});
const assinante=(a:Partial<Assinante>):Assinante=>({id:"a",conta:"x",nome:null,email:null,plano:"mensal",situacao:"ativa",meio:"cartao",centavos:PRECOS.mensal.centavos,inicio:"2026-12-01T12:00:00Z",vence:"2027-01-01T12:00:00Z",renova:true,cancelada:null,motivo:null,...a});

describe("Dinheiro em centavos",()=>{
  test("Soma exata e recusa de valor quebrado",()=>{
    expect(somar([10,20])).toBe(30);
    expect(somar([])).toBe(0);
    expect(()=>somar([0.1])).toThrow();
    expect(()=>somar([Number.MAX_SAFE_INTEGER,1])).toThrow();
    expect(reais(123456).replace(/\s/g," ")).toBe("R$ 1.234,56");
    expect([decimal(5),decimal(7980),decimal(-150)]).toEqual(["0,05","79,80","-1,50"]);
  });
  test("Os preços da tela são os de precos.ts",()=>{
    expect(tabelaDePrecos().map(p=>[p.id,p.centavos,p.meses])).toEqual(Object.entries(PRECOS).map(([id,p])=>[id,p.centavos,p.meses]));
  });
  test("Valor por mês divide cada plano pelos meses sem perder centavos",()=>{
    expect(valorMensal([{plano:"semestral",centavos:100},{plano:"semestral",centavos:100},{plano:"semestral",centavos:100}])).toBe(50);
    expect(valorMensal([{plano:"anual",centavos:PRECOS.anual.centavos}])).toBe(Math.round(PRECOS.anual.centavos/12));
  });
  test("Recebido desconta devolução e ignora pendente, recusada e contestada",()=>{
    const r=recebido([
      cobranca({centavos:1000}),cobranca({centavos:500,devolvidos:200,primeira:false}),cobranca({centavos:900,devolvidos:900,situacao:"estornada"}),
      cobranca({centavos:7000,situacao:"contestada"}),cobranca({centavos:7000,situacao:"pendente",paga:null}),
      cobranca({centavos:300,paga:"2026-11-10T12:00:00Z"}),cobranca({centavos:400,paga:"2026-11-28T12:00:00Z"}),cobranca({centavos:50,paga:"2026-12-23T13:00:00Z"})
    ],agora);
    expect(r).toMatchObject({mes:1350,hoje:50,semana:50,anterior:700,anteriorAteODia:300,total:2050});
    expect(r.meses.map(m=>[m.mes,m.primeiras,m.renovacoes])).toEqual([["2026-11",700,0],["2026-12",1050,300]]);
  });
  test("O mês vira à meia-noite de Brasília",()=>{
    expect(recebido([cobranca({centavos:100,paga:"2026-12-01T02:59:00Z"})],agora)).toMatchObject({mes:0,anterior:100});
  });
  test("Cancelada vale até vencer e atrasada não conta como paga",()=>{
    expect(comAcesso(assinante({situacao:"cancelada"}),+agora)).toBe(true);
    expect(comAcesso(assinante({vence:"2026-12-01T00:00:00Z"}),+agora)).toBe(false);
    const r=resumoAssinantes([assinante({}),assinante({situacao:"cancelada",renova:false}),assinante({situacao:"atrasada"}),assinante({situacao:"recusada"})],+agora);
    expect([r.vigentes.length,r.renovam,r.saem,r.atrasadas,r.mensal]).toEqual([2,1,1,1,2*PRECOS.mensal.centavos]);
  });
});

describe("Contas de tempo e crescimento",()=>{
  test("Dia, semana e mês no horário de Brasília",()=>{
    expect(diaDe("2026-12-23T02:00:00Z")).toBe("2026-12-22");
    expect([segundaDe("2026-12-23"),segundaDe("2026-12-27"),andarMes("2026-01",-1),diasNoMes("2028-02")]).toEqual(["2026-12-21","2026-12-21","2025-12",29]);
    expect(porPeriodo(["2026-12-23T12:00:00Z","2026-12-23T01:00:00Z","2020-01-01"],"dia",2,agora).map(p=>[p.chave,p.valor])).toEqual([["2026-12-22",1],["2026-12-23",1]]);
    expect(porPeriodo(["2026-11-30T12:00:00Z"],"mes",2,agora).map(p=>p.valor)).toEqual([1,0]);
  });
  test("Cada etapa do funil cabe na anterior",()=>{
    const p=(confirmado:boolean,tentativas:number,questoes:number)=>({confirmado,tentativas,questoes}) as Pessoa;
    expect(funil([p(true,80,60),p(true,1,1),p(true,0,0),p(false,90,90)]).map(e=>e.valor)).toEqual([4,3,2,1]);
  });
  test("Projeção só a partir do terceiro dia, e falta por dia contando hoje",()=>{
    expect(ritmo(2,new Date("2026-12-02T15:00:00Z")).projecao).toBeNull();
    expect(ritmo(23,agora).projecao).toBe(31);
    expect(faltaPorDia(32,23,agora)).toEqual({falta:9,porDia:1});
    expect(faltaPorDia(10,23,agora).falta).toBe(0);
  });
});

describe("Leitura do servidor",()=>{
  const responder=(data:unknown,code?:string)=>async()=>({data,error:code?{code}:null});
  const todas=Object.keys(definicoes) as IdFonte[];
  test("Função que não existe vira ausente em todas as fontes",async()=>{
    for(const id of todas)for(const c of ["PGRST202","42883"])expect(await lerFonte(id,responder(null,c))).toEqual({estado:"ausente"});
  });
  test("42501 é restrito, e erro, queda ou formato errado é falha, nunca zero",async()=>{
    for(const id of todas){
      expect(await lerFonte(id,responder(null,"42501"))).toEqual({estado:"restrito"});
      expect(await lerFonte(id,responder(null,"57014"))).toEqual({estado:"falha"});
      expect(await lerFonte(id,async()=>{throw Error("rede")})).toEqual({estado:"falha"});
      for(const ruim of [null,"x",[{}]])expect(await lerFonte(id,responder(ruim))).toEqual({estado:"falha"});
    }
  });
  test("Dado conforme o contrato passa, e valor quebrado ou devolução maior que a cobrança não",async()=>{
    expect((await lerFonte("assinantes",responder([assinante({})]))).estado).toBe("pronto");
    expect((await lerFonte("cobrancas",responder([cobranca({})]))).estado).toBe("pronto");
    expect((await lerFonte("cobrancas",responder([]))).estado).toBe("pronto");
    for(const c of [{centavos:79.8},{devolvidos:999999},{plano:"vitalicio" as "mensal"}])expect((await lerFonte("cobrancas",responder([cobranca(c)]))).estado).toBe("falha");
  });
});

describe("O que a tela diz",()=>{
  const tela=(vista:Parameters<typeof Mostrar>[0]["vista"])=>renderToStaticMarkup(createElement(Mostrar<unknown>,{vista,promessa:promessaAssinantes,children:():ReactNode=>"DADO"}));
  test("Sem a função, Ainda não ligado e nenhum valor",()=>{
    const html=tela({estado:"ausente"}),texto=html.replace(/<[^>]+>/g," ").replace("vencem em 30 dias","");
    expect(texto).toContain("Ainda não ligado");
    expect(texto).not.toMatch(/\d|R\$|DADO/);
  });
  test("Falha e restrito não mostram número nem prometem dado",()=>{
    expect(tela({estado:"falha"})).toContain("Não foi possível carregar");
    expect(tela({estado:"restrito"})).toContain("Acesso restrito");
    expect(tela({estado:"falha"}).replace(/<[^>]+>/g," ")).not.toMatch(/\d/);
    expect(tela({estado:"pronto",dados:[]})).toBe("DADO");
  });
});
