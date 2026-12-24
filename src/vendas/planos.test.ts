import {readdirSync,readFileSync} from "node:fs";
import {expect,test} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import {createElement} from "react";
import {PRECOS} from "../../supabase/functions/_shared/precos";
import {CartoesPlanos} from "./CartoesPlanos";
import {exemplo} from "./exemplo";
import {objetivos} from "./objetivos";
import {contar,ROTULOS} from "./previa";
import {areasQueCaem,assuntosQueCaem,trecho} from "./temas";
import {ROTULO_PASSADA} from "../treino/plano/painel";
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
  const fontes=["src/paginas/Planos.tsx",...["objetivos.ts","temas.ts","previa.ts","Demonstracao.tsx","PreviaCronograma.tsx","SecaoBiblioteca.tsx","SeletorR4.tsx"].map(f=>"src/vendas/"+f)].map(f=>readFileSync(f,"utf8")).join("\n");
  expect(fontes).not.toMatch(/usarCatalogo|numerosDoAcervo|catalogo\.json|temas\.json/);
  expect(fontes).not.toMatch(/\d[\d.]*\s+(questões|provas|edições|especialidades|comentários)/);
});
test("a demonstração fecha a conta e explica todas as alternativas",()=>{
  // 19h + 12 de plantão + 11 de descanso + 90 minutos.
  const fim=(19*60+12*60+11*60+90)%1440;
  expect(exemplo.opcoes.find(o=>o.letra===exemplo.certa)!.texto).toBe(`${Math.floor(fim/60)}h${fim%60}`);
  for(const o of exemplo.opcoes){expect(o.porque).toBeTruthy();if(o.letra!==exemplo.certa) expect(o.quando).toBeTruthy()}
});
test("a página não guarda nada da pessoa nem da demonstração",()=>{
  for(const f of ["src/paginas/Planos.tsx","src/vendas/Demonstracao.tsx","src/vendas/PreviaCronograma.tsx","src/vendas/previa.ts"])
    expect(readFileSync(f,"utf8"),f).not.toMatch(/localStorage|sessionStorage|gravar\(|registrar|fetch\(/);
});
test("cada objetivo abre um treino próprio",()=>{
  expect(new Set(objetivos.map(o=>o.destino)).size).toBe(objetivos.length);
  for(const o of objetivos){expect(o.destino).toMatch(/^#\/treinar\?prova=/)}
});
test("a prévia do cronograma fecha a conta e usa os nomes do cronograma",()=>{
  expect(ROTULOS).toEqual(ROTULO_PASSADA);
  // 70 dias: nove semanas de novas e a última só para rever; com uma folga, 54 dias de 10.
  expect(contar(70,10,1)).toEqual({total:540,reta:true,ultima:10,passadas:[{n:1,de:1,ate:3},{n:2,de:4,ate:6},{n:3,de:7,ate:9}]});
  expect(contar(1,10,0)).toEqual({total:10,reta:false,ultima:1,passadas:[{n:1,de:1,ate:1}]});
  for(let dias=1;dias<=730;dias++){
    const {passadas,ultima,reta}=contar(dias,5,2);
    expect(passadas[0].de).toBe(1);
    expect(passadas.at(-1)!.ate).toBe(reta?ultima-1:ultima);
    passadas.forEach((p,i)=>{expect(p.ate).toBeGreaterThanOrEqual(p.de);if(i) expect(p.de).toBe(passadas[i-1].ate+1)});
  }
});
test("o ranking da venda e o trecho de resumo são os do acervo",()=>{
  const temas=JSON.parse(readFileSync("public/provas/temas.json","utf8")) as Record<string,{tema:string;subtema:string}>;
  const areas:Record<string,number>={},assuntos:Record<string,number>={};
  for(const f of readdirSync("public/provas").filter(f=>/^tep-\d{4}/.test(f))){
    const lido=JSON.parse(readFileSync("public/provas/"+f,"utf8")),lista=(Array.isArray(lido)?lido:lido.questoes??[]) as {numero:number;gabarito?:string}[];
    for(const q of lista){
      const t=temas[f.replace(".json","")+":"+q.numero];
      if(!t||!q.gabarito) continue;
      areas[t.tema]=(areas[t.tema]??0)+1;assuntos[t.subtema]=(assuntos[t.subtema]??0)+1;
    }
  }
  const ordem=(o:Record<string,number>)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,3);
  expect(areasQueCaem.map(a=>a.nome)).toEqual(ordem(areas).map(a=>a[0]));
  expect(assuntosQueCaem).toEqual(ordem(assuntos).map(a=>a[0]));
  // A barra é a proporção arredondada de 5 em 5.
  expect(areasQueCaem.map(a=>a.barra)).toEqual(ordem(areas).map(a=>Math.round(20*a[1]/ordem(areas)[0][1])*5));
  const resumo=(JSON.parse(readFileSync("public/biblioteca-tep.json","utf8")) as {id:string;texto:string}[]).find(r=>r.id===trecho.id)!;
  expect(resumo.texto).toContain(trecho.texto);
  expect(resumo.texto).toContain("> **Na prova:** "+trecho.naProva);
});
