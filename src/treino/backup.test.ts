import {describe, expect, test} from "vitest";
import {importar} from "./Backup";
import {acrescentar, registros} from "./historico";
import {dominada, revisarHoje} from "../estado/revisao";
import type {Dados, Questao, Prova, Tentativa} from "./tipos";

const data=Date.UTC(2024,0,1,12);
const dia=86400000;
const prova:Prova={id:"exemplo",ano:2024,nome:"Teste",tipo:"objetiva",total:3,corrigidas:1,fonte:""};
const modelo:Questao={id:"exemplo:1",prova,numero:1,alternativas:["a","b","c","d"],gabarito:"B",area:"",tema:"",subtema:""};
const banco:Questao[]=[
  modelo,
  {...modelo,id:"externa:1",prova:{...prova,id:"externa",tipo:"externa"},alternativas:undefined,letras:"ABCDE",gabarito:null},
  {...modelo,id:"livre:1",prova:{...prova,id:"livre",tipo:"discursiva"},alternativas:undefined,gabarito:null}
];
const mapa=new Map(banco.map(q=>[q.id,q]));
const tentativa:Tentativa={id:modelo.id,resposta:"B",certa:true,data,modo:"treino",segundos:42,confianca:"duvida"};
const vazio:Dados={historico:[],favoritas:[],notas:{}};
const copia={...vazio,aplicativo:"Ped Questões",versao:1,historico:[tentativa]};
const ler=(campos:Record<string,unknown>)=>importar(JSON.stringify({...copia,...campos}),mapa);
const uma=(campos:Record<string,unknown>)=>ler({historico:[{...tentativa,...campos}]});

describe("Validar uma cópia do Ped Questões",()=>{
  test("preserva notas e favoritas, descartando dados estranhos",()=>{
    const dados={historico:[tentativa],favoritas:[modelo.id],notas:{[modelo.id]:"Observação"}};
    expect(ler({...dados,outro:"ignorar"})).toEqual(dados);
    expect(ler(vazio)).toEqual(vazio);
  });
  test("recalcula as respostas sem confiar na nota importada",()=>{
    expect(uma({resposta:"B",certa:false}).historico[0].certa).toBe(true);
    expect(uma({resposta:"D",certa:true}).historico[0].certa).toBe(false);
  });
  test("preserva respostas sem nota como não corrigidas",()=>{
    const d=uma({id:"livre:1",resposta:"Texto livre",certa:null});
    expect(d.historico[0].certa).toBeNull();
    // Na discursiva a nota é a autoavaliação da pessoa, e a cópia a preserva.
    expect(uma({id:"livre:1",resposta:"Texto livre",certa:false,confianca:"seguro"}).historico[0].certa).toBe(false);
    expect(revisarHoje(registros(d)["livre:1"])).toBe(false);
    expect(uma({id:"externa:1",resposta:"E"}).historico[0].certa).toBeNull();
  });
  test("não aceita uma cópia inválida nem parcialmente",()=>{
    expect(()=>importar("arquivo inválido",mapa)).toThrow();
    expect(()=>ler({historico:[tentativa,{...tentativa,id:"removida"}]})).toThrow();
  });
  test.each([
    {aplicativo:"Outro"}, {versao:2}, {versao:"1"}, {historico:{}}, {historico:null},
    {favoritas:"exemplo:1"}, {favoritas:["ausente"]}, {favoritas:[null]},
    {notas:null}, {notas:[]}, {notas:{"ausente":"nota"}}, {notas:{[modelo.id]:false}},
  ])("rejeita raiz inválida %#",campos=>expect(()=>ler(campos)).toThrow());
  test.each([
    {id:"ausente"},{id:1},{resposta:"E"},{resposta:"AB"},{resposta:""},{resposta:"b"},
    {resposta:2},{data:0},{data:-1},{data:1.5},{data:"ontem"},{data:Date.now()+2*dia},
    {segundos:-1},{segundos:null},{segundos:"20"},{modo:"outro"},{confianca:"alta"},
    {id:"externa:1",resposta:"Z"}
  ])("rejeita tentativa inválida %#",campos=>expect(()=>uma(campos)).toThrow());
});
describe("Reconstrução do histórico e das revisões",()=>{
  test("importar duas vezes preserva ordem e não infla o progresso",()=>{
    const erro=uma({data:data-dia,resposta:"A"}).historico[0];
    const novas=[tentativa,erro];
    const umaVez=acrescentar(vazio,novas);
    const duas=acrescentar(umaVez,novas);
    expect(duas.historico).toEqual([erro,tentativa]);
    expect(registros(duas)[modelo.id]).toMatchObject({tentativas:2,erros:1,acertos:1,p:"A",m:"B",proximaRevisao:data+3*dia});
    expect(vazio.historico).toEqual([]);
  });
  test.each([["chute",1],["duvida",3],["seguro",10]] as const)("agenda a primeira revisão com %s",(confianca,n)=>{
    const r=registros(uma({confianca}))[modelo.id];
    expect(revisarHoje(r,data+n*dia-1)).toBe(false);
    expect(revisarHoje(r,data+n*dia)).toBe(true);
  });
  test("um erro depois do domínio reinicia o ciclo e preserva os totais",()=>{
    const acertos=Array.from({length:9},(_,i)=>({...tentativa,data:data+i*dia}));
    const antes=registros(ler({historico:acertos}))[modelo.id];
    expect(dominada(antes)).toBe(true);
    expect(antes.historico).toHaveLength(8);
    const depois=registros(ler({historico:[...acertos,{...tentativa,resposta:"A",data:data+10*dia}]}))[modelo.id];
    expect(depois).toMatchObject({acertos:9,erros:1,sequencia:0,tentativas:10});
    expect(revisarHoje(depois,data+10*dia)).toBe(true);
  });
});
test("recusa respostas discursivas em branco",()=>{
  expect(()=>uma({id:"livre:1",resposta:" \t\n "})).toThrow();
});
test("ao unir o histórico local à cópia, preserva a resposta local em conflito",()=>{
  const copiaAntiga=uma({resposta:"A"});
  const local=[tentativa,{...tentativa,id:"externa:1",certa:null}];
  expect(acrescentar(copiaAntiga,local).historico).toEqual(local);
});
