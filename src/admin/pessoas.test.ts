import {test,expect} from "vitest";
import {selecionarPessoas,sinal,taxa,type Pessoa} from "./pessoas";
const lista=[{nome:"Exémplo",hoje:1,semana:2,questoes:3,login:"2026-01-02",ultima:"2026-01-04",acertos:1,corrigidas:2},{nome:null,email:"outro@example.test",equipe:true}] as Pessoa[];
test("Busca no perfil, ordenação e ausência de nome e nota",()=>{
  expect(selecionarPessoas(lista,"exemplo","Hoje","Nome")).toEqual([lista[0]]);
  expect(selecionarPessoas(lista,"outro","Sem nome","Nome")).toEqual([lista[1]]);
  expect(selecionarPessoas(lista,"","Todos","Acerto")[0]).toBe(lista[0]);
  expect(sinal(lista[0])).toBe(Date.parse("2026-01-04"));
  expect(taxa(0,0)).toBe("Sem nota");
});

import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {Ficha} from "./Estudo";
import {csv,linhasPessoas,periodo} from "./pessoas";
import {mudancas,selecionarRelatos,type Relato} from "./triagem";

test("Ficha separa revisões, acerto inicial e total",()=>{
  const html=renderToStaticMarkup(createElement(Ficha,{p:{...lista[0],tentativas:5,avaliadas:4,certas:3,dias:2}}));
  for(const trecho of ["Exémplo","Revisões</dt><dd>2","50%","75%","Respostas sem nota: 1"])expect(html).toContain(trecho);
});
test("CSV segue o filtro, protege fórmulas e preserva aspas e linhas",()=>{
  const arquivo=csv(linhasPessoas(selecionarPessoas(lista,"","Sem nome","Nome")));
  expect(arquivo).toContain("outro@example.test");
  expect(arquivo).not.toContain("Exémplo");
  expect(csv([[' =2+3','a;"b"\nc']])).toBe('\ufeff"\' =2+3";"a;""b""\nc"');
});
test("Período recente e escala comum mesmo sem movimento",()=>{
  const dias=[{dia:"2026-12-01",acessos:8,cadastros:2},{dia:"2026-12-02",acessos:0,cadastros:0}];
  expect(periodo(dias,1)).toEqual({lista:[dias[1]],maximo:1});
  expect(periodo(dias,7).maximo).toBe(8);
});
test("Triagem inclui vistos entre pendentes e combina tipo, estado e texto",()=>{
  const relatos=["aberto","visto","resolvido","descartado"].map((situacao,i)=>({situacao,questao:"tep:1",tipo:i?"imagem":"outro",texto:"revisão"})) as Relato[];
  const titulo=()=>"Pediatria";
  expect(selecionarRelatos(relatos,"pendentes","","",titulo)).toEqual(relatos.slice(0,2));
  expect(selecionarRelatos(relatos,"visto","imagem","ped revisao",titulo)).toEqual([relatos[1]]);
  expect(selecionarRelatos(relatos,"","outro","",titulo)).toEqual([relatos[0]]);
});
test("Histórico destaca alterações e campos que voltaram ao original",()=>{
  const versao={acao:"salvar" as const,dados:{tema:"A",enunciado:"B"},quando:"",quem:null};
  expect(mudancas({...versao,dados:{tema:"A"}},versao)).toEqual([{campo:"Enunciado",antes:"B",depois:undefined}]);
  expect(mudancas({...versao,acao:"desfazer",dados:null},versao)).toHaveLength(2);
});

import {Grafico} from "./Estudo";
import {Relatos} from "./NotasComentarios";
test("Gráfico traz data, valores e barras na mesma escala",()=>{
  const html=renderToStaticMarkup(createElement(Grafico,{...periodo([{dia:"2026-12-22",cadastros:2,acessos:7}],7),n:7,escolher:()=>{}}));
  expect(html).toContain("22/12");
  expect(html.match(/max="7"/g)).toHaveLength(2);
  expect(html).toContain('value="2"');
});
test("Sem a migração, a triagem mantém as ações antigas e não oferece Visto",()=>{
  const tela=(aceita_visto:boolean)=>renderToStaticMarkup(createElement(Relatos,{
    lista:[{id:1,tipo:"outro",texto:"Teste",questao:"tep:1",situacao:"aberto",criado:"2026-12-01",quem:null,aceita_visto}],
    titulo:id=>id,mudar:async()=>true
  }));
  expect(tela(false)).toContain("Resolver");
  expect(tela(false)).not.toContain("Marcar como visto");
  expect(tela(true)).toContain("Marcar como visto");
});
