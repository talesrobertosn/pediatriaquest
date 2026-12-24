import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {afterEach,expect,test,vi} from "vitest";
import {gerar} from "../../scripts/blog";
import {cabecalho,erro404} from "../../scripts/sitePublico";
import {dominio,paginaAtual,paginasPublicas,atualizarPagina} from "../sitePublico";
import {rotaDoEndereco} from "../rota";
import {ROTAS_DO_SITE} from "./portal/rotas";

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
