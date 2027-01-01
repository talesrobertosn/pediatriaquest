import {createElement as h,Fragment} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,it,vi} from "vitest";
import {PedeAcao,LinhaDoDia,Movimento} from "./modulos/Agora";

const dados=vi.hoisted(()=>new Map<string,unknown>());
vi.mock("./dados/usarFonte",()=>({usarFonte:(id:string)=>dados.get(id)??{estado:"pronto",dados:[]}}));
const pronto=<T,>(dados:T)=>({estado:"pronto",dados} as const);
const tela=()=>renderToStaticMarkup(h(PedeAcao,{pessoas:pronto([])}));
it.each([["sinais","sinais de acesso"],["decisoes","decisões"],["assinantes","assinaturas"]])("informa falha em %s mesmo com outra leitura em curso",(id,nome)=>{
  dados.clear();
  dados.set(id,{estado:"falha"});
  dados.set("emailsHoje",{estado:"carregando"});
  const html=tela();
  expect(html).toContain("Sem leitura agora: "+nome);
  expect(html).toContain("Consultando e-mails");
  expect(html).not.toContain("Nada pendente");
});
it("preserva as outras filas sem presumir decisões e separa os destinos",()=>{
  dados.clear();
  dados.set("avisosPagamento",pronto([{situacao:"erro",id:"z"}]));
  dados.set("decisoes",{estado:"falha"});
  dados.set("notas",pronto([{n:3,media:4}]));
  dados.set("relatos",pronto([{situacao:"aberto"}]));
  expect(tela()).not.toContain("#/admin/pagamentos");
  expect(tela()).toContain("#/admin/notas?filtro=prioridade");
  expect(tela()).toContain("#/admin/notas?filtro=relatos");
  dados.set("decisoes",pronto([]));
  expect(tela()).toContain("#/admin/pagamentos");
});
it("informa falta de pessoas nas duas listas, sem espera permanente",()=>{
  dados.clear();
  const pessoas={estado:"falha"} as const;
  const html=renderToStaticMarkup(h(Fragment,null,h(PedeAcao,{pessoas}),h(LinhaDoDia,{pessoas,agora:{estado:"ausente"}})));
  expect(html.match(/Sem leitura agora: pessoas/g)).toHaveLength(2);
  expect(html).not.toMatch(/Consultando|Nada registrado|Nada pendente/);
});
it("conta mais de sessenta pendências e mantém a prévia curta",()=>{
  dados.clear();
  dados.set("assinantes",pronto(Array.from({length:63},(_,i)=>({id:String(i),conta:"z"+i,situacao:"atrasada"}))));
  expect(tela()).toContain("Ver os 63");
  expect(tela().match(/parte=assinatura/g)).toHaveLength(8);
});
it("mantém o painel aberto se a consulta de dias retornar uma lista vazia",()=>{
  const html=renderToStaticMarkup(h(Movimento,{dias:[]}));
  expect(html.match(/Sem dados neste período/g)).toHaveLength(2);
  expect(html).not.toContain("NaN");
});
