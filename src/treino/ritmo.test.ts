import {expect,test,vi} from "vitest";
import {validarRitmo} from "./backupRitmo";
import {chaveRitmo,lerPlano,normalizar,planoMontado,salvarRitmoRevisao} from "./ritmo";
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
test("mexer no ritmo pela Revisão guarda só o que é dela e não conta como cronograma montado",()=>{
  const gaveta=new Map<string,string>();
  vi.stubGlobal("localStorage",{getItem:(k:string)=>gaveta.get(k)??null,setItem:(k:string,v:string)=>{gaveta.set(k,v)}});
  salvarRitmoRevisao({teto:5,folgas:[0],modo:"leve"});
  expect(planoMontado()).toBe(false);
  expect(lerPlano()).toMatchObject({limite:5,folgas:[0],modo:"leve",minutos:60});
  expect(validarRitmo(JSON.parse(gaveta.get(chaveRitmo)!))).toMatchObject({teto:5,modo:"leve"});
  gaveta.set(chaveRitmo,JSON.stringify(normalizar({minutos:15,teto:30,folgas:[],dataProva:"2027-05-02"})));
  salvarRitmoRevisao({teto:15,folgas:[6],retomadaEm:"2026-12-21"});
  expect(planoMontado()).toBe(true);
  expect(lerPlano()).toMatchObject({limite:10,teto:15,folgas:[6],dataProva:"2027-05-02",retomadaEm:"2026-12-21"});
  expect(()=>validarRitmo(JSON.parse(gaveta.get(chaveRitmo)!))).not.toThrow();
  gaveta.set(chaveRitmo,JSON.stringify({limite:30,folgas:[]}));
  expect(planoMontado()).toBe(true);
  salvarRitmoRevisao({teto:10,folgas:[1]});
  expect(planoMontado()).toBe(true);
  expect(lerPlano()).toMatchObject({limite:10,folgas:[1]});
  vi.unstubAllGlobals();
});
