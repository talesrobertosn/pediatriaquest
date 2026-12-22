import {dominio} from "./src/sitePublico.ts";
import { ferramentas } from "./nucleo/registro.ts";
import {temasMaisCobrados} from "./src/inicio/contagem.ts";
import {blog} from "./scripts/blog/index.ts";
import {bibliotecaLocal} from "./scripts/biblioteca-local.ts";
import react from "@vitejs/plugin-react";
import { configurarConta } from "./src/treino/configConta.ts";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";

// O motor filtra por texto e por tema. Um único pedido evita baixar dezenas de cadernos em sequência.
function acervo():Plugin {
  const arquivo = (nome:string) => "public/provas/"+nome+".json";
  const ler = (nome:string) => JSON.parse(readFileSync(arquivo(nome),"utf8"));
  function montar() {
    const provas = ler("catalogo");
    const temas = existsSync(arquivo("temas")) ? ler("temas") : {};
    const itens=provas.map(({id}:{id:string})=>{
      const comentarios=existsSync(arquivo("comentarios/"+id)) ? ler("comentarios/"+id) : {};
      return ler(id).map((bruta:{numero:number;imagem?:string})=>{
      const q=comentarios[bruta.numero]?{...bruta,comentada:true}:bruta;
      if(!q.imagem||!/^figuras\/[a-zA-Z0-9_-]+\.png$/.test(q.imagem))return q;
      // O IHDR do PNG informa largura e altura antes de o navegador baixar a figura.
      const png=readFileSync("public/provas/"+q.imagem);
      if(png.toString("hex",0,8)!=="89504e470d0a1a0a"||png.toString("ascii",12,16)!=="IHDR")
        throw Error("Figura PNG inválida em "+id);
      const largura=png.readUInt32BE(16),altura=png.readUInt32BE(20);
      if(!largura||!altura)throw Error("Figura sem dimensões em "+id);
      return {...q,tamanhoImagem:[largura,altura]};
      });
    });
    return JSON.stringify({provas,temas,itens});
  }
  let banco:string;
  return {
    name:"acervo-ped",
    config(_,ambiente){
      let versao="";
      if(ambiente.command==="build"){
        banco=montar();
        versao=createHash("sha256").update(banco).digest("hex").slice(0,20);
      }
      return {define:{__VERSAO_ACERVO__:JSON.stringify(versao)}};
    },
    configureServer(server){
      server.middlewares.use("/treino.json",(_req,res,next)=>{
        try {res.setHeader("Content-Type","application/json");res.end(montar())}
        catch(e){next(e)}
      });
    },
    generateBundle(){this.emitFile({type:"asset",fileName:"treino.json",source:banco})}
  };
}

export default defineConfig(({mode}) => {
  const ler=(nome:string)=>JSON.parse(readFileSync("public/"+nome+".json","utf8"));
  const temas=ler("provas/temas");
  const resumo=temasMaisCobrados(ler("provas/catalogo").filter(p=>p.tipo==="objetiva"&&p.id.startsWith("tep-"))
    .flatMap(prova=>ler("provas/"+prova.id).map(q=>({prova,tema:temas[prova.id+":"+q.numero]?.tema,gabarito:q.gabarito}))));
  resumo.lista=resumo.lista.slice(0,6);
  const livros=ler("biblioteca-tep").map(({id,titulo,area,texto})=>({id,titulo,area,minutos:Math.ceil(texto.split(/\s+/).length/200)}));
  const site=process.env.PED_URL_PUBLICA??dominio;
  const env = loadEnv(mode, process.cwd(), "VITE_SUPABASE_");
  const conta = configurarConta(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY);
  return {
  define: {
    __SITE_PED__: JSON.stringify(site),
    __CONTA_PED__: JSON.stringify(conta),
    __FERRAMENTAS_PED__: JSON.stringify(ferramentas.map(({id,nome,grupo,descricao,publico})=>({id,nome,grupo,descricao,publico}))),
    __TEMAS_PED__: JSON.stringify(resumo),
    __LIVROS_PED__: JSON.stringify(livros)
  },
  base: new URL(site).pathname,
  plugins: [react(),acervo(),blog(site,livros),bibliotecaLocal()],
  build: { outDir: "dist", sourcemap: false }
  };
});
