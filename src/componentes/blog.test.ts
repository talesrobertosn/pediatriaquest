import {describe,expect,test} from "vitest";
import {gerar} from "../../scripts/blog";
import {guias} from "../../scripts/blog/guias";
import {ROTAS_DO_SITE} from "./portal/rotas";

describe.each(["https://talesrobertosn.github.io/pediatriaquest/","https://pedquestoes.com.br/"])("Blog em %s",base=>{
  const arquivos=gerar(base);
  const mapa=String(arquivos.get("sitemap.xml"));
  test("somente páginas públicas com endereço próprio aparecem no mapa",()=>{
    const urls=[...mapa.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
    expect(urls).toEqual([base,base+"temas/",base+"vacinas/",base+"resumos/",base+"blog/",...guias.map(g=>base+"blog/"+g.slug+"/")]);
    expect(new Set(urls).size).toBe(urls.length);
    expect(arquivos.get("robots.txt")).toContain("Sitemap: "+base+"sitemap.xml");
  });
  test("os guias levam a páginas existentes e usam a mesma URL na busca, no compartilhamento e na trilha",()=>{
    const inicio=String(arquivos.get("blog/index.html"));
    for(const guia of guias){
      expect(ROTAS_DO_SITE).toContain(guia.rota);
      const pasta="blog/"+guia.slug+"/",url=base+pasta;
      const html=String(arquivos.get(pasta+"index.html"));
      expect(inicio).toContain('href="./'+guia.slug+'/"');
      expect(html).toContain('rel="canonical" href="'+url+'"');
      expect(html).toContain('property="og:url" content="'+url+'"');
      expect(html).toContain('href="../../#/'+guia.rota+'"');
      expect(html.match(/<h1>/g)).toHaveLength(1);
      const [artigo,caminho]=[...html.matchAll(/<script type="application\/ld\+json">(.+?)<\/script>/g)].map(m=>JSON.parse(m[1]));
      expect(artigo.url).toBe(url);
      expect(arquivos.has(artigo.image.slice(base.length))).toBe(true);
      expect(caminho.itemListElement.map((i:{item:string})=>i.item)).toEqual([base+"blog/",url]);
    }
  });
});
