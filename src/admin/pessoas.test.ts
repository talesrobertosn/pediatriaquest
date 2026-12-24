import {test,expect} from "vitest";
import {estudantes} from "./dados/calculos";
import {serve} from "./dados/sinais";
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
import {Ficha} from "./modulos/Ficha";
import {csv,linhasExportacao,linhasPessoas} from "./pessoas";
import {mudancas,selecionarRelatos,type Relato} from "./triagem";

test("Ficha separa revisões, acerto inicial e total",()=>{
  const html=renderToStaticMarkup(createElement(Ficha,{p:{...lista[0],tentativas:5,avaliadas:4,certas:3,dias:2}}));
  for(const trecho of ["Exémplo","Revisões</dt><dd>2","50%","75%","1 de 2","Respostas sem nota</dt><dd>1"])expect(html).toContain(trecho);
});
test("CSV segue o filtro, protege fórmulas e preserva aspas e linhas",()=>{
  const arquivo=csv(linhasPessoas(selecionarPessoas(lista,"","Sem nome","Nome")));
  expect(arquivo).toContain("outro@example.test");
  expect(arquivo).not.toContain("Exémplo");
  expect(csv([[' =2+3','a;"b"\nc']])).toBe('\ufeff"\' =2+3";"a;""b""\nc"');
});
test("Exportação sem nome nem e-mail numera pela ordem de cadastro",()=>{
  const duas=[{...lista[0],email:"b@example.test",cadastro:"2026-02-01",etapa:"=1+1"},{...lista[1],cadastro:"2026-01-01"}];
  const arquivo=csv(linhasExportacao(duas,true));
  expect(arquivo).not.toMatch(/example\.test|Exémplo|E-mail/);
  expect(arquivo.split("\r\n")[1]).toContain('"2026-01-01"');
  expect(arquivo).toContain('"Pessoa 002";"\'=1+1"');
  expect(csv(linhasExportacao(duas,false))).toContain("b@example.test");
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

import {Movimento} from "./modulos/Agora";
import {teto} from "./ui/graficos";
import {Relatos} from "./modulos/Triagem";
import {criarMesa,Fontes} from "./dados/usarFonte";
test("Gráfico traz data, valores e a tabela dos mesmos números",()=>{
  const html=renderToStaticMarkup(createElement(Movimento,{dias:[{dia:"2026-12-21",cadastros:0,acessos:0},{dia:"2026-12-22",cadastros:2,acessos:7}]}));
  expect(html).toContain('<th scope="row">22/12</th><td>2</td>');
  expect(html).toContain('<th scope="row">22/12</th><td>7</td>');
  expect(html).toContain("height:50%");
  expect(html).toContain("height:87.5%");
});
test("O alto do eixo nunca corta uma coluna",()=>{
  for(const n of [0,1,4,5,9,10,11,99,101,4321,71760])expect(teto(n)).toBeGreaterThanOrEqual(n);
});
test("Sem a migração, a triagem mantém as ações antigas e não oferece Visto",()=>{
  const tela=(aceita_visto:boolean)=>renderToStaticMarkup(createElement(Fontes,{mesa:criarMesa(0,()=>{}),children:createElement(Relatos,{
    lista:[{id:1,tipo:"outro",texto:"Teste",questao:"tep:1",situacao:"aberto",criado:"2026-12-01",quem:null,aceita_visto}],
    info:id=>({titulo:id,trecho:""}),mudar:async()=>true
  })}));
  expect(tela(false)).toContain("Resolver");
  expect(tela(false)).not.toContain("Marcar como visto");
  expect(tela(true)).toContain("Marcar como visto");
});

test("A conta de teste sai das somas e dos filtros, e continua em Todas e em Teste",()=>{
  const p={id:"t",teste:true,equipe:false,hoje:3,semana:3,tentativas:3,questoes:3,confirmado:true,cadastro:new Date().toISOString()} as Pessoa,comum={...p,id:"c",teste:false};
  const c={acesso:new Map([["t",{grupo:"teste"} as never]]),sinais:new Map(),online:new Set<string>()};
  expect(estudantes([p,comum]).map(x=>x.id)).toEqual(["c"]);
  expect((["todos","teste","hoje","ativos","novos"] as const).filter(f=>serve(p,f,c))).toEqual(["todos","teste"]);
  expect(serve(comum,"hoje",c)).toBe(true);
});
