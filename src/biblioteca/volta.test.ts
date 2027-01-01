import {afterEach,expect,test,vi} from "vitest";
import {abrirComVolta,guardarRecarga,lerRecarga,prepararRecarga,pontoDeVolta,restaurar} from "./volta";
import type {MouseEvent} from "react";

afterEach(()=>vi.unstubAllGlobals());

test.each([false,true])("restaura apenas a entrada correta e mantém a origem anterior, leitor=%s",leitor=>{
  const origem=leitor?"#/resumos/asma?bloco=b5":"#/sessao/treino";
  const endereco={hash:origem};
  const anterior={pedOrigem:"#/questao/tep-2018:14"};
  const historico={state:anterior,replaceState:vi.fn((s)=>{historico.state=s})};
  vi.stubGlobal("location",endereco);
  vi.stubGlobal("history",historico);
  vi.stubGlobal("window",{scrollY:1070,scrollTo:vi.fn()});
  const detalhes=[{open:false},{open:true}];
  const raiz={scrollTop:240,scrollLeft:700,scrollTo:vi.fn(),querySelectorAll:()=>detalhes,querySelector:()=>null};
  const destino=leitor?"#/questao/tep-2019:1":"#/resumos/asma";
  const evento={target:{closest:()=>({getAttribute:()=>destino})},currentTarget:raiz,preventDefault:vi.fn()};
  abrirComVolta(evento as unknown as MouseEvent<HTMLElement>,"id",leitor?raiz as unknown as HTMLElement:undefined);
  expect(endereco.hash).toBe(destino);
  expect(historico.state).toEqual({pedOrigem:origem});
  historico.state=historico.replaceState.mock.calls[0][0];
  expect(pontoDeVolta("outra")).toBeUndefined();
  detalhes[1].open=false;
  restaurar(pontoDeVolta("id")!,raiz as unknown as HTMLElement,leitor);
  expect(detalhes[1].open).toBe(true);
  expect((leitor?raiz:window).scrollTo).toHaveBeenCalledWith({top:leitor?240:1070,left:leitor?700:0,behavior:"instant"});
  expect(historico.state).toEqual(anterior);
});

test("a recarga mantém a posição apenas para a mesma sessão, conta, rota e item",()=>{
  const mapa=new Map<string,string>();
  vi.stubGlobal("sessionStorage",{getItem:(k:string)=>mapa.get(k),setItem:(k:string,v:string)=>mapa.set(k,v),removeItem:(k:string)=>mapa.delete(k)});
  const entrada={type:"navigate"};
  vi.stubGlobal("performance",{getEntriesByType:()=>[entrada]});
  const endereco={hash:"#/sessao/x"};
  vi.stubGlobal("location",endereco);
  vi.stubGlobal("window",{scrollY:1850});
  const historico={state:{pedOrigem:"#/a"},replaceState:vi.fn((s)=>{historico.state=s})};
  vi.stubGlobal("history",historico);
  const vista={leitura:true,naProva:false};
  guardarRecarga("a:x","i",{querySelectorAll:()=>[{open:false},{open:true}]} as unknown as Element,vista);
  expect(lerRecarga("a:x","i")).toBeUndefined();
  entrada.type="reload";
  expect(lerRecarga("b:x","i")).toBeUndefined();
  expect(lerRecarga("a:y","i")).toBeUndefined();
  expect(lerRecarga("a:x","j")).toBeUndefined();
  endereco.hash="#/sessao/y";
  expect(lerRecarga("a:x","i")).toBeUndefined();
  endereco.hash="#/sessao/x";
  prepararRecarga(lerRecarga("a:x","i"));
  expect(pontoDeVolta("i")).toEqual({id:"i",topo:1850,esquerda:0,vista,abertos:[1]});
  expect(historico.state.pedOrigem).toBe("#/a");
  expect(mapa.size).toBe(0);
});

test("ignora histórico incompleto e aceita uma posição recuperada válida",()=>{
  const ponto={id:"Z",topo:100,esquerda:0,abertos:[1]};
  const historico={state:{pedOrigem:"#/X",pedPonto:{id:"Z",topo:100}},replaceState:vi.fn((s)=>{historico.state=s})};
  vi.stubGlobal("history",historico);
  expect(pontoDeVolta("Z")).toBeUndefined();
  prepararRecarga(ponto);
  expect(pontoDeVolta("Z")).toEqual(ponto);
  expect(historico.state.pedOrigem).toBe("#/X");
});

test("uma restauração tardia não consome a nova entrada mesmo com o mesmo ID",()=>{
  const ponto={id:"Z",topo:100,esquerda:0,abertos:[0]};
  const historico={state:{pedPonto:ponto},replaceState:vi.fn()};
  vi.stubGlobal("history",historico);
  const anterior=pontoDeVolta("Z")!;
  historico.state={pedPonto:{...ponto,topo:200}};
  const raiz={scrollTo:vi.fn(),querySelectorAll:vi.fn(()=>[])};
  restaurar(anterior,raiz as unknown as HTMLElement,true);
  expect(raiz.scrollTo).not.toHaveBeenCalled();
  expect(raiz.querySelectorAll).not.toHaveBeenCalled();
  expect(historico.replaceState).not.toHaveBeenCalled();
  expect(pontoDeVolta("Z")?.topo).toBe(200);
});
