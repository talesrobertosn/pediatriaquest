import {afterEach,beforeEach,expect,test,vi} from "vitest";
import {createClient} from "@supabase/supabase-js";
import {chaveDados,gravar,selecionarEstudo} from "./historico";
import {coberto,conferirSaida} from "./saidaLocal";
import type {Dados} from "./tipos";

const local:Dados={historico:[{id:"a",data:123,modo:"treino",certa:true,resposta:"A",segundos:2}],
  notas:{a:"lembrar"},favoritas:["a"]};
const remoto={...local,versao:1,aplicativo:"Ped Questões"};
const itens=new Map<string,string>();
const cliente=createClient("https://exemplo.invalid","teste",{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
  global:{fetch:async(_,init)=>init?.method==="GET"?Response.json([{dados:remoto}]):Response.error()}
});
beforeEach(()=>{
  itens.clear();
  vi.stubGlobal("window",new EventTarget());
  vi.stubGlobal("StorageEvent",Event);
  vi.stubGlobal("localStorage",{getItem:(k:string)=>itens.get(k)??null,setItem:(k:string,v:string)=>itens.set(k,v),removeItem:(k:string)=>itens.delete(k)});
  selecionarEstudo(null);
  gravar(chaveDados,{...local,notas:{a:"visitante"}});
  selecionarEstudo("ana");
  gravar(chaveDados,local);
});
afterEach(()=>vi.unstubAllGlobals());

test("uma contagem igual não basta para permitir remoção",()=>{
  expect(coberto(local,{...remoto,notas:{a:"outra"}})).toBe(false);
  expect(coberto(local,{...remoto,favoritas:["b"]})).toBe(false);
  expect(coberto(local,{...remoto,historico:[{...local.historico[0],data:124}]})).toBe(false);
  expect(()=>coberto(local,{...remoto,historico:[{...local.historico[0],resposta:"B"}]})).toThrow();
  expect(coberto(local,{...remoto,aplicativo:"outro"})).toBe(false);
  expect(coberto(local,remoto)).toBe(true);
});
test("só remove após a saída e preserva visitante e outra pessoa",async()=>{
  gravar("ped:estudo:v1:bia",local);
  const chave=chaveDados;
  const limpar=await conferirSaida(cliente,"ana",local);
  expect(limpar?.()).toBe(false);
  expect(itens.has(chave)).toBe(true);
  selecionarEstudo(null);
  expect(limpar?.()).toBe(true);
  expect(itens.has(chave)).toBe(false);
  expect(itens.has("ped:estudo:v1:bia")).toBe(true);
  expect(itens.get(chaveDados)).toContain("visitante");
});
test("não remove depois de outra edição ou um novo login",async()=>{
  const chave=chaveDados;
  const limpar=await conferirSaida(cliente,"ana",local);
  gravar(chave,{...local,notas:{a:"nova"}});
  selecionarEstudo(null);
  expect(limpar?.()).toBe(false);
  gravar(chave,local);
  selecionarEstudo("bia");selecionarEstudo(null);
  expect(limpar?.()).toBe(false);
  expect(itens.has(chave)).toBe(true);
});
test("não aceita sessão diferente, prévia desatualizada ou rede indisponível",async()=>{
  expect(await conferirSaida(cliente,"bia",local)).toBeUndefined();
  expect(await conferirSaida(cliente,"ana",{...local,notas:{}})).toBeUndefined();
  const offline=createClient("https://exemplo.invalid","teste",{
    auth:{persistSession:false},global:{fetch:async()=>new Response(null,{status:403})}
  });
  expect(await conferirSaida(offline,"ana",local)).toBeUndefined();
  expect(itens.has(chaveDados)).toBe(true);
});
