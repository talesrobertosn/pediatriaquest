import {test,expect} from "vitest";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {Documentos,EntrarNaSecao} from "./Secoes";
import {versaoTermos} from "../../vendas/termos";
import {PerfilRanking} from "../ranking/Pagina";

test("os documentos só informam aceite quando há a versão atual",()=>{
  const html=(versao:unknown)=>renderToStaticMarkup(createElement(Documentos,{versao}));
  expect(html(versaoTermos)).toContain("registra o aceite");
  expect(html("versão anterior")).not.toContain("registra o aceite");
  for(const rota of ["termos","privacidade","minha-pagina/dados","condicoes-assinatura","contato?assunto=exclusao-conta"])expect(html(undefined)).toContain('href="#/'+rota+'"');
});
test("o visitante entra pela rota de acesso",()=>{
  expect(renderToStaticMarkup(createElement(EntrarNaSecao,{parte:"aparelhos"}))).toContain('href="#/conta"');
});
test("a participação no ranking é opcional e editável",()=>{
  const render=(apelido:string|null)=>renderToStaticMarkup(createElement(PerfilRanking,{periodo:"geral",aoMudar:()=>{},r:{
    minimo:10,gente:3,participantes:2,lista:[],voce:{apelido,geral:2,semana:1,posicao:null}
  }}));
  expect(render(null)).toContain("Participar");
  expect(render(null)).not.toContain("Sair do ranking");
  expect(render("Estudante")).toContain("Trocar apelido");
  expect(render("Estudante")).toContain("Sair do ranking");
});
