import {temaSalvo} from "../tema.ts";
import {dominio,paginasPublicas} from "../../src/sitePublico.ts";
import {cabecalho,erro404} from "../sitePublico.ts";
import {aberturasDosResumos,comTexto,paginasDeBusca,textoDaTela,textoInicial} from "../busca/index.ts";
import {readFileSync} from "node:fs";
import type {Plugin} from "vite";
import {guias} from "./guias";

const pages="https://talesrobertosn.github.io/pediatriaquest/";
const marca="Ped Questões";
const escapar=(s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");

export function gerar(base=dominio,publicas=paginasPublicas([]),busca:ReturnType<typeof paginasDeBusca>=[]){
  if(![pages,"https://pedquestoes.com.br/","https://www.pedquestoes.com.br/"].includes(base))throw Error("Origem do blog inválida");
  const blog=base+"blog/";
  const arquivos=new Map<string,string|Buffer>();
  // Só os resumos têm data de verdade no acervo. Data inventada faz o Google ignorar todas.
  const datas=new Map((JSON.parse(readFileSync("public/biblioteca-tep.json","utf8")) as {id:string;geradoEm?:string}[]).map(r=>["resumos/"+r.id+"/",/^\d{4}-\d\d-\d\d/.exec(r.geradoEm??"")?.[0]]));
  const urls=publicas.map(p=>{const data=datas.get(p.caminho??"");return `<url><loc>${base}${p.caminho}</loc>${data?`<lastmod>${data}</lastmod>`:""}</url>`});
  for(const p of busca){
    if(arquivos.has(p.caminho+"index.html")||publicas.some(x=>x.caminho===p.caminho))throw Error("Endereço repetido: "+p.caminho);
    arquivos.set(p.caminho+"index.html",p.html);
    urls.push(`<url><loc>${base}${p.caminho}</loc></url>`);
  }
  arquivos.set("404.html",erro404(base));
  for(const guia of [undefined,...guias]){
    const pasta=guia?guia.slug+"/":"";
    const url=blog+pasta;
    const rel=guia?"../":"./";
    const site=rel+"../";
    const titulo=guia?.titulo??"Como estudar para a prova de título em Pediatria";
    const resumo=guia?.resumo??"Guias do Ped Questões para estudar para o TEP. Monte seu treino, organize a semana de plantão e aprenda a revisar os erros das provas de pediatria.";
    const arte=guia?.arte??"biblioteca";
    const imagem=blog+arte+"-dia.webp";
    for(const turno of ["dia","noite"]){
      const nome=arte+"-"+turno+".webp";
      arquivos.set("blog/"+nome,readFileSync("src/arte/casa/"+nome));
    }
    const dados={
      "@context":"https://schema.org","@type":guia?"BlogPosting":"Blog",
      name:titulo,headline:titulo,description:resumo,url,image:imagem,inLanguage:"pt-BR",
      author:{"@type":"Organization",name:marca,url:base},
      ...(guia?{isPartOf:{"@type":"Blog",url:blog,name:"Blog Ped Questões"}}:
        {blogPost:guias.map(g=>({"@type":"BlogPosting",url:blog+g.slug+"/",headline:g.titulo}))})
    };
    const caminho=guia?{"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:[
      {"@type":"ListItem",position:1,name:"Blog Ped Questões",item:blog},
      {"@type":"ListItem",position:2,name:titulo,item:url}
    ]}:null;
    const capa=(nome:string)=>`<picture><source data-noite media="not all" srcset="${rel}${nome}-noite.webp"><img src="${rel}${nome}-dia.webp" alt="" ${nome===arte?'fetchpriority="high"':'loading="lazy"'}></picture>`;
    const cards=guias.filter(g=>g!==guia).map(g=>`<a class="cartao" href="${rel}${g.slug}/">${capa(g.arte)}
      <div><b>${g.tema}</b><h3>${escapar(g.titulo)}</h3><p>${escapar(g.resumo)}</p><span>Ler guia</span></div></a>`).join("");
    const html=`<!doctype html>
<html lang="pt-BR"><head>
<meta charset="utf-8">
${temaSalvo}
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapar(titulo)} | Ped Questões</title>
<meta name="description" content="${escapar(resumo)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="${guia?"article":"website"}">
<meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Ped Questões">
<meta property="og:title" content="${escapar(titulo)}"><meta property="og:description" content="${escapar(resumo)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${imagem}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${site}gigi-q-48.png"><link rel="stylesheet" href="${rel}blog.css">
<script type="application/ld+json">${JSON.stringify(dados).replaceAll("<","\\u003c")}</script>
${caminho?`<script type="application/ld+json">${JSON.stringify(caminho).replaceAll("<","\\u003c")}</script>`:""}
</head><body>
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<header><a class="marca" href="${site}" aria-label="Ped Questões, início"><img src="${rel}marca.webp" alt="Ped Questões" width="164" height="55"><img class="letras" src="${rel}marca.webp" alt="" width="164" height="55"></a>
<nav aria-label="Navegação do blog"><a href="${rel}">Blog</a><a class="acao" href="${site}#/treinar">Treinar</a></nav></header>
<main id="conteudo">
${guia?`<nav class="caminho" aria-label="Caminho da página"><a href="../">Blog Ped Questões</a> <span aria-hidden="true">/</span> <span aria-current="page">${escapar(titulo)}</span></nav>`:""}
<section class="capa"><div><b>${guia?.tema??"Blog Ped Questões"}</b>
<h1>${escapar(titulo)}</h1><p>${escapar(resumo)}</p></div><aside aria-hidden="true">${capa(arte)}${guia?"":'<img class="gigi" src="estudando.webp" alt="">'}</aside></section>
${guia?`<article>
<nav aria-label="Neste guia"><b>Neste guia</b><ol>${guia.passos.map(([t],i)=>`<li><a href="#passo-${i+1}">${escapar(t)}</a></li>`).join("")}</ol></nav>
${guia.passos.map(([t,...ps],i)=>`<h2 id="passo-${i+1}">${escapar(t)}</h2>${ps.map(p=>`<p>${escapar(p)}</p>`).join("")}`).join("")}
<a class="acao" href="${site}#/${guia.rota}">${guia.acao}</a>
</article>`:""}
<section class="guias"><h2>${guia?"Continue a leitura":"Por onde começar?"}</h2><div class="grade">${cards}</div></section>
<section><h2>Estude por prova</h2><p>${[["tep/","TEP"],["residencia-r4-pediatria/","Residência R4"],["residencia-r1-pediatria/","Residência R1"],["provas-anteriores/","Provas anteriores com gabarito"],["questoes/","Questões por tema"],["resumos/","Resumos de pediatria"],["curso-preparatorio-tep/","Curso preparatório para o TEP"]].map(([c,r])=>`<a href="${site}${c}">${r}</a>`).join(" · ")}</p></section>
</main><footer>Ped Questões, também escrito PedQuestões: banco de questões de pediatria · Guia de estudo para o TEP <a href="${site}o-que-e-o-ped-questoes/">O que é o Ped Questões</a></footer>
</body></html>`;
    arquivos.set("blog/"+pasta+"index.html",html);
    urls.push(`<url><loc>${url}</loc><image:image><image:loc>${imagem}</image:loc></image:image></url>`);
  }
  arquivos.set("blog/estudando.webp",readFileSync("src/arte/turma/estudando-gigi.webp"));
  arquivos.set("blog/marca.webp",readFileSync("src/arte/marca.webp"));
  arquivos.set("sitemap.xml",`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${urls.join("\n")}</urlset>`);
  arquivos.set("robots.txt","User-agent: *\nAllow: /\nSitemap: "+base+"sitemap.xml\n");
  return arquivos;
}

