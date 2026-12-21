import { expect, test } from "vitest";
import { registros } from "../historico";
import type { Questao,Tentativa } from "../tipos";
import { atividade,analisar,priorizar,resumo,taxa } from "./metricas";

const agora=Date.parse("2026-01-01T02:59:00Z");
const questoes:Questao[]=["a","b","c"].map((id,i)=>({id,numero:i+1,area:"teste",tema:"teste",subtema:"teste",
  prova:{id:"p",nome:"Teste",ano:2025,tipo:"objetiva",total:3,corrigidas:3,fonte:""}}));
const tentativa=(id:string,certa:boolean|null,segundos=30):Tentativa=>({id,certa,segundos,modo:"treino",resposta:"A",data:agora,confianca:"duvida"});
function medir(historico:Tentativa[]) {
  return analisar(questoes,historico,registros({historico,favoritas:[],notas:{}}),agora);
}
test("resposta sem correção fica fora do percentual",()=>{
  expect(resumo([tentativa("a",false),tentativa("b",null),tentativa("a",true)])).toEqual({certas:1,total:2,tentativas:3,distintas:2,segundos:90});
  expect(taxa(0,0)).toBe("Sem dados");
});
test("ignora itens fora do acervo e respeita a meia-noite de Brasília",()=>{
  const a=medir([tentativa("x",true),tentativa("a",false)]);
  expect(a.tentativas.length).toBe(1);
  expect(atividade(a.tentativas,"2025-12-31").ultimos[27].tentativas).toBe(1);
  expect(a.itens[0].devida).toBe(true);
});
test("acerto após erro mantém histórico e reagenda pela confiança",()=>{
  const a=medir([tentativa("a",false),tentativa("a",true),tentativa("b",false)]);
  expect(a.itens[0]).toMatchObject({erros:1,devida:false,proxima:"2026-01-03"});
  expect(priorizar(a.itens).map(e=>e.q.id)).toEqual(["c","b","a"]);
});
test("a última revisão correta encerra o ciclo",()=>{
  const a=medir(Array.from({length:5},()=>tentativa("c",true)));
  expect(a.itens[2]).toMatchObject({devida:false,dominada:true});
});
