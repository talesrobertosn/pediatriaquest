import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,test} from "vitest";
import {roteiro} from "../plano/roteiro";
import {normalizar} from "../ritmo";
import {Calendario} from "./Calendario";

test.each(["semana","mes"] as const)("impressão da semana na virada do ano, vista %s",vistaSalva=>{
  const plano=normalizar({dataProva:"2027-02-01",folgas:[0]});
  const p=roteiro([],{historico:[],favoritas:[],notas:{}},plano,Date.parse("2027-01-01T12:00:00Z"));
  const html=renderToStaticMarkup(createElement(Calendario,{
    p,plano,marcas:{},opcoes:p.opcoes,feitos:new Map(),inicio:"2026-12-01",porId:new Map(),resumos:[],lidos:[],
    vistaSalva,aoMudarVista:()=>{},botaoHoje:null,
  }));
  const papel=html.split('class="cg-papel">')[1].split("</ol>")[0];
  expect(papel.match(/<li>/g)).toHaveLength(7);
  expect(papel).toContain("28/12 a 03/01/2027");
  expect(papel).toContain("folga");
});
