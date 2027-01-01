import {expect,test} from "vitest";
import {validarEstudo} from "./backupEstudo";
import {padrao} from "./filtros/motor";
import {conflitoCartoes,conflitoEstudo,conflitoPerfil,recuperariaExclusao} from "./previaCopia";
import {vazio} from "../flashcards/progresso";

const estudo=(extras:Record<string,unknown>={})=>validarEstudo({
  versao:1,favoritos:[],lidos:[],ultimo:null,grifos:{},posicoes:{},filtros:[],...extras
});
const marca=(id:string,bloco:string)=>({id,nota:"X",cor:"verde",ancora:{
  capitulo:"x",versao:1,prefixo:"",sufixo:"",trechos:[{bloco,inicio:0,fim:1,exato:"X"}]
}});
test("só uma exclusão que o arquivo desfaria exige nova prévia",()=>{
  expect(recuperariaExclusao(["x"],[],["y"])).toBe(false);
  expect(recuperariaExclusao([],[],["x"])).toBe(false);
  expect(recuperariaExclusao(["x"],["y"],["x"])).toBe(true);
});
test("a posição detalhada substitui a antiga sem caracterizar exclusão",()=>{
  const antiga=estudo({posicoes:{x:"b1"}});
  const atual=estudo({leituras:{x:{bloco:"b2",fracao:0.4,progresso:40,em:4}}});
  expect(conflitoEstudo(antiga,atual,antiga)).toBe(false);
  expect(conflitoEstudo(atual,estudo(),antiga)).toBe(true);
});
test("a comparação de grifos considera o trecho mesmo com outro identificador",()=>{
  const antes=estudo({grifos:{x:[marca("1","b1")]}});
  const copia=(bloco:string)=>estudo({grifos:{x:[marca("2",bloco)]}});
  expect(conflitoEstudo(antes,estudo(),copia("b1"))).toBe(true);
  expect(conflitoEstudo(antes,estudo(),copia("b2"))).toBe(false);
});
test("um filtro excluído durante a prévia só volta com nova confirmação",()=>{
  const antes=estudo({filtros:[{nome:"X",f:padrao}]});
  expect(conflitoEstudo(antes,estudo(),antes)).toBe(true);
  expect(conflitoEstudo(antes,estudo(),estudo())).toBe(false);
});
test("limpar o perfil e excluir um cartão invalidam apenas cópias que os restaurariam",()=>{
  const perfil={perfil:{nome:"X",etapa:"",prova:""}};
  expect(conflitoPerfil(perfil,{},perfil)).toBe(true);
  expect(conflitoPerfil(perfil,{},{})).toBe(false);
  const anterior={...vazio(),cartoes:{x:{em:1}}};
  expect(conflitoCartoes(anterior,vazio(),anterior)).toBe(true);
  expect(conflitoCartoes(anterior,vazio(),vazio())).toBe(false);
});
