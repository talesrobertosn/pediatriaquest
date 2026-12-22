import {beforeEach,afterEach,expect,test,vi} from "vitest";
import {abrirRodada,chaveSessao,chaveSessoes,gravar,progresso,rodadas,selecionarEstudo} from "./historico";
import {lerJornada} from "../componentes/portal/jornada";

const banco=new Map<string,string>();
beforeEach(()=>{
  banco.clear();
  vi.stubGlobal("window",new EventTarget());
  vi.stubGlobal("location",{hash:""});
  vi.stubGlobal("StorageEvent",Event);
  vi.stubGlobal("localStorage",{
    get length(){return banco.size},key:(i:number)=>[...banco.keys()][i]??null,
    getItem:(k:string)=>banco.get(k)??null,setItem:(k:string,v:string)=>banco.set(k,v),removeItem:(k:string)=>banco.delete(k)
  });
  selecionarEstudo(null);
});
afterEach(()=>vi.unstubAllGlobals());

test("cada conta retoma só suas próprias sessões, inclusive no menu",()=>{
  expect(abrirRodada(["a","b"],"treino","Visitante")).toBe(true);
  const visita=rodadas()[0];
  const estado={pos:1,fim:false,inicio:50,itens:{a:{enviada:true}},assinatura:"treino:a|b"};
  gravar(chaveSessao(visita.chave),estado);
  expect(lerJornada().pendente?.titulo).toBe("Visitante");
  selecionarEstudo("ana");
  expect(rodadas()).toEqual([]);
  expect(progresso(visita).pos).toBe(0);
  expect(lerJornada().pendente).toBeNull();
  gravar(chaveSessao("prova-tep-2019"),estado);
  expect(lerJornada().pendente?.destino).toBe("/treinar/tep-2019");
  selecionarEstudo("bia");
  expect(lerJornada().pendente).toBeNull();
  selecionarEstudo(null);
  expect(rodadas()).toEqual([visita]);
  expect(progresso(visita).pos).toBe(1);
  selecionarEstudo("ana");
  expect(lerJornada().pendente?.feitas).toBe(1);
});
test("limite de 30 rodadas remove somente a mais antiga do titular",()=>{
  selecionarEstudo("ana");
  abrirRodada(["q"],"simulado","Antiga");
  const antiga=rodadas()[0];
  gravar(chaveSessao(antiga.chave),{pos:2});
  selecionarEstudo("bia");
  gravar(chaveSessao(antiga.chave),{pos:5});
  selecionarEstudo("ana");
  for(let i=0;i<30;i++)abrirRodada(["q"],"treino","Nova");
  expect(rodadas()).toHaveLength(30);
  expect(location.hash).toBe("#/sessao/"+rodadas()[0].chave);
  expect(progresso(antiga).pos).toBe(0);
  selecionarEstudo("bia");
  expect(progresso(antiga).pos).toBe(5);
});
test("o titular do histórico legado conserva o formato e o visitante não o herda",()=>{
  gravar("ped:estudo:v1",{historico:[],notas:{},favoritas:[]});
  abrirRodada(["a"],"treino","Antiga");
  selecionarEstudo("ana",true);
  expect(chaveSessoes).toBe("ped:rodadas:v1");
  expect(chaveSessao("abc")).toBe("ped-sessao:abc");
  selecionarEstudo(null);
  expect(rodadas()).toEqual([]);
  selecionarEstudo("ana");
  expect(rodadas()[0].titulo).toBe("Antiga");
});
