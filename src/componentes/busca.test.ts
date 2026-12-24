import {expect,test} from "vitest";
import {maisDeQuestoes} from "../totalQuestoes";
import {paginasDeBusca,textoDaTela} from "../../scripts/busca/index";
import {gerar} from "../../scripts/blog/index";
import {ferramentasComConferencia,EM_CONFERENCIA} from "../../nucleo/registro";
import {daConsulta} from "../treino/filtros/consulta";
import {listaProgramas,programasDe,urlR4} from "../treino/programasR4";
import {categoria} from "../treino/categorias";
import {dados,paginasPublicas} from "../sitePublico";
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
test("calculadora sem conferência fica fora e as outras levam o aviso de uso só para estudo",()=>{
  for(const f of ferramentasComConferencia){
    const p=por.get("calculadoras-pediatricas/"+f.id+"/");
    if(EM_CONFERENCIA.includes(f.id))expect(p).toBeUndefined();
    else expect(p!.html).toContain("Não use para decidir a conduta de um paciente");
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
test("as páginas de R4 seguem o programa documentado e mantêm os endereços publicados",()=>{
  const enderecos=["alergia-e-imunologia","cardiologia","emergencia","endocrinologia","gastroenterologia","hematologia","infectologia","medicina-do-adolescente","medicina-intensiva","nefrologia","neonatologia","neurologia","nutrologia","oncologia","pneumologia","reumatologia","pediatria-geral"];
  const r4=(catalogo as any[]).filter(p=>categoria(p)==="r4");
  listaProgramas.forEach((id,i)=>{
    const l=r4.filter(p=>programasDe(p.id).includes(id)),p=por.get(`residencia-r4-pediatria/${enderecos[i]}/`);
    if(!l.length)return;
    expect(p,id).toBeDefined();
    expect(p!.html,id).toContain(`<strong>${l.length} prova`);
    expect(p!.html).toContain(`categoria=r4&amp;programa=${id}"`);
  });
});

test("cada página R4 abre o mesmo recorte e conta as mesmas provas do catálogo",()=>{
  for(const id of listaProgramas){
    const provas=(catalogo as Prova[]).filter(p=>categoria(p)==="r4"&&programasDe(p.id).includes(id));
    const rota=urlR4(id).replaceAll("&","&amp;");
    const destino=paginas.filter(p=>p.caminho.startsWith("residencia-r4-pediatria/")&&p.html.includes(rota+'"'));
    expect(destino,id).toHaveLength(1);
    expect(destino[0].descricao).toContain(provas.length+(provas.length===1?" prova ":" provas "));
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

// Só o total geral do acervo pode aparecer (Tales, 23/12/2026). O enunciado das provas fica de fora da conferência.
test("nenhuma página diz quantas questões há em uma área, tema ou prova",()=>{
  const quantia=/\d+(?:\.\d{3})*\s+(?:questões|questão|casos?)(?!\p{L})/giu;
  const achados=paginas.flatMap(p=>{
    const corpo=p.html.replace(/<section class="questao">[\s\S]*?<\/section>/g," ").replace(/<h2>Comentário<\/h2>[\s\S]*?<h2>Continue<\/h2>/g," ");
    const texto=(p.caminho.startsWith("questoes/tep-")?p.titulo:p.titulo+" "+p.descricao+" "+corpo.replace(/<[^>]+>/g," | "));
    return [...texto.matchAll(quantia)].map(m=>p.caminho+": "+m[0]);
  });
  expect(achados).toEqual([]);
  expect(paginas.filter(p=>/<th scope="col">Questões<\/th>/.test(p.html)).map(p=>p.caminho)).toEqual([]);
  expect(textoDaTela("temas/",base).replace(/<[^>]+>/g," ")).not.toMatch(/\d/);
  expect(por.get("banco-de-questoes-de-pediatria/")!.html).toContain(maisDeQuestoes);
});
test("quem busca curso, aula ou o nome junto encontra a página certa, sem promessa de videoaula",()=>{
  const inicial=dados(paginasPublicas([])[0],base);
  expect(inicial.name).toBe("Ped Questões");
  expect(inicial).toHaveProperty("alternateName",expect.arrayContaining(["PedQuestões","pedquestoes"]));
  for(const [c,busca] of [["curso-de-pediatria/",/curso de pediatria online/i],["curso-pediatria-r1/",/curso de pediatria R1/i],["curso-residencia-pediatria/",/curso para residência em pediatria/i],["curso-preparatorio-tep/",/prova de título \(TEP\)/i],["tep-seriado/",/TEP seriado/i],["aulas-de-pediatria/",/aulas de pediatria/i],["o-que-e-o-ped-questoes/",/PedQuestões/]] as [string,RegExp][]){
    const p=por.get(c)!;
    expect(p.titulo,c).toMatch(busca);
    expect(p.descricao,c).not.toMatch(/…$/);
    expect(p.html,c).not.toMatch(/undefined|NaN|—/);
    expect(por.get("tep/")!.html,c).toContain(`href="/${c}"`);
    if(c.startsWith("curso")||c.startsWith("aulas"))expect(p.html,c).toContain("Não tem videoaula");
  }
});
