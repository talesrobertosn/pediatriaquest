import {readFileSync} from "node:fs";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,test} from "vitest";
import CondicoesAssinatura from "../paginas/CondicoesAssinatura";
import Privacidade from "../paginas/Privacidade";
import Termos from "../paginas/Termos";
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
  expect(n.at(-1)![0]).toBe(17);
});
test("as vendas não abrem na publicação sem as Condições aprovadas e o fornecedor identificado",()=>{
  expect(texto).toContain(condicoes.aprovadas?"As assinaturas ainda não abriram":"Minuta em revisão");
  if(condicoesProntas) return;
  expect(readFileSync(".github/workflows/pages.yml","utf8")).not.toContain("VITE_PAGAMENTOS_HABILITADOS");
});
test("quem vende aparece na primeira cláusula",()=>{
  const f=condicoes.fornecedor!;
  expect([f.nome,f.documento,f.endereco].every(x=>x.length>5&&texto.includes(x))).toBe(true);
});
test("as Condições dizem os limites da conta grátis, e as vendas não abrem sem eles ligados",()=>{
  expect(texto).toContain("até 20 questões e estuda até 10 flashcards a cada 24 horas");
  const publicacao=readFileSync(".github/workflows/pages.yml","utf8");
  if(publicacao.includes("VITE_PAGAMENTOS_HABILITADOS")) expect(publicacao).toContain("VITE_LIMITES_HABILITADOS");
});
test("o aceite leva às Condições, com a versão",()=>{
  const janela=readFileSync("src/vendas/Checkout.tsx","utf8");
  expect(janela).toContain('href="#/condicoes-assinatura"');
  expect(janela).toContain("condicoes.versao");
});
test("Termos e Privacidade em sequência, com as mesmas palavras do Orto a evitar e sem o CPF de quem vende",()=>{
  for(const [Pagina,ultima] of [[Termos,22],[Privacidade,10]] as const){
    const pagina=renderToStaticMarkup(createElement(Pagina)),lido=pagina.replace(/<[^>]+>/g," ");
    const titulos=[...pagina.matchAll(/<h2>(\d+)\./g)].map(m=>+m[1]);
    expect(titulos).toEqual(Array.from({length:ultima},(_,i)=>i+1));
    for(const [,a] of pagina.matchAll(/<strong>(\d+)\.\d+\.<\/strong>/g)) expect(titulos).toContain(+a);
    expect(lido).not.toMatch(/process(o|ar|amento)|Orto|ortop|mailto:(?!contato@pedquestoes\.com\.br)|\d{3}\.\d{3}\.\d{3}-\d{2}|—/i);
  }
});
