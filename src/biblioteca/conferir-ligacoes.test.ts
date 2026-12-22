import {expect,test} from "vitest";
// @ts-expect-error módulo do Node
import {carregar,conferir} from "../../scripts/conferir-ligacoes.mjs";

test("ligações do conteúdo publicado e dos pacotes indicados em PED_PACOTES",()=>{
  const {erros,avisos}=conferir(carregar());
  for(const aviso of avisos) console.warn(aviso);
  expect(erros).toEqual([]);
});

const prova={id:"tep-2018",tipo:"objetiva",questoes:[{numero:3}]};
const simulado={id:"ped-simulado-a",tipo:"simulado",questoes:[{numero:1,baseadaEm:["tep-2018:3"]}]};
const livro={id:"a",titulo:"Livro",subtemas:["Um tema"],texto:"# Livro\n## **Seção** {radar=clinico}"};
const dados={catalogo:[simulado,prova],biblioteca:[livro],comentarios:[],baralhos:[],figuras:[]};

test("valida listas, ligações, citações e blocos de questões inclusive no aprofundamento",()=>{
  const aprofundamento={questoes:["tep-2018:4"],ligacoes:[{secao:"Parte",questoes:["tep-2018:5"]}],
    texto:"## Parte\ntep-2018:6\n!questoes central=tep-2018:3,tep-2018:7 treino=ped-simulado-a:1\n!fim"};
  const {erros}=conferir({...dados,biblioteca:[{...livro,aprofundamento}]});
  expect(erros).toHaveLength(4);
  for(const n of [4,5,6,7]) expect(erros.join()).toContain("tep-2018:"+n);
});

test("a origem precisa existir na prova oficial, mesmo com simulado no catálogo",()=>{
  const questoes=[{numero:1,baseadaEm:["tep-2018:2","ped-simulado-a:1"]}];
  expect(conferir({...dados,catalogo:[prova,{...simulado,questoes}]}).erros).toHaveLength(2);
});

test("distingue números iguais em cadernos distintos dos ids repetidos entre pacotes",()=>{
  const catalogo=[...dados.catalogo,{...simulado,id:"ped-simulado-b"}];
  expect(conferir({...dados,catalogo}).erros).toEqual([]);
  expect(conferir({...dados,catalogo:[...catalogo,simulado]}).erros.join()).toContain("ped-simulado-a:1");
  const pacotes=[["a",[{id:"sim-x-01"}]],["b",[{id:"sim-x-01"}]]];
  expect(conferir({...dados,pacotes}).erros.join()).toContain("sim-x-01 em a e b");
});

test("resolve o cartão por id, título e subtema e distingue destino ausente de cartão sem link",()=>{
  const cartoes=["a#seção","Livro#secao","um-tema#secao","b#secao","a#outra",undefined]
    .map((resumo,id)=>({id,resumo}));
  const {erros}=conferir({...dados,baralhos:[["teste",{cartoes}]]});
  expect(erros).toHaveLength(2);
  expect(erros.join()).toContain("b#secao");
  expect(erros.join()).toContain("a#outra");
});

test("figura órfã só avisa e imagens de cartões, resumos e comentários contam como usadas",()=>{
  const figuras=["a","b","c","d"].map(nome=>"figuras/teste/"+nome+".jpeg");
  const biblioteca=[{...livro,texto:"!figura 1 imagem=teste/a.jpeg\nFonte: exemplo\n!fim"}];
  const baralhos=[["teste",{cartoes:[{figura:{arquivo:figuras[1]}}]}]];
  const lote={1:{incorretas:{B:"![Fonte: teste]("+figuras[2]+")"}}};
  const entrada={...dados,biblioteca,baralhos,comentarios:[["teste",lote]],figuras};
  expect(conferir(entrada)).toEqual({erros:[],avisos:["Figura sem uso: "+figuras[3]]});
  expect(conferir({...entrada,figuras:figuras.slice(0,2)}).erros.join()).toContain(figuras[2]);
});

test.each(["!video exemplo","!fim","!tabela Dados","!figura x\n!fim","!questoes outro=tep-2018:3\n!fim",
  "## Nome {radar=outro}","#### Título","[[sem fim","==aberto","**aberto","<b>texto</b>","[link](url)"])
  ("recusa marcação que o leitor não interpreta: %s",texto=>{
    expect(conferir({...dados,biblioteca:[{...livro,texto}]}).erros.length).toBeGreaterThan(0);
  });
