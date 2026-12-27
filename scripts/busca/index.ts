import {outrosNomes} from "../../src/sitePublico.ts";
import {temaSalvo} from "../tema.ts";
import {existsSync,readFileSync} from "node:fs";
import {ferramentas} from "../../nucleo/registro.ts";
import {montar,slug,type Resumo} from "../../src/biblioteca/modelo.ts";
import {cortarLivro} from "../../src/biblioteca/porta.ts";
import {maisDeQuestoes} from "../../src/totalQuestoes.ts";
import {categoria,type Categoria} from "../../src/treino/categorias.ts";
import {listaProgramas,programas,programasDe,type Programa} from "../../src/treino/programasR4.ts";
import {cursos} from "./cursos.ts";
import {objetivos} from "./objetivos.ts";
import {numerosDe} from "./r4/numeros.ts";
import {textos} from "./r4/textos.ts";

/**
 * Páginas para quem chega pela busca, no modelo do Orto Questões: uma por objetivo, prova, tema, questão comentada do
 * TEP, calculadora e exantema. São HTML pronto, sem depender do aplicativo. De questões, só o total geral aparece: os
 * assuntos vão em ordem, sem dizer quantas questões há em cada área, tema ou prova (Tales, 23/12/2026).
 */
type Prova={id:string;nome:string;ano:number;tipo:"objetiva"|"discursiva"|"externa"|"simulado";total:number;fonte?:string;preliminar?:boolean};
type Questao={numero:number;enunciado?:string;alternativas?:string[];letras?:string;gabarito?:string;imagem?:string};
type Comentario={conceito?:string;alerta?:string;provavel?:string};
type Tema={tema:string;subtema:string};
type Item={q:Questao;prova:Prova;tema?:Tema;comentario?:Comentario};
type Exantema={id:string;nome:string;outrosNomes?:string[];frase:string;achados:{peso:string;porque:string;fonte?:{obra:string;pagina?:number|string}}[]};
export type PaginaDeBusca={caminho:string;titulo:string;descricao:string;html:string};

