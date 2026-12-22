import {afterEach,expect,test,vi} from "vitest";
import {abrirComVolta,pontoDeVolta,restaurar} from "./volta";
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
