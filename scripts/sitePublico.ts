import {dados,paginasPublicas} from "../src/sitePublico.ts";

const escapar=(s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");

export function cabecalho(html:string,p:ReturnType<typeof paginasPublicas>[number],base:string){
  const info=dados(p,base);
  return html.replace(/<!-- inicio-ped -->[\s\S]*?<!-- fim-ped -->/,()=>`<!-- inicio-ped -->
    <title>${escapar(p.titulo)}</title>
    <meta name="description" content="${escapar(p.descricao)}">
    <meta name="robots" content="index,follow,max-image-preview:large">
    <link rel="canonical" href="${info.url}">
    <meta property="og:title" content="${escapar(p.titulo)}">
    <meta property="og:description" content="${escapar(p.descricao)}">
    <meta property="og:url" content="${info.url}">
    <meta property="og:image" content="${info.image}">
    <meta property="og:image:alt" content="Biblioteca ilustrada do Ped Questões, banco de questões de pediatria">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Ped Questões">
    <meta property="og:locale" content="pt_BR">
    <meta name="twitter:card" content="summary_large_image">
    <script type="application/ld+json">${JSON.stringify(info).replaceAll("<","\\u003c")}</script>
    <!-- fim-ped -->`);
}

export function erro404(base:string){
  const raiz=new URL(base).pathname;
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="robots" content="noindex">
<title>Página não encontrada | Ped Questões</title>
<a href="${raiz}">Voltar ao Ped Questões</a>
<script>
const raiz=${JSON.stringify(raiz)};
const rota=location.pathname.slice(raiz.length).replace(/^\\/+|\\/+$/g,"");
if(location.pathname!==raiz) location.replace(raiz+(location.hash.startsWith("#/")?location.hash:"#/"+rota+location.search));
</script></html>`;
}