const ler=(nome:string)=>JSON.parse(readFileSync("public/"+nome+".json","utf8"));
export const escapar=(s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const json=(x:unknown)=>JSON.stringify(x).replaceAll("<","\\u003c");
const mil=(n:number)=>String(n).replace(/\B(?=(\d{3})+$)/g,".");
const conta=(n:number,um:string,varios:string)=>mil(n)+" "+(n===1?um:varios);
const encurtar=(s:string,max:number)=>{
  const t=s.replace(/\s+/g," ").trim();
  return t.length<=max?t:t.slice(0,t.lastIndexOf(" ",max-1)).replace(/[\s,;:.]+$/,"")+"…";
};
const nomeProva=(p:Prova)=>p.nome.replace(" · ",": ");
/** Negrito e realce viram negrito; a citação de livro fica entre parênteses. */
const linha=(s:string)=>escapar(s).replace(/\s*\[\[[^\]]*$/,"…").replace(/\[\[(.+?)\]\]/g,"($1)").replace(/==(.+?)==/g,"<strong>$1</strong>").replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/\*(\S.*?)\*/g,"<em>$1</em>");
export function texto(s:string){
  const linhas=s.split("\n").map(l=>l.trim()).filter(Boolean);
  const marca=/^(?:[-*]|\d+[.)])\s+/;
  if(linhas.length&&linhas.every(l=>marca.test(l)))return "<ul>"+linhas.map(l=>`<li>${linha(l.replace(marca,""))}</li>`).join("")+"</ul>";
  return "<p>"+linhas.map(l=>linha(l.replace(/^>\s*/,""))).join("<br>")+"</p>";
}
const lista=(itens:string[],classe="lista-busca")=>`<ul class="${classe}">${itens.map(i=>`<li>${i}</li>`).join("")}</ul>`;
const tabela=(titulos:string[],linhas:string[][])=>`<div class="rolar"><table><thead><tr>${titulos.map(t=>`<th scope="col">${t}</th>`).join("")}</tr></thead><tbody>${linhas.map(l=>`<tr>${l.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
/** Endereços publicados em 23/12/2026: não mudam, mesmo que o nome do programa mude. */
const ENDERECO:Record<Programa,string>={alergia:"alergia-e-imunologia",cardiologia:"cardiologia",emergencia:"emergencia",endocrinologia:"endocrinologia",gastro:"gastroenterologia",
  hemato:"hematologia",infectologia:"infectologia",adolescente:"medicina-do-adolescente",intensiva:"medicina-intensiva",nefrologia:"nefrologia",neonatologia:"neonatologia",
  neurologia:"neurologia",nutrologia:"nutrologia",oncologia:"oncologia",pneumo:"pneumologia",reumatologia:"reumatologia",geral:"pediatria-geral"};
const nomePrograma=(id:Programa)=>id==="geral"?"Pré-requisito em Pediatria, provas gerais":programas[id];
/** Texto da especialidade, com os números do acervo de hoje. Se uma afirmação deixou de valer, a página sai sem ele e o teste acusa. */
function textoR4(id:Programa){
  if(id==="geral")return null;
  try{return textos[id](numerosDe(id))}
  catch(erro){console.warn("Texto de R4 fora da página,",id+":",(erro as Error).message);return null}
}
const CURSOS_DE:Partial<Record<Categoria|"tep",string[]>>={tep:["curso-preparatorio-tep/","tep-seriado/"],r1:["curso-residencia-pediatria/","aulas-de-pediatria/"]};
const SEM_PAGINA=/^(Outros|Fora da pediatria|Sem subtema)$/;
const PEDE_FIGURA=/figura|imagem|imagens|gráfico|abaixo|acima|a seguir|ao lado|tabela|traçado|foto|caso anterior/i;

/** O texto da parte aberta do resumo, a mesma que o visitante lê no aplicativo. */
export function aberturasDosResumos(){
  return new Map(montar(ler("biblioteca-tep") as Resumo[]).map(l=>[l.id,cortarLivro(l).blocos.filter(b=>!b.extra).map(b=>
    b.nivel?`<h${b.nivel}>${escapar(b.texto)}</h${b.nivel}>`:/^\|/m.test(b.texto)?"":texto(b.texto)).join("\n")]));
}

export function paginasDeBusca(base:string):PaginaDeBusca[]{
  const raiz=new URL(base).pathname;
  const temas:Record<string,Tema>=ler("provas/temas");
  const provas:Prova[]=ler("provas/catalogo");
  const itens:Item[]=provas.flatMap(prova=>{
    const nome="provas/comentarios/"+prova.id;
    const comentarios:Record<string,Comentario>=prova.tipo==="objetiva"&&existsSync("public/"+nome+".json")?ler(nome):{};
    return (ler("provas/"+prova.id) as Questao[]).map(q=>({q,prova,tema:temas[prova.id+":"+q.numero],comentario:comentarios[q.numero]}));
  });
  const daProva=Map.groupBy(itens,i=>i.prova.id);
  const oficiais=itens.filter(i=>i.prova.tipo!=="simulado");
  const porTema=new Map([...Map.groupBy(oficiais.filter(i=>i.tema&&!SEM_PAGINA.test(i.tema.subtema)),i=>i.tema!.subtema)].filter(([,l])=>l.length>=10).sort((a,b)=>b[1].length-a[1].length));
  const comentada=(i:Item)=>!!(i.comentario?.conceito&&i.q.enunciado&&i.q.alternativas);
  const comentadas=itens.filter(comentada);
  const resumos=(ler("biblioteca-tep") as Resumo[]);
  const baralhos=(ler("flashcards/indice") as {baralhos:{area:string;subtema:string;ids:string[]}[]}).baralhos;
  const exantemas:Exantema[]=ler("exantemas/doencas");
  const grupo=(p:Prova):Categoria|"tep"|"simulado"=>p.tipo==="externa"?categoria(p)!:p.tipo==="simulado"?"simulado":"tep";
  const provasDe=(g:string)=>provas.filter(p=>grupo(p)===g).sort((a,b)=>b.ano-a.ano||a.nome.localeCompare(b.nome,"pt-BR"));
  const temPagina=(p:Prova)=>p.tipo!=="simulado"&&p.total>=5;

  const a=(caminho:string,rotulo:string)=>`<a href="${raiz}${caminho}">${escapar(rotulo)}</a>`;
  const app=(rota:string,rotulo:string)=>`<a class="acao" href="${raiz}#/${escapar(rota)}">${escapar(rotulo)}</a>`;
  const linkProva=(p:Prova)=>temPagina(p)?a("provas-anteriores/"+p.id+"/",nomeProva(p)):escapar(nomeProva(p));
  const rotaTema=(s:string)=>"questoes/"+slug(s)+"/";
  const linkTema=(s:string)=>porTema.has(s)?a(rotaTema(s),s):escapar(s);
  const ordem=(assuntos:string[])=>`<ol class="lista-busca">${assuntos.map(s=>`<li>${linkTema(s)}</li>`).join("")}</ol>`;
  const rotaQuestao=(i:Item)=>`questoes/${i.prova.id}-${i.q.numero}/`;
  const alternativas=(q:Questao)=>`<ol class="alternativas" type="A">${(q.alternativas??[]).map(t=>`<li>${escapar(t)}</li>`).join("")}</ol>`;
  const enunciado=(q:Questao)=>(q.enunciado??"").split(/\n{2,}/).map(p=>`<p>${escapar(p)}</p>`).join("");
  const resposta=(i:Item)=>i.q.gabarito?`<p><strong>Gabarito da banca: ${i.q.gabarito}</strong>${i.prova.preliminar?" (preliminar)":""}</p>`:"<p>Sem gabarito oficial confirmado.</p>";
  const amostra=(i:Item)=>`<section class="questao"><h3>${escapar(nomeProva(i.prova))}, questão ${i.q.numero}</h3>${enunciado(i.q)}${alternativas(i.q)}${resposta(i)}${comentada(i)?`<p>${a(rotaQuestao(i),"Ler o comentário da questão")}</p>`:""}</section>`;
  const serve=(i:Item)=>!!(i.q.gabarito&&i.q.alternativas&&i.q.enunciado&&!i.q.imagem&&i.q.enunciado.length>70&&i.q.enunciado.length<900&&!PEDE_FIGURA.test(i.q.enunciado));
  /** Do assunto que mais aparece ao que menos aparece. */
  const emOrdem=(l:Item[])=>[...Map.groupBy(l.filter(i=>i.tema&&!SEM_PAGINA.test(i.tema.subtema)),i=>i.tema!.subtema)].sort((x,y)=>y[1].length-x[1].length).map(([s])=>s);

  const NAV:[string,string][]=[["banco-de-questoes-de-pediatria/","Banco de questões"],["tep/","TEP"],["residencia-r4-pediatria/","R4"],["residencia-r1-pediatria/","R1"],["provas-anteriores/","Provas anteriores"],["resumos/","Resumos"],["calculadoras-pediatricas/","Calculadoras"]];
  const RODAPE:[string,string][]=[...NAV,["questoes/","Questões por tema"],["revalida-pediatria/","Revalida e Enamed"],["concurso-pediatra/","Concursos para pediatra"],["titulo-em-neonatologia/","Título em Neonatologia"],["simulado-tep/","Simulados"],["flashcards-de-pediatria/","Flashcards"],["exantemas-na-infancia/","Exantemas"],["temas/","Temas que mais caem"],["vacinas/","Calendário vacinal"],["blog/","Guias de estudo"],...cursos.map(c=>[c.caminho,c.nome] as [string,string])];
  const saida:PaginaDeBusca[]=[];
  function pagina(caminho:string,titulo:string,descricao:string,trilha:[string,string][],h1:string,corpo:string,tipo="WebPage"){
    const url=base+caminho,imagem=base+"blog/biblioteca-dia.webp",completo=titulo.length>65?titulo.replace(/(:| com) gabarito$/,""):titulo.length>50?titulo:titulo+" | Ped Questões",resumo=encurtar(descricao,158);
    const passos:[string,string][]=[["","Ped Questões"],...trilha,[caminho,h1]];
    const dados=[{"@context":"https://schema.org","@type":tipo,name:titulo,description:resumo,url,inLanguage:"pt-BR",isPartOf:{"@type":"WebSite",name:"Ped Questões",url:base},
      publisher:{"@type":"Organization","@id":base+"#organizacao",name:"Ped Questões",alternateName:outrosNomes,url:base,logo:base+"gigi-q-512.png"},audience:{"@type":"EducationalAudience",educationalRole:"student"}},
      {"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:passos.map(([item,name],i)=>({"@type":"ListItem",position:i+1,name,item:base+item}))}];
    saida.push({caminho,titulo:completo,descricao:resumo,html:`<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
${temaSalvo}
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapar(completo)}</title>
<meta name="description" content="${escapar(resumo)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Ped Questões">
<meta property="og:title" content="${escapar(completo)}"><meta property="og:description" content="${escapar(resumo)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${imagem}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${raiz}gigi-q-48.png"><link rel="stylesheet" href="${raiz}blog/blog.css">
${dados.map(d=>`<script type="application/ld+json">${json(d)}</script>`).join("\n")}
</head><body class="busca">
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<header><a class="marca" href="${raiz}" aria-label="Ped Questões, início"><img src="${raiz}blog/marca.webp" alt="Ped Questões" width="164" height="55"><img class="letras" src="${raiz}blog/marca.webp" alt="" width="164" height="55"></a>
<nav aria-label="Páginas principais">${NAV.map(([c,r])=>a(c,r)).join("")}</nav></header>
<main id="conteudo">
<nav class="caminho" aria-label="Caminho da página">${passos.slice(0,-1).map(([c,r])=>a(c,r)+' <span aria-hidden="true">/</span> ').join("")}<span aria-current="page">${escapar(h1)}</span></nav>
<article><h1>${escapar(h1)}</h1>
${corpo}
</article></main>
<footer><nav aria-label="Todas as áreas">${RODAPE.map(([c,r])=>a(c,r)).join("")}</nav><p>Ped Questões, também escrito PedQuestões: banco de questões de pediatria. Material de estudo para médicos e estudantes de medicina. Não substitui o julgamento clínico.</p></footer>
</body></html>`});
  }

  const PROVAS:[string,string]=["provas-anteriores/","Provas anteriores"],QUESTOES:[string,string]=["questoes/","Questões por tema"];
  const totalDe=(l:Prova[])=>l.reduce((s,p)=>s+p.total,0);
  const anos=(l:Prova[])=>{const v=l.map(p=>p.ano);const x=Math.min(...v),y=Math.max(...v);return x===y?String(x):x+" a "+y};
  const quadro=tabela(["Prova","Para quem","Anos"],objetivos.map(o=>{const l=provasDe(o.grupo);return [a(o.caminho,o.nome),escapar(o.nivel),anos(l)]}));

  const porEspecialidade=listaProgramas.map(id=>[id,provasDe("r4").filter(p=>programasDe(p.id).includes(id))] as const).filter(([,l])=>l.length).sort((x,y)=>totalDe(y[1])-totalDe(x[1]));
  const rotaEspecialidade=(e:Programa)=>"residencia-r4-pediatria/"+ENDERECO[e]+"/";
  const bancas=[...Map.groupBy(provas.filter(p=>p.tipo==="externa"&&p.nome.includes(" · ")&&temPagina(p)),p=>p.nome.split(" · ")[0])].filter(([,l])=>l.length>=3).sort((x,y)=>y[1].length-x[1].length);
  const rotaBanca=(b:string)=>"provas-anteriores/banca-"+slug(b)+"/";

  // Uma página por objetivo.
  for(const o of objetivos){
    const l=provasDe(o.grupo),meus=l.flatMap(p=>daProva.get(p.id)??[]);
    const especialidade=o.grupo==="r4"?porEspecialidade:[];
    pagina(o.caminho,o.titulo,o.descricao.replace("{provas}",conta(l.length,"prova","provas")),[],o.h1,
      o.texto.map(p=>`<p>${escapar(p)}</p>`).join("")
      +`<p class="numeros"><strong>${conta(l.length,"caderno","cadernos")}</strong>, de ${anos(l)}.</p>`
      +app(o.rota,o.acao)
      +(especialidade.length?"<h2>Provas por especialidade</h2>"+tabela(["Especialidade","Provas"],especialidade.map(([e,x])=>[a(rotaEspecialidade(e),nomePrograma(e)),mil(x.length)]))+"<p>A especialidade é a da vaga, conforme o caderno ou o edital. Uma prova que seleciona para duas áreas conta nas duas linhas.</p>":"")
      +"<h2>Os assuntos que mais aparecem</h2>"+ordem(emOrdem(meus).slice(0,20))
      +(o.grupo==="tep"?`<p>${a("temas/","Ver os temas que mais caem no TEP por área e período")}</p>`:"")
      +`<h2>Provas anteriores com gabarito</h2>`+lista(l.map(linkProva),"lista-busca colunas")
      +"<h2>Para estudar junto</h2>"+lista([a("resumos/",conta(resumos.length,"resumo","resumos")+" de pediatria"),a("flashcards-de-pediatria/","Flashcards com revisão no dia certo"),a("calculadoras-pediatricas/","Calculadoras e curvas de crescimento"),a("blog/cronograma-de-estudos-para-o-tep/","Como montar o cronograma de estudos"),...(CURSOS_DE[o.grupo]??["curso-de-pediatria/"]).map(c=>a(c,cursos.find(x=>x.caminho===c)!.nome))])
      +"<h2>Perguntas comuns</h2>"+o.perguntas.map(([p,r])=>`<h3>${escapar(p)}</h3><p>${escapar(r)}</p>`).join("")
      +"<h2>Outros objetivos</h2>"+lista(objetivos.filter(x=>x!==o).map(x=>a(x.caminho,x.nome))));
  }

  pagina("banco-de-questoes-de-pediatria/","Banco de questões de pediatria: TEP, R4, R1 e Revalida",
    `Ped Questões: ${maisDeQuestoes} de pediatria, do TEP, da residência R4 e R1, do Revalida e de concursos, com resumos, flashcards, simulados e calculadoras.`,[],"Banco de questões de pediatria",
    `<p>O Ped Questões reúne ${maisDeQuestoes} de pediatria, separadas por prova, assunto e ano. Você responde, confere o gabarito da banca, lê o comentário quando a questão já tem um e volta ao que errou.</p>`
    +app("treinar","Treinar questões")+"<h2>Escolha pela prova e pelo seu momento</h2>"+quadro
    +"<h2>O que você encontra</h2>"+lista([
      `<strong>Questões do TEP comentadas.</strong> Muitas objetivas já têm comentário com citação dos livros. As provas de outras bancas trazem o gabarito, ainda sem comentário.`,
      `<strong>${a("resumos/","Resumos")}.</strong> ${conta(resumos.length,"assunto","assuntos")} de pediatria, a partir do que as provas cobram.`,
      `<strong>${a("flashcards-de-pediatria/","Flashcards")}.</strong> ${conta(baralhos.reduce((s,b)=>s+b.ids.length,0),"cartão","cartões")} em ${conta(baralhos.length,"baralho","baralhos")}.`,
      `<strong>${a("simulado-tep/","Simulados")}.</strong> Questões próprias no formato da prova.`,
      `<strong>${a("calculadoras-pediatricas/","Calculadoras")}.</strong> Escores, contas do plantão e curvas de crescimento, em versão de teste.`,
      `<strong>${a("exantemas-na-infancia/","Manual de exantemas")}.</strong> ${conta(exantemas.length,"doença","doenças")} para comparar.`,
      `<strong>Cronograma e desempenho.</strong> Metas do dia, revisão dos erros e acertos por área.`])
    +"<h2>Assuntos com mais questões</h2>"+lista([...porTema].slice(0,24).map(([s])=>linkTema(s)),"lista-busca colunas")+`<p>${a("questoes/","Ver todos os temas")}</p>`
    +"<h2>De onde vêm as questões</h2><p>As questões são transcritas dos cadernos publicados e o gabarito é o da banca. Quando só há gabarito preliminar, a prova avisa. Os simulados do Ped Questões são autorais e aparecem identificados.</p>","CollectionPage");

  // Quem busca "curso" ou "aula".
  const maisCairam=(g:string,n:number)=>ordem(emOrdem(provasDe(g).flatMap(p=>daProva.get(p.id)??[])).slice(0,n));
  const porArea=()=>[...Map.groupBy(resumos,r=>r.area)].sort((x,y)=>x[0].localeCompare(y[0],"pt-BR")).map(([g,l])=>`<h3>${escapar(g)}</h3>`+lista(l.map(r=>a("resumos/"+r.id+"/",r.titulo)),"lista-busca colunas")).join("");
  for(const c of cursos)pagina(c.caminho,c.titulo,c.descricao,[],c.h1,
    c.corpo({a,app,lista,tabela,tema:linkTema,caiu:maisCairam,resumos:porArea})
    +"<h2>Perguntas comuns</h2>"+c.perguntas.map(([p,x])=>`<h3>${escapar(p)}</h3><p>${escapar(x)}</p>`).join("")
    +"<h2>Outras páginas para o seu momento</h2>"+lista(cursos.filter(x=>x!==c).map(x=>a(x.caminho,x.nome))));

  // Quem busca "prova de R4 de neonatologia" ou "Enare pediatria" cai direto na lista certa.
  const R4=objetivos.find(o=>o.grupo==="r4")!;
  for(const [e,l] of porEspecialidade){
    const q=l.flatMap(p=>daProva.get(p.id)??[]),nome=nomePrograma(e),geral=e==="geral",escrito=textoR4(e),juntas=geral?0:l.filter(p=>programasDe(p.id).length>1).length;
    pagina(rotaEspecialidade(e),geral?"R4 de pediatria: provas gerais com gabarito":`R4 de ${nome}: provas e gabarito`,
      geral?`${conta(l.length,"prova","provas")} de R4 com pré-requisito em Pediatria, de ${anos(l)}, com gabarito.`
        :`${conta(l.length,"prova","provas")} de residência que ${l.length===1?"seleciona":"selecionam"} para ${nome}, de ${anos(l)}, com gabarito.`,[[R4.caminho,R4.nome]],geral?nome:"R4: "+nome,
      `<p class="numeros"><strong>${conta(l.length,"prova","provas")}</strong>, de ${anos(l)}.</p>`
      +(geral?"<p>São provas de R4 com pré-requisito em Pediatria em que o programa da vaga ainda não foi identificado no caderno.</p>"
        :escrito?`<p>${escapar(escrito.abertura)}</p>`:`<p>Estas provas selecionam para ${escapar(nome)}. Elas cobram pediatria geral e, em parte, a especialidade. Algumas podem estar incompletas no acervo.</p>`)
      +(juntas&&!escrito?`<p>${conta(juntas,"dessas provas também seleciona","dessas provas também selecionam")} para outras áreas.</p>`:"")
      +app("treinar?prova=externa&categoria=r4&programa="+e,"Treinar com estas provas")
      +(escrito?`<h2>Quem seleciona para ${escapar(nome)}</h2><p>${escapar(escrito.quemOferece)}</p><h2>Como cobram</h2><p>${escapar(escrito.comoCobram)}</p><p>${escapar(escrito.observacao)}</p>`:"")
      +"<h2>Provas com gabarito</h2>"+lista(l.map(linkProva),"lista-busca colunas")
      +"<h2>O que mais caiu</h2>"+ordem(emOrdem(q).slice(0,15))
      +(q.some(serve)?"<h2>Questões com gabarito</h2>"+q.filter(serve).slice(0,4).map(amostra).join(""):"")
      +"<p>Confira no edital os programas e os pré-requisitos do ano.</p>"
      +"<h2>Outras especialidades</h2>"+lista(porEspecialidade.filter(([x])=>x!==e).map(([x])=>a(rotaEspecialidade(x),nomePrograma(x))),"lista-busca colunas"));
  }
  for(const [b,l] of bancas){
    const q=l.flatMap(p=>daProva.get(p.id)??[]);
    pagina(rotaBanca(b),`${b}: provas de pediatria com gabarito`,`${conta(l.length,"prova","provas")} de pediatria de ${b}, de ${anos(l)}, com gabarito e os assuntos que mais caíram.`,[["provas-anteriores/","Provas anteriores"]],"Provas de pediatria: "+b,
      `<p>${conta(l.length,"caderno","cadernos")}, de ${anos(l)}.</p>`
      +objetivos.map(o=>[o,l.filter(p=>grupo(p)===o.grupo)] as const).filter(([,x])=>x.length).map(([o,x])=>`<h2>${escapar(o.nome)}</h2>`+lista(x.map(linkProva),"lista-busca colunas")+`<p>${a(o.caminho,"Todas as provas: "+o.nome)}</p>`).join("")
      +"<h2>O que mais caiu</h2>"+ordem(emOrdem(q).slice(0,15)));
  }

  // Provas.
  pagina(PROVAS[0],"Provas anteriores de pediatria com gabarito",`${conta(provas.filter(temPagina).length,"prova","provas")} de pediatria com gabarito: TEP, residência R4 e R1, Revalida, concursos e título em Neonatologia.`,[],PROVAS[1],
    "<p>Escolha a prova para ver o gabarito, os assuntos cobrados e algumas questões. Depois, responda a prova na ordem do caderno.</p>"+quadro
    +"<h2>Por banca ou instituição</h2>"+lista(bancas.map(([b,l])=>a(rotaBanca(b),b)+` <small>${conta(l.length,"prova","provas")}</small>`),"lista-busca colunas")
    +objetivos.map(o=>`<h2>${escapar(o.nome)}</h2>`+lista(provasDe(o.grupo).map(linkProva),"lista-busca colunas")).join(""),"CollectionPage");
  for(const p of provas.filter(temPagina)){
    const l=daProva.get(p.id)!,o=objetivos.find(x=>x.grupo===grupo(p))!,nome=nomeProva(p),discursiva=p.tipo==="discursiva",caiu=emOrdem(l);
    const titulo=discursiva?"Prova discursiva do TEP "+p.ano:p.tipo==="objetiva"?"Prova do TEP "+p.ano+" com gabarito":nome+(/pedi|infan|neonat/i.test(nome)?"":", pediatria")+": gabarito";
    const parte=["r1","revalida"].includes(o.grupo)?" Entram só as questões de pediatria do caderno.":"";
    const rota=`treinar?${p.tipo==="objetiva"?"":"prova="+p.tipo+"&"}edicao=${encodeURIComponent(p.id)}&n=todas`;
    pagina("provas-anteriores/"+p.id+"/",titulo,discursiva?`Prova discursiva do TEP ${p.ano}: leia os casos de pediatria, escreva a sua resposta e confira o que revisar em cada assunto.`
      :`${nome}: questões e gabarito${caiu.length?". O que mais caiu: "+caiu.slice(0,3).join(", "):""}.`,[PROVAS,[o.caminho,o.nome]],titulo,
      `<p>${discursiva?"Casos discursivos":"Questões objetivas"} de ${p.ano}.${parte}${discursiva?"":" Questões anuladas ou repetidas em outro caderno podem ficar fora da lista."}</p>`
      +(p.preliminar?"<p><strong>O gabarito disponível desta prova é o preliminar.</strong> Pode ter mudado depois dos recursos.</p>":"")+app(rota,"Responder esta prova")
      +(caiu.length?"<h2>O que caiu</h2><p>Do assunto mais cobrado ao menos cobrado.</p>"+ordem(caiu):"")
      +(discursiva?"":"<h2>Gabarito</h2>"+tabela(["Questão","Resposta","Assunto"],l.map(i=>[comentada(i)?a(rotaQuestao(i),"Questão "+i.q.numero):String(i.q.numero),i.q.gabarito??"Sem gabarito oficial",i.tema&&i.tema.tema!=="Sem classificação"?escapar(i.tema.subtema==="Outros"?i.tema.tema:i.tema.subtema):""])))
      +(discursiva?"<h2>Os casos</h2>"+l.map(i=>`<section class="questao"><h3>Caso ${i.q.numero}</h3>${enunciado(i.q)}</section>`).join("")
        :l.some(serve)?"<h2>Questões da prova</h2>"+l.filter(serve).slice(0,4).map(amostra).join(""):"")
      +(p.fonte&&/^https?:/.test(p.fonte)?`<h2>Fonte</h2><p><a href="${escapar(p.fonte)}" rel="nofollow noopener">Caderno publicado pela banca</a></p>`:"")
      +`<h2>Continue</h2>`+lista([a(o.caminho,"Todas as provas: "+o.nome),a("questoes/","Questões por tema")]));
  }

  // Temas.
  pagina(QUESTOES[0],"Questões de pediatria por tema",`Questões de pediatria separadas em ${porTema.size} temas, de asma e vacinação a neonatologia, com gabarito de provas do TEP, residência e concursos.`,[],QUESTOES[1],
    "<p>Escolha um assunto para ver questões com gabarito e treinar só com ele.</p>"
    +[...Map.groupBy([...porTema],([,l])=>l[0].tema!.tema)].sort((x,y)=>x[0].localeCompare(y[0],"pt-BR")).map(([area,l])=>`<h2>${escapar(area)}</h2>`+lista(l.map(([s])=>linkTema(s)),"lista-busca colunas")).join(""),"CollectionPage");
  for(const [s,l] of porTema){
    const boas=l.filter(serve),doTep=boas.filter(comentada).slice(-4),fora=[...Map.groupBy(boas.filter(i=>i.prova.tipo==="externa"),i=>grupo(i.prova)).values()].map(x=>x[0]).slice(0,4);
    const livros=resumos.filter(r=>r.titulo===s||r.subtemas?.includes(s)),area=l[0].tema!.tema;
    const externas=l.some(i=>i.prova.tipo==="externa"),tep=l.some(i=>i.prova.tipo==="objetiva");
    const filtro=[...new Set(l.map(i=>i.tema!.tema+"/"+s))].map(t=>"tema="+encodeURIComponent(t)).join("&");
    const parecidos=[...porTema].filter(([x,y])=>x!==s&&y[0].tema!.tema===area).slice(0,8);
    pagina(rotaTema(s),`Questões de ${s} em pediatria`,`Questões de ${s} em provas de pediatria, com gabarito: TEP, residência R4 e R1, Revalida e concursos.`,[QUESTOES],"Questões de "+s,
      `<p>Questões sobre ${escapar(s)}, na área de ${escapar(area)}, das provas anteriores do acervo.</p>`
      +(tep?app("treinar?"+filtro,"Treinar no TEP"):"")+" "+(externas?app("treinar?prova=externa&"+filtro,"Treinar nas outras provas"):"")
      +(livros.length?"<h2>Resumo do assunto</h2>"+lista(livros.map(r=>a("resumos/"+r.id+"/","Resumo de "+r.titulo))):"")
      +"<h2>Onde este tema aparece</h2>"+lista(objetivos.filter(o=>l.some(i=>grupo(i.prova)===o.grupo)).map(o=>a(o.caminho,o.nome)))
      +(doTep.length+fora.length?"<h2>Questões com gabarito</h2>"+[...doTep,...fora].map(amostra).join(""):"")
      +(parecidos.length?`<h2>Outros temas de ${escapar(area)}</h2>`+lista(parecidos.map(([x])=>linkTema(x)),"lista-busca colunas"):""));
  }
  // Uma página por questão comentada do TEP, com o começo do comentário.
  for(const [n,i] of comentadas.entries()){
    const {q,prova,tema}=i,c=i.comentario!,s=tema&&!SEM_PAGINA.test(tema.subtema)?tema.subtema:tema?.tema!=="Sem classificação"?tema?.tema:undefined;
    const partes:string[]=[];let tamanho=0;
    for(const p of c.conceito!.split(/\n{2,}/)){
      if(tamanho>650)break;
      if(/^(#|\||!|\s*$)/.test(p))continue;
      partes.push(texto(p));tamanho+=p.length;
    }
    const antes=comentadas[n-1],depois=comentadas[n+1],h1=`Questão ${q.numero} do TEP ${prova.ano}${s?": "+s:""}`;
    pagina(rotaQuestao(i),h1.length>62?h1.split(":")[0]+" comentada":h1,`TEP ${prova.ano}, questão ${q.numero}, comentada: ${q.enunciado}`,[["provas-anteriores/"+prova.id+"/","TEP "+prova.ano],...(s&&porTema.has(s)?[[rotaTema(s),s] as [string,string]]:[])],h1,
      `<section class="questao">${enunciado(q)}${q.imagem?`<img src="${raiz}provas/${escapar(q.imagem)}" alt="Figura da questão ${q.numero} do TEP ${prova.ano}" loading="lazy">`:""}${alternativas(q)}${resposta(i)}</section>`
      +"<h2>Comentário</h2>"+partes.join("")+(c.alerta?`<p><strong>Atenção.</strong> ${linha(c.alerta)}</p>`:"")
      +`<p>O comentário completo explica cada alternativa.</p>`+app("questao/"+encodeURIComponent(prova.id+":"+q.numero),"Abrir a questão e o comentário")
      +"<h2>Continue</h2>"+lista([...(antes?[a(rotaQuestao(antes),`Questão ${antes.q.numero} do TEP ${antes.prova.ano}`)]:[]),...(depois?[a(rotaQuestao(depois),`Questão ${depois.q.numero} do TEP ${depois.prova.ano}`)]:[]),...(s&&porTema.has(s)?[a(rotaTema(s),"Mais questões de "+s)]:[])]));
  }

  // Calculadoras: o aviso de uso só para estudo acompanha cada uma, como no aplicativo.
  const AVISO="<p class=\"aviso\"><strong>Apenas para estudo.</strong> Não use para decidir a conduta de um paciente. Analise caso a caso e confira na fonte: a decisão clínica é de quem atende.</p>";
  const CALC:[string,string]=["calculadoras-pediatricas/","Calculadoras pediátricas"];
  pagina(CALC[0],"Calculadoras pediátricas: escores e curvas de crescimento",`${ferramentas.length} calculadoras de pediatria para estudo: Apgar, PECARN, Holliday-Segar, TIG, Phoenix, pressão arterial e curvas de crescimento.`,[],CALC[1],
    AVISO+"<p>Escores, contas e curvas que aparecem na prova e no plantão, com a fonte de cada um.</p>"+app("calculadoras","Abrir as calculadoras")
    +[...Map.groupBy(ferramentas,f=>f.grupo)].map(([g,l])=>`<h2>${escapar(g)}</h2>`+lista(l.map(f=>a(CALC[0]+f.id+"/",f.nome)+": "+escapar(f.descricao)))).join(""),"CollectionPage");
  for(const f of ferramentas){
    pagina(CALC[0]+f.id+"/",f.nome+": calculadora",f.nome+". "+f.descricao+" Para "+f.publico.charAt(0).toLowerCase()+f.publico.slice(1).replace(/\.$/,"")+".",[CALC],f.nome,
      AVISO+`<p>${escapar(f.descricao)}</p><p><strong>Para quem:</strong> ${escapar(f.publico)}</p>`+app("calculadoras/"+f.id,"Abrir a calculadora")
      +"<h2>O que ela pede</h2>"+lista(f.entradas.map(e=>escapar(e.rotulo)))
      +"<h2>Outras calculadoras</h2>"+lista(ferramentas.filter(x=>x!==f&&x.grupo===f.grupo).map(x=>a(CALC[0]+x.id+"/",x.nome)).concat(a(CALC[0],"Ver todas"))));
  }

  const simulados=provasDe("simulado");
  pagina("simulado-tep/","Simulado para o TEP: questões no formato da prova",`${simulados.length} simulados de pediatria com questões próprias, no formato da prova de título, para treinar com tempo marcado.`,[],"Simulado para o TEP",
    `<p>Os Ped Questões Simulados são ${conta(simulados.length,"caderno","cadernos")} de questões autorais, escritas a partir dos temas que as provas cobram. Não são questões oficiais e não têm vínculo com a SBP.</p>`+app("treinar/provas","Escolher um simulado")
    +"<h2>Simulados por tema</h2>"+lista(simulados.map(p=>escapar(nomeProva(p))),"lista-busca colunas")
    +`<h2>Prefere uma prova real?</h2><p>${a("tep/","Veja as provas anteriores do TEP")}.</p>`);
  pagina("flashcards-de-pediatria/","Flashcards de pediatria para o TEP e a residência",`${conta(baralhos.reduce((s,b)=>s+b.ids.length,0),"flashcard","flashcards")} de pediatria em ${conta(baralhos.length,"tema","temas")}, com revisão no dia certo.`,[],"Flashcards de pediatria",
    "<p>Cartões de pergunta e resposta por assunto. O que você erra volta antes; o que você sabe demora mais a voltar.</p>"+app("flashcards","Abrir os flashcards")
    +[...Map.groupBy(baralhos,b=>b.area)].map(([g,l])=>`<h2>${escapar(g)}</h2>`+lista(l.map(b=>linkTema(b.subtema)+` <small>${conta(b.ids.length,"cartão","cartões")}</small>`),"lista-busca colunas")).join(""),"CollectionPage");

  // Exantemas: só como reconhecer, sem conduta nem dose.
  const EXA:[string,string]=["exantemas-na-infancia/","Exantemas na infância"];
  pagina(EXA[0],"Exantemas na infância: manual para comparar",`${exantemas.length} doenças com exantema na criança, com os achados que ajudam a diferenciar sarampo, varicela, escarlatina, Kawasaki e outras.`,[],EXA[1],
    "<p>Compare as doenças pelos achados. Material de estudo para médicos e estudantes.</p>"+app("exantemas","Montar o quadro no manual")+lista(exantemas.map(d=>a(EXA[0]+d.id+"/",d.nome)+": "+escapar(d.frase))),"CollectionPage");
  for(const d of exantemas){
    pagina(EXA[0]+d.id+"/",encurtar(d.nome,42)+": exantema em pediatria",d.frase,[EXA],d.nome,
      `<p>${escapar(d.frase)}</p>`+(d.outrosNomes?.length?`<p><strong>Outros nomes:</strong> ${escapar(d.outrosNomes.join(", "))}</p>`:"")+app("exantemas/"+d.id,"Ver no manual")
      +"<h2>Achados</h2>"+lista(d.achados.map(x=>escapar(x.porque)+(x.fonte?` <small>${escapar(x.fonte.obra+(x.fonte.pagina?", p. "+x.fonte.pagina:""))}</small>`:"")))
      +`<p>Material de estudo para médicos e estudantes. ${a(EXA[0],"Comparar com outras doenças")}</p>`);
  }
  return saida;
}

/** Texto das telas do aplicativo que também recebem visita da busca. */
export function textoDaTela(caminho:string|undefined,base:string){
  const raiz=new URL(base).pathname;
  if(caminho==="vacinas/"){
    const c=ler("vacinas/calendario") as {aviso:string;fontes:{nome:string}[];vacinas:{nome:string}[]};
    return `<p>${escapar(c.aviso)}</p><h2>Vacinas</h2>`+lista(c.vacinas.map(v=>escapar(v.nome)))+"<h2>Fontes</h2>"+lista(c.fontes.map(f=>escapar(f.nome)));
  }
  if(caminho==="temas/"){
    const temas:Record<string,Tema>=ler("provas/temas"),n=new Map<string,number>();
    for(const p of (ler("provas/catalogo") as Prova[]).filter(p=>p.tipo==="objetiva"))for(const q of ler("provas/"+p.id) as Questao[]){
      const s=temas[p.id+":"+q.numero]?.subtema;
      if(s&&!SEM_PAGINA.test(s))n.set(s,(n.get(s)??0)+1);
    }
    return "<h2>Assuntos com mais questões no TEP</h2>"+lista([...n].sort((a,b)=>b[1]-a[1]).slice(0,40).map(([s])=>escapar(s)))+`<p><a href="${raiz}questoes/">Ver as questões por tema</a></p>`;
  }
  return "";
}

/** O que aparece enquanto o aplicativo abre, e o que lê quem não executa JavaScript. O React substitui este trecho. */
export const comTexto=(html:string,conteudo:string)=>html.replace(/(<div id="ped-retomar"[\s\S]*?<\/div>\s*<\/div>)/,(_,m)=>m+`
      <div style="max-width:44rem;margin:0 auto;padding:0 1.25rem 4rem;font:16px/1.7 system-ui,sans-serif">${conteudo}</div>`);
export const textoInicial=(base:string)=>`<h1>Ped Questões: banco de questões de pediatria</h1>
<p>O Ped Questões (PedQuestões) reúne ${maisDeQuestoes} do TEP, da residência R4 e R1, do Revalida e de concursos para pediatra, com resumos, flashcards, simulados e cronograma.</p>
<ul>${[["banco-de-questoes-de-pediatria/","Banco de questões de pediatria"],["tep/","TEP, título de especialista em Pediatria"],["residencia-r4-pediatria/","Residência R4 em pediatria"],["residencia-r1-pediatria/","Pediatria para a residência R1"],["revalida-pediatria/","Revalida e Enamed"],["concurso-pediatra/","Concursos para pediatra"],["titulo-em-neonatologia/","Título em Neonatologia"],["provas-anteriores/","Provas anteriores com gabarito"],["questoes/","Questões por tema"],["resumos/","Resumos de pediatria"],["flashcards-de-pediatria/","Flashcards"],["simulado-tep/","Simulados"],["calculadoras-pediatricas/","Calculadoras pediátricas"],["exantemas-na-infancia/","Exantemas na infância"],["blog/","Guias de estudo"],...cursos.map(c=>[c.caminho,c.nome])].map(([c,r])=>`<li><a href="${new URL(base).pathname}${c}">${r}</a></li>`).join("")}</ul>`;
