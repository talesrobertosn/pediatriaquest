import {afterEach,beforeEach,expect,test,vi} from "vitest";
import {exportarPessoais,prepararPessoais,unirPessoais} from "./pessoais";
import {chaveFlashcards} from "./progresso";
import {selecionarEstudo} from "../treino/historico";

const banco=new Map<string,string>();
const cartao={id:"meu-"+crypto.randomUUID(),em:100,assunto:"Teste",frente:"Pergunta",verso:"Texto"};
beforeEach(()=>{
  vi.stubGlobal("window",new EventTarget());
  vi.stubGlobal("StorageEvent",Event);
  vi.stubGlobal("localStorage",{getItem:(k:string)=>banco.get(k)??null,setItem:(k:string,v:string)=>banco.set(k,v)});
  selecionarEstudo("ana");
});
afterEach(()=>{selecionarEstudo(null);vi.unstubAllGlobals();banco.clear()});

test("cópias antigas não mudam os cartões e a segunda importação não duplica",()=>{
  expect(prepararPessoais(undefined)).toBeUndefined();
  const arquivo=[{...cartao,extra:"ignorar"}];
  expect(unirPessoais(prepararPessoais(arquivo)!)).toBe(true);
  const repetida=prepararPessoais(arquivo)!;
  expect(repetida.novos).toHaveLength(0);
  expect(unirPessoais(repetida)).toBe(true);
  expect(exportarPessoais()).toEqual([cartao]);
});
test("preserva a versão local e separa o conflito de um cartão novo",()=>{
  unirPessoais(prepararPessoais([cartao])!);
  const outro={...cartao,id:"meu-"+crypto.randomUUID()};
  const conflito={...cartao,verso:"Diferente",em:200};
  const previa=prepararPessoais([outro,conflito])!;
  expect(previa.conflitos).toEqual([conflito]);
  expect(unirPessoais(previa)).toBe(true);
  expect(exportarPessoais()).toEqual([outro,cartao]);
});
test("interrompe quando outra aba edita ou a conta muda",()=>{
  const previa=prepararPessoais([cartao])!;
  banco.set(chaveFlashcards()+":pessoais",JSON.stringify([{...cartao,verso:"Outra aba"}]));
  expect(unirPessoais(previa)).toBe(false);
  selecionarEstudo("bia");
  expect(unirPessoais(previa)).toBe(false);
  expect(exportarPessoais()).toEqual([]);
});
test("recusa identidade inválida, repetição, texto vazio e campos acima dos limites",()=>{
  for(const valor of [null,{},[cartao,cartao],...[{em:-1},{id:"oficial-1"},{assunto:" "},{verso:2},{frente:"x".repeat(20001)}].map(c=>[{...cartao,...c}])])
    expect(()=>prepararPessoais(valor)).toThrow();
  expect(exportarPessoais()).toEqual([]);
});
