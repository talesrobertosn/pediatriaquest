import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,test,vi} from "vitest";
import {chaveDaPagina} from "../rota";
import {EsperaDaRota,EsperaTurma} from "./EsperaTurma";
import {comecarEspera} from "./espera";
import {Turma} from "./Turma";

test("a passagem de cadastro para login conserva a janela, mas o retorno por e-mail é independente",()=>{
  const login=chaveDaPagina(["conta"]);
  expect(chaveDaPagina(["conta","criar"])).toBe(login);
  expect(chaveDaPagina(["conta","confirmando"])).not.toBe(login);
  expect(chaveDaPagina(["treinar","provas"])).not.toBe(chaveDaPagina(["treinar"]));
});

test("transições rápidas anunciam um único estado sem carregar o personagem",()=>{
  vi.stubGlobal("localStorage",{getItem:()=>null});
  vi.stubGlobal("matchMedia",()=>({matches:false}));
  try{
    const tela=renderToStaticMarkup(createElement(Turma,null,createElement(EsperaTurma,{children:"Abrindo cadernos…"})));
    expect(tela.match(/role="status"/g)).toHaveLength(1);
    expect(tela).toContain("Abrindo cadernos…");
    expect(tela).not.toContain("data-ator");
  }finally{vi.unstubAllGlobals()}
});

test("questão e sessão esperam com o contorno parado, sem personagem",()=>{
  for(const rota of [["sessao","a"],["questao","tep-2019:1"],["treinar","tep-2019"]]){
    const tela=renderToStaticMarkup(createElement(EsperaDaRota,{rota}));
    expect(tela).toContain('data-parado="true"');
    expect(tela).not.toContain("et-cena");
  }
});

test("esperas seguidas contam como uma só, e uma nova começa do zero",()=>{
  vi.useFakeTimers({now:10000});
  try{
    const inicio=comecarEspera.agora(), sair=comecarEspera.entrar(inicio);
    vi.advanceTimersByTime(3000);
    sair();
    vi.advanceTimersByTime(100);
    expect(comecarEspera.agora()).toBe(inicio);
    vi.advanceTimersByTime(2000);
    expect(comecarEspera.agora()).toBe(Date.now());
  }finally{vi.useRealTimers()}
});
