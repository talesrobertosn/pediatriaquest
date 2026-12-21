import {expect,test} from "vitest";
import {distribuirRevisoes,idsRevisaoHoje,inicioDia} from "../estado/planoRevisao";
import {proximoRegistro} from "../estado/revisao";
import {atualizar,estadoInicial,iniciar} from "./sessao/pomodoro";
const agora=Date.parse("2026-12-21T17:00:00Z");
const hoje=inicioDia(agora);
const dia=86400000;
const erro=proximoRegistro(undefined,false,agora);
const acerto=proximoRegistro(undefined,true,agora-dia,"chute");
test("prioriza erros e preserva os registros ao redistribuir revisões",()=>{
  const r={a:acerto,b:erro,c:proximoRegistro(undefined,null,agora)};
  const plano={limite:1,folgas:[2]};
  const fila=distribuirRevisoes(r,plano,7,agora);
  expect(fila.get(hoje)?.map(i=>i.id)).toEqual(["b"]);
  expect(fila.get(hoje+dia)).toBeUndefined();
  expect(fila.get(hoje+2*dia)?.[0]).toMatchObject({id:"a",redistribuida:true});
  expect(r.a.proximaRevisao).toBe(agora);
  expect([...idsRevisaoHoje(r,plano,agora)]).toEqual(["b"]);
});
test("folga adia erros e acertos sem perder itens",()=>{
  const fila=distribuirRevisoes({a:acerto,b:erro},{limite:null,folgas:[1]},7,agora);
  expect(fila.get(hoje)).toBeUndefined();
  expect(fila.get(hoje+dia)).toHaveLength(2);
});
test("considera o teto já gasto em revisões hoje",()=>{
  const refeita=proximoRegistro(erro,true,agora);
  expect(idsRevisaoHoje({x:refeita,y:erro},{limite:1,folgas:[]},agora).size).toBe(0);
});
test("Pomodoro em segundo plano atravessa a pausa sem inventar ciclos",()=>{
  const e=iniciar(estadoInicial(),agora);
  expect(atualizar(e,agora+25*60000).estado.fase).toBe("pausa");
  expect(atualizar(e,agora+65*60000).estado).toMatchObject({ciclos:1,fase:"foco",fimEm:null});
});
