import {expect,test} from "vitest";
import {aguardaConfirmacao,caixaDeEntrada} from "./confirmarEmail";

test("a Gigi avisa só no cadastro por senha sem sessão",()=>{
  expect(aguardaConfirmacao(true,false,{session:null})).toBe(true);
  expect(aguardaConfirmacao(true,false,{session:{}})).toBe(false);
  expect(aguardaConfirmacao(true,true,{url:""})).toBe(false);
  expect(aguardaConfirmacao(false,false,{session:null})).toBe(false);
});
test("os atalhos usam provedores conhecidos e nunca carregam o endereço da pessoa",()=>{
  expect(caixaDeEntrada("exemplo@GMAIL.COM")?.url).toBe("https://mail.google.com/mail/u/0/#inbox");
  expect(caixaDeEntrada("exemplo@outlook.com.br")?.nome).toBe("Outlook");
  expect(caixaDeEntrada("exemplo@gmail.com.falso.test")).toBeNull();
  expect(caixaDeEntrada("exemplo@example.org")).toBeNull();
});
