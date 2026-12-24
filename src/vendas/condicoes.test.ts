import {readFileSync} from "node:fs";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,test} from "vitest";
import CondicoesAssinatura from "../paginas/CondicoesAssinatura";
import {plano,planos,reais} from "./planos";
import {condicoes,condicoesProntas,proporcional} from "./termos";

const html=renderToStaticMarkup(createElement(CondicoesAssinatura)),texto=html.replace(/<[^>]+>/g," ").replace(/\s+/g," ");
test("os valores são os da cobrança e nenhum é escrito à mão",()=>{
  for(const p of planos) expect(html).toContain(reais(p.centavos));
  expect(html).toContain(reais(proporcional(plano("anual").centavos,146,365)));
  expect(proporcional(71760,146,365)).toBe(28704);
  expect(readFileSync("src/paginas/CondicoesAssinatura.tsx","utf8")).not.toMatch(/R\$|\d,\d{2}\b/);
});
test("cláusulas em sequência e sem repetição",()=>{
  const n=[...html.matchAll(/<strong>(\d+)\.(\d+)\.<\/strong>/g)].map(m=>[+m[1],+m[2]]);
  n.forEach(([a,b],i)=>{if(i){const [x,y]=n[i-1];expect(a===x?b===y+1:a===x+1&&b===1,`${a}.${b}`).toBe(true)}});
  expect(n.at(-1)![0]).toBe(14);
});
test("as vendas não abrem na publicação sem as Condições aprovadas e o fornecedor identificado",()=>{
  if(condicoesProntas) return;
  expect(readFileSync(".github/workflows/pages.yml","utf8")).not.toContain("VITE_PAGAMENTOS_HABILITADOS");
  expect(texto).toContain("Minuta em revisão");
  expect(texto).toContain("A completar: o que exige assinatura");
  expect(condicoes.fornecedor??texto).toContain("A completar antes da abertura das vendas");
});
test("o aceite leva às Condições, com a versão",()=>{
  const janela=readFileSync("src/vendas/Checkout.tsx","utf8");
  expect(janela).toContain('href="#/condicoes-assinatura"');
  expect(janela).toContain("condicoes.versao");
});
