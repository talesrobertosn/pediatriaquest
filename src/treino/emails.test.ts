import {expect,test} from "vitest";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import Emails from "../paginas/Emails";
import {CATEGORIAS,lerPedidoSair,lerPreferencias} from "./emails";

const u="00000000-0000-4000-8000-000000000001",t="a".repeat(64);
test("O link do fim da carta só vale inteiro",()=>{
  const ler=(x:string)=>lerPedidoSair(new URLSearchParams(x));
  expect(ler("")).toBeNull();expect(ler("c=estudo")).toBeNull();
  expect(ler(`u=${u}&c=estudo&t=${t}`)).toEqual({u,c:"estudo",t});
  for(const ruim of [`u=${u}`,`t=${t}`,`u=${u}&c=senha&t=${t}`,`u=${u}&c=estudo&t=${t.slice(1)}`,`u=x&c=estudo&t=${t}`,`u=${u}&c=toString&t=${t}`])expect(ler(ruim),ruim).toBe("invalido");
});
test("Preferência incompleta não vira tela",()=>{
  const p=Object.fromEntries(Object.keys(CATEGORIAS).map(c=>[c,true]));
  expect(lerPreferencias(p)).toEqual(p);expect(lerPreferencias({...p,outra:1})).toEqual(p);
  for(const ruim of [null,"x",[],{},{...p,estudo:"sim"}])expect(lerPreferencias(ruim)).toBeNull();
});
test("Abrir a página não desliga nada: pede o clique e diz o que continua chegando",()=>{
  const abrir=(hash:string)=>{Object.assign(globalThis,{location:{hash,pathname:"/"}});return renderToStaticMarkup(createElement(Emails)).replace(/<[^>]+>/g," ")};
  expect(abrir(`#/emails?u=${u}&c=conquistas&t=${t}`)).toMatch(/Marcos[\s\S]*continuam chegando[\s\S]*Não quero mais receber/);
  expect(abrir("#/emails?u=quebrado&t=1")).toContain("Este link não funciona mais");
  const sem=abrir("#/emails");expect(sem).toContain("Preferências");expect(sem).not.toContain("Não quero mais receber");
});
