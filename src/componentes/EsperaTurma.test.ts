import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,test,vi} from "vitest";
import {chaveDaPagina} from "../rota";
import {EsperaTurma} from "./EsperaTurma";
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