export function blog(base:string,livros:Parameters<typeof paginasPublicas>[0]):Plugin{
  const publicas=paginasPublicas(livros);
  for(const {id} of livros)if(!/^[a-z0-9-]+$/.test(id)||id==="caderno")throw Error("Endereço de resumo inválido: "+id);
  return {
    name:"blog-ped",
    enforce:"post",
    transformIndexHtml(html){return comTexto(cabecalho(html,publicas[0],base),textoInicial(base))},
    generateBundle(_,bundle){
      const inicio=bundle["index.html"];
      if(inicio?.type!=="asset")throw Error("Faltou a página inicial");
      const casca=String(inicio.source),resumos=aberturasDosResumos();
      for(const p of publicas.slice(1)){
        const id=/^resumos\/(.+)\/$/.exec(p.caminho??"")?.[1],livro=livros.find(l=>l.id===id);
        const conteudo=livro?`<h1>${escapar(livro.titulo)}</h1>${resumos.get(livro.id)??""}`:`<h1>${escapar(p.titulo.split(" | ")[0])}</h1><p>${escapar(p.descricao)}</p>`+textoDaTela(p.caminho,base)
          +(p.caminho==="resumos/"?`<ul>${livros.map(l=>`<li><a href="${new URL(base).pathname}resumos/${l.id}/">${escapar(l.titulo)}</a></li>`).join("")}</ul>`:"");
        this.emitFile({type:"asset",fileName:p.caminho+"index.html",source:cabecalho(casca,p,base).replace(textoInicial(base),()=>conteudo)});
      }
      for(const [fileName,source] of gerar(base,publicas,paginasDeBusca(base)))this.emitFile({type:"asset",fileName,source});
    },
    configureServer(server){
      const arquivos=gerar(base,publicas,paginasDeBusca(base));
      server.middlewares.use((req,res,next)=>{
        const caminho=req.url?.split("?")[0].slice(1)??"";
        const nome=caminho.endsWith("/")?caminho+"index.html":caminho;
        const arquivo=arquivos.get(nome);
        if(!arquivo)return next();
        res.setHeader("Content-Type",nome.endsWith(".webp")?"image/webp":nome.endsWith(".xml")?"application/xml":nome.endsWith(".txt")?"text/plain":"text/html; charset=utf-8");
        res.end(arquivo);
      });
    }
  };
}
