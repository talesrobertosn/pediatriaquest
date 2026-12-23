import {expect,test} from "vitest";
import {paginasDeBusca} from "../../scripts/busca/index";
import {gerar} from "../../scripts/blog/index";
import {ferramentasComConferencia,EM_CONFERENCIA} from "../../nucleo/registro";
import {daConsulta} from "../treino/filtros/consulta";
import {listaProgramas,programasDe,urlR4} from "../treino/programasR4";
import {categoria} from "../treino/categorias";
import catalogo from "../../public/provas/catalogo.json";
import temas from "../../public/provas/temas.json";

const base="https://pedquestoes.com.br/",paginas=paginasDeBusca(base);
const por=new Map(paginas.map(p=>[p.caminho,p]));

import type {Prova} from "../treino/tipos";
test("cada objetivo, prova, tema e calculadora tem a sua página, com título e descrição próprios",()=>{
  for(const c of ["tep/","residencia-r4-pediatria/","residencia-r1-pediatria/","revalida-pediatria/","concurso-pediatra/","titulo-em-neonatologia/","provas-anteriores/","questoes/","calculadoras-pediatricas/","flashcards-de-pediatria/","simulado-tep/","exantemas-na-infancia/","banco-de-questoes-de-pediatria/"])expect(por.has(c),c).toBe(true);
  expect(por.size).toBe(paginas.length);
  expect(new Set(paginas.map(p=>p.titulo)).size).toBe(paginas.length);
  expect(new Set(paginas.map(p=>p.descricao)).size).toBe(paginas.length);
  for(const p of paginas)expect(p.html.match(/<h1/g),p.caminho).toHaveLength(1);
});
test("as páginas entram no mapa do site e as ligações entre elas existem",()=>{
  const arquivos=gerar(base,undefined,paginas),mapa=String(arquivos.get("sitemap.xml"));
  for(const p of paginas)expect(mapa.includes(`<loc>${base}${p.caminho}</loc>`),p.caminho).toBe(true);
  const conhecidas=new Set([...por.keys(),"","temas/","vacinas/","resumos/","blog/"]);
  const soltas=new Set(paginas.flatMap(p=>[...p.html.matchAll(/href="\/((?!blog\/|resumos\/|gigi)[^"#]*)"/g)].map(m=>m[1])).filter(c=>!conhecidas.has(c)));
  expect([...soltas]).toEqual([]);
});
test("calculadora sem conferência fica fora e as outras levam o aviso de teste",()=>{
  for(const f of ferramentasComConferencia){
    const p=por.get("calculadoras-pediatricas/"+f.id+"/");
    if(EM_CONFERENCIA.includes(f.id))expect(p).toBeUndefined();
    else expect(p!.html).toContain("ainda não foram revisadas pela pediatra");
  }
});
test("o botão de treinar por tema abre assuntos que existem",()=>{
  const validos=new Set(Object.values(temas as Record<string,{tema:string;subtema:string}>).map(t=>t.tema+"/"+t.subtema));
  for(const p of paginas)for(const [,c] of p.html.matchAll(/#\/treinar\?([^"]*tema=[^"]*)"/g)){
    const f=daConsulta(new URLSearchParams(c.replaceAll("&amp;","&")))!;
    expect(f.temas.length).toBeGreaterThan(0);
    for(const t of f.temas)expect(validos.has(t),t).toBe(true);
  }
});
test("as páginas de R4 contam pelo programa documentado e mantêm os endereços publicados",()=>{
  const enderecos=["alergia-e-imunologia","cardiologia","emergencia","endocrinologia","gastroenterologia","hematologia","infectologia","medicina-do-adolescente","medicina-intensiva","nefrologia","neonatologia","neurologia","nutrologia","oncologia","pneumologia","reumatologia","pediatria-geral"];
  const r4=(catalogo as any[]).filter(p=>categoria(p)==="r4");
  listaProgramas.forEach((id,i)=>{
    const l=r4.filter(p=>programasDe(p.id).includes(id)),n=l.reduce((s,p)=>s+p.total,0),p=por.get(`residencia-r4-pediatria/${enderecos[i]}/`);
    if(!l.length)return;
    expect(p,id).toBeDefined();
    expect(p!.html,id).toContain(`<strong>${String(n).replace(/\B(?=(\d{3})+$)/g,".")} quest`);
    expect(p!.html).toContain(`categoria=r4&amp;programa=${id}"`);
  });
});

test("cada página R4 abre o mesmo recorte e conta os mesmos itens do catálogo",()=>{
  for(const id of listaProgramas){
    const provas=(catalogo as Prova[]).filter(p=>categoria(p)==="r4"&&programasDe(p.id).includes(id));
    const rota=urlR4(id).replaceAll("&","&amp;");
    const destino=paginas.filter(p=>p.caminho.startsWith("residencia-r4-pediatria/")&&p.html.includes(rota+'"'));
    expect(destino,id).toHaveLength(1);
    const total=provas.reduce((n,p)=>n+p.total,0).toLocaleString("pt-BR");
    expect(destino[0].descricao).toContain(total+" questões de "+provas.length+" provas");
  }
  expect(por.get("residencia-r4-pediatria/endocrinologia/")?.html).toContain("programa=endocrinologia");
  expect(por.has("residencia-r4-pediatria/pediatria-geral/")).toBe(true);
});
test("cada especialidade de R4 tem o texto próprio, com as afirmações ainda válidas para o acervo",()=>{
  const vistos=new Set<string>();
  for(const id of listaProgramas.filter(id=>id!=="geral")){
    const p=paginas.find(p=>p.caminho.startsWith("residencia-r4-pediatria/")&&p.html.includes(`programa=${id}"`))!;
    expect(p.html,id).toContain("<h2>Como cobram</h2>");
    vistos.add(p.html.split("<h2>Como cobram</h2>")[1].slice(0,120));
    expect(p.html,id).not.toMatch(/undefined|NaN|—/);
  }
  expect(vistos.size).toBe(16);
});
