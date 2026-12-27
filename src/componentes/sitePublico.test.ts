import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {afterEach,expect,test,vi} from "vitest";
import {gerar} from "../../scripts/blog";
import {cabecalho,erro404} from "../../scripts/sitePublico";
import {dominio,paginaAtual,paginasPublicas,atualizarPagina} from "../sitePublico";
import {linkPublico,rotaDoEndereco,rotaDoLink} from "../rota";
import {GUIAS_PUBLICOS,ROTAS_DO_SITE} from "./portal/rotas";
import {paginasDeBusca} from "../../scripts/busca";

const livros=[{id:"anemias",titulo:'Anemias & "revisão" <teste>',area:"Hemato-onco"}];
afterEach(()=>vi.unstubAllGlobals());

test("o mapa inclui o leitor aberto, sem páginas de conta, caderno ou filtros",()=>{
  const arquivos=gerar(dominio,paginasPublicas(livros));
  const mapa=String(arquivos.get("sitemap.xml"));
  expect(mapa).toContain("<loc>"+dominio+"resumos/anemias/</loc>");
  expect(mapa).not.toMatch(/#|\/(caderno|admin|conta|treinar|sessao)\//);
  for(const rota of ["conta","admin","resumos/caderno","resumos/inexistente","sessao/123","treinar"]){
    expect(paginaAtual(rota.split("/"),livros).caminho).toBeUndefined();
  }
});

test("a prévia está no HTML, com caracteres especiais tratados e imagem existente",()=>{
  const pagina=paginaAtual(["resumos","anemias"],livros);
  const html=cabecalho(readFileSync("index.html","utf8"),pagina,dominio);
  expect(html).toContain("Anemias &amp; &quot;revisão&quot; &lt;teste&gt;");
  expect(html.match(/<title>/g)).toHaveLength(1);
  const info=JSON.parse(html.match(/ld\+json">(.+?)<\/script>/)![1]);
  expect(info.name).toBe(pagina.titulo);
  expect(info.url).toBe(dominio+pagina.caminho);
  expect(gerar().has(info.image.slice(dominio.length))).toBe(true);
});

test("endereço público, link antigo e volta de página privada",()=>{
  const campos=new Map<string,Record<string,string>>();
  vi.stubGlobal("document",{querySelector:(chave:string)=>{
    if(!campos.has(chave))campos.set(chave,{});
    return campos.get(chave);
  }});
  vi.stubGlobal("__SITE_PED__",dominio);
  vi.stubGlobal("__LIVROS_PED__",livros);
  vi.stubGlobal("location",new URL(dominio+"resumos/anemias/"));
  expect(rotaDoEndereco()).toBe("#/resumos/anemias");
  location.hash="#/conta";
  expect(rotaDoEndereco()).toBe("#/conta");
  atualizarPagina(["conta"]);
  expect(campos.get('meta[name="robots"]')?.content).toBe("noindex");
  atualizarPagina(["temas"]);
  expect(document.title).toContain("Temas");
  expect(campos.get('meta[property="og:url"]')?.content).toBe(dominio+"temas/");
  expect(campos.get('meta[name="robots"]')?.content).toMatch(/^index/);
});

test.each([dominio,"https://talesrobertosn.github.io/pediatriaquest/"])("404 preserva caminho e filtro em %s",base=>{
  const codigo=erro404(base).match(/<script>([\s\S]+)<\/script>/)![1];
  const raiz=new URL(base).pathname;
  const replace=vi.fn();
  runInNewContext(codigo,{location:{pathname:raiz+"treinar/",search:"?tema=a",hash:"",replace}});
  expect(replace).toHaveBeenCalledWith(raiz+"#/treinar?tema=a");
});

test("os ícones do manifesto e do cabeçalho têm as dimensões declaradas",()=>{
  const icones=JSON.parse(readFileSync("public/manifest.webmanifest","utf8")).icons;
  const html=readFileSync("index.html","utf8");
  for(const [,sizes,src] of html.matchAll(/sizes="([^"]+)" href="%BASE_URL%([^"]+)"/g))icones.push({sizes,src});
  for(const {src,sizes} of icones){
    const png=readFileSync("public/"+src);
    expect(png.readUInt32BE(16)+"x"+png.readUInt32BE(20)).toBe(sizes);
  }
});

test("toda rota do site tem título próprio",()=>{
  const sem=["investiga",...ROTAS_DO_SITE].filter(r=>paginaAtual(r?r.split("/"):[],livros).titulo.startsWith("Página não encontrada"));
  expect(sem).toEqual([]);
});

test("telas com página própria usam endereço que o Google segue e abrem sem recarregar",()=>{
  for(const c of ["resumos","resumos/asma","temas","vacinas"]){
    expect(linkPublico(c)).toBe("/"+c+"/");
    expect(rotaDoLink(linkPublico(c))).toBe("#/"+c);
  }
  expect(linkPublico("resumos/caderno")).toBe("#/resumos/caderno");
  expect(linkPublico("treinar")).toBe("#/treinar");
  expect(rotaDoLink("#/treinar")).toBe("#/treinar");
  for(const c of ["/tep/","/questoes/asma/","https://exemplo.com/resumos/","#conteudo",null])expect(rotaDoLink(c)).toBeUndefined();
});

test("os links do rodapé abrem páginas que existem",()=>{
  const existem=new Set(paginasDeBusca(dominio).map(p=>p.caminho));
  for(const [caminho] of GUIAS_PUBLICOS)expect(existem.has(caminho),caminho).toBe(true);
});

test("cada resumo tem título e descrição próprios, no tamanho da busca, e data verdadeira no mapa",()=>{
  const reais=JSON.parse(readFileSync("public/biblioteca-tep.json","utf8")) as typeof livros;
  const paginas=paginasPublicas(reais).filter(p=>p.nome);
  expect(new Set(paginas.map(p=>p.titulo)).size).toBe(reais.length);
  for(const p of paginas){
    expect(p.titulo).toContain(p.nome+": resumo");
    expect(p.titulo.length,p.titulo).toBeLessThanOrEqual(65);
    expect(p.descricao.length,p.descricao).toBeGreaterThan(100);
    expect(p.descricao.length,p.descricao).toBeLessThanOrEqual(200);
  }
  expect(String(gerar(dominio,paginasPublicas(reais)).get("sitemap.xml")).match(/<lastmod>\d{4}-\d\d-\d\d<\/lastmod>/g)).toHaveLength(reais.length);
});

test("o nome junto e separado aparece na inicial e no rodapé de todas as páginas públicas",()=>{
  const inicial=paginasPublicas([])[0];
  expect(inicial.descricao).toContain("Ped Questões (PedQuestões)");
  expect(inicial.descricao.length).toBeLessThanOrEqual(160);
  expect(readFileSync("src/componentes/Rodape.tsx","utf8")).toContain("também escrito PedQuestões");
  for(const p of paginasDeBusca(dominio))expect(p.html.includes("também escrito PedQuestões: banco de questões de pediatria"),p.caminho).toBe(true);
});

test("o site se apresenta como banco de questões de pediatria onde o visitante chega",()=>{
  const frase=/banco de questões de pediatria/i;
  for(const arquivo of ["src/paginas/Inicio.tsx","src/paginas/Planos.tsx","src/paginas/Sobre.tsx","src/treino/Login.tsx","src/componentes/Rodape.tsx","src/inicio/Vitrine.tsx","public/manifest.webmanifest"])
    expect(readFileSync(arquivo,"utf8"),arquivo).toMatch(frase);
  const [inicio]=paginasPublicas([]);
  expect(inicio.titulo).toMatch(frase);
  expect(inicio.titulo).toContain("TEP, R4, Revalida e concursos");
  expect(inicio.descricao).toMatch(frase);
  expect(inicio.descricao.length).toBeLessThanOrEqual(160);
});
