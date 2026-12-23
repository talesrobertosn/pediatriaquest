import {readFileSync} from "node:fs";
import {expect,test} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import {createElement} from "react";
import {PRECOS} from "../../supabase/functions/_shared/precos";
import {CartoesPlanos} from "./CartoesPlanos";
import {areasCobradas} from "./areas";
import {cobranca,desconto,economia,plano,planos,porMes,reais,vendasAbertas} from "./planos";
import {rotulada} from "../treino/desempenho/frequencia";

/** Tabela pública do Orto Questões em 23/12/2026, em centavos. O Ped cobra exatamente o dobro. */
const ORTO={mensal:3990,semestral:20940,anual:35880};

test("cada preço é o dobro exato do plano equivalente do Orto",()=>{
  expect(Object.keys(PRECOS)).toEqual(Object.keys(ORTO));
  for(const p of planos) expect(p.centavos).toBe(2*ORTO[p.id]);
});
// O espaço entre R$ e o número é fixo, para nunca quebrar a linha ali.
const comum=(t:string)=>t.replace(/\u00a0/g," ");
test("contas do cartão em centavos",()=>{
  expect(planos.map(p=>comum(reais(porMes(p))))).toEqual(["R$ 79,80","R$ 69,80","R$ 59,80"]);
  expect(comum(cobranca(plano("semestral")))).toBe("R$ 418,80 a cada 6 meses, de uma vez");
  expect(comum(cobranca(plano("anual")))).toBe("R$ 717,60 por ano, de uma vez");
  expect(planos.map(economia)).toEqual([0,6000,24000]);
  expect(planos.map(desconto)).toEqual([0,13,25]);
  expect(planos.filter(p=>p.destaque).map(p=>p.id)).toEqual(["anual"]);
});
test("nenhum preço é escrito à mão nas telas de venda",()=>{
  for(const f of ["src/paginas/Planos.tsx","src/vendas/planos.ts","src/vendas/CartoesPlanos.tsx"])
    expect(readFileSync(f,"utf8"),f).not.toMatch(/\d+,\d{2}\b|\b(7980|41880|71760)\b/);
});
test("com as vendas fechadas nenhum botão compra",()=>{
  expect(vendasAbertas).toBe(false);
  const html=renderToStaticMarkup(createElement(CartoesPlanos,{local:"topo",aberta:false,aoEscolher:()=>{}}));
  expect(html.match(/<button[^>]*disabled=""/g)).toHaveLength(3);
  expect(html).not.toContain("Assinar o");
  // Aberta, mas sem ninguém para receber a escolha, também não compra.
  expect(renderToStaticMarkup(createElement(CartoesPlanos,{local:"topo",aberta:true})).match(/disabled=""/g)).toHaveLength(3);
  expect(renderToStaticMarkup(createElement(CartoesPlanos,{local:"topo",aberta:true,aoEscolher:()=>{}}))).toContain("Assinar o anual");
});
test("a conta leve das áreas acompanha a contagem completa das provas",()=>{
  const ler=(n:string)=>JSON.parse(readFileSync("public/provas/"+n+".json","utf8"));
  const catalogo=ler("catalogo"),temas=ler("temas"),leve=areasCobradas(catalogo,temas),n=new Map<string,number>();
  let total=0;
  for(const p of catalogo.filter((p:{id:string;tipo:string})=>p.tipo==="objetiva"&&p.id.startsWith("tep-")))
    for(const q of ler(p.id)){
      const t=temas[p.id+":"+q.numero];
      if(q.gabarito&&t&&rotulada({q:{...q,...t}} as never)){n.set(t.tema,(n.get(t.tema)??0)+1);total++}
    }
  expect(leve.reduce((s,a)=>s+a.pct,0)).toBeCloseTo(100,6);
  for(const a of leve) expect(Math.abs(a.pct-100*(n.get(a.nome)??0)/total),a.nome).toBeLessThan(.3);
  expect(leve.slice(0,4).map(a=>a.nome)).toEqual([...n].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([x])=>x));
});
