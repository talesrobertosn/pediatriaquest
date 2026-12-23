import {existsSync,readFileSync} from "node:fs";
import {expect,test} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import {createElement} from "react";
import {PRECOS} from "../../supabase/functions/_shared/precos";
import {CartoesPlanos} from "./CartoesPlanos";
import {exemplo} from "./exemplo";
import {objetivos} from "./objetivos";
import {cobranca,desconto,economia,plano,planos,porMes,reais,vendasAbertas} from "./planos";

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
  const html=renderToStaticMarkup(createElement(CartoesPlanos,{aberta:false,aoEscolher:()=>{}}));
  expect(html.match(/<button[^>]*disabled=""/g)).toHaveLength(3);
  expect(html).not.toContain("Assinar o");
  // Aberta, mas sem ninguém para receber a escolha, também não compra.
  expect(renderToStaticMarkup(createElement(CartoesPlanos,{aberta:true})).match(/disabled=""/g)).toHaveLength(3);
  expect(renderToStaticMarkup(createElement(CartoesPlanos,{aberta:true,aoEscolher:()=>{}}))).toContain("Assinar o anual");
});
test("só o total geral de questões aparece na página",()=>{
  const fontes=["src/paginas/Planos.tsx","src/vendas/objetivos.ts","src/vendas/Demonstracao.tsx"].map(f=>readFileSync(f,"utf8")).join("\n");
  expect(fontes).not.toMatch(/usarCatalogo|numerosDoAcervo|catalogo\.json|temas\.json/);
  // "questões em N dias" é o ritmo da pessoa, e fica em Comuns.
  expect(fontes).not.toMatch(/\d[\d.]*\s+(questões|provas|edições|especialidades|comentários)/);
  expect(fontes.match(/São \{maisDeQuestoes\}/g)).toHaveLength(1);
});
test("a demonstração fecha a conta e explica todas as alternativas",()=>{
  // 19h + 12 de plantão + 11 de descanso + 90 minutos.
  const fim=(19*60+12*60+11*60+90)%1440;
  expect(exemplo.opcoes.find(o=>o.letra===exemplo.certa)!.texto).toBe(`${Math.floor(fim/60)}h${fim%60}`);
  for(const o of exemplo.opcoes){expect(o.porque).toBeTruthy();if(o.letra!==exemplo.certa) expect(o.quando).toBeTruthy()}
});
test("a página não guarda nada da pessoa nem da demonstração",()=>{
  for(const f of ["src/paginas/Planos.tsx","src/vendas/Demonstracao.tsx"])
    expect(readFileSync(f,"utf8"),f).not.toMatch(/localStorage|sessionStorage|gravar\(|registrar|fetch\(/);
});
test("cada objetivo abre um treino próprio e tem arte",()=>{
  expect(new Set(objetivos.map(o=>o.destino)).size).toBe(objetivos.length);
  for(const o of objetivos){expect(o.destino).toMatch(/^#\/treinar\?prova=/);expect(existsSync(`src/arte/objetivos/${o.id}.webp`),o.id).toBe(true)}
});
