import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,test} from "vitest";
import {MOTIVOS as NO_SERVIDOR} from "../../supabase/functions/_shared/suporte.ts";
import Contato from "./Contato";
import {emailValido,medidaReduzida,MOTIVOS,motivoInicial} from "./suporte";

test("os motivos da tela são os do servidor",()=>expect(Object.fromEntries(MOTIVOS.map(m=>[m.id,m.titulo]))).toEqual(NO_SERVIDOR));
test("o link escolhe o motivo, e um assunto desconhecido abre em outro",()=>{
  const m=(q:string)=>motivoInicial(new URLSearchParams(q));
  expect([m("questao=tep-2019:1"),m("assunto=exclusao-conta"),m("assunto=pagar"),m("assunto=assinatura"),m("assunto=x"),m("")]).toEqual(["questao","dados","pagar","assinatura","outro","outro"]);
});
test("e-mail e tamanho da imagem",()=>{
  expect(["a@b.com","a.b+c@d.com.br"].every(emailValido)).toBe(true);
  expect(["","a@b","a b@c.com","a@b.com,c@d.com"].some(emailValido)).toBe(false);
  expect(medidaReduzida(3200,1600)).toEqual({largura:1600,altura:800});
  expect(medidaReduzida(300,200)).toEqual({largura:300,altura:200});
});
test("a página não mostra endereço que ainda não recebe e avisa para não mandar dado de paciente",()=>{
  const html=renderToStaticMarkup(createElement(Contato));
  expect(html).not.toMatch(/mailto:|contato@/);
  expect(html).toContain("nem dado de paciente");
});
