import {equivalencias} from "./src/treino/equivalencias.ts";
import type {Questao} from "./src/treino/tipos.ts";
import {leituras} from "./scripts/leituras.ts";
import {dominio} from "./src/sitePublico.ts";
import { ferramentas } from "./nucleo/registro.ts";
import {temasMaisCobrados} from "./src/inicio/contagem.ts";
import {blog} from "./scripts/blog/index.ts";
import {bibliotecaLocal} from "./scripts/biblioteca-local.ts";
import react from "@vitejs/plugin-react";
import { configurarConta } from "./src/treino/configConta.ts";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { createHash } from "node:crypto";
import { DOSES_LIBERADAS } from "./src/calculadoras/liberacao.ts";
import { unlinkSync, readFileSync, existsSync, writeFileSync } from "node:fs";

// O motor filtra por texto e por tema. Um único pedido evita baixar dezenas de cadernos em sequência.
function acervo():Plugin {
  const arquivo = (nome:string) => "public/provas/"+nome+".json";
  const ler = (nome:string) => JSON.parse(readFileSync(arquivo(nome),"utf8"));
  function montar() {
    const provas = ler("catalogo");
    const temas = existsSync(arquivo("temas")) ? ler("temas") : {};
    const itens=provas.map(({id}:{id:string})=>{
      const comentarios=existsSync(arquivo("comentarios/"+id)) ? ler("comentarios/"+id) : {};
      return ler(id).map((bruta:Pick<import("./src/treino/tipos").Questao,"numero"|"imagem"|"gabarito">)=>{
      const comentario=comentarios[bruta.numero];
      const q=comentario?{...bruta,comentada:true,...(!bruta.gabarito&&comentario.provavel?{provavel:comentario.provavel}:{})}:bruta;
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
  // Os painéis usam a mesma classificação e o mesmo gabarito, sem baixar o texto das provas.
  function indicadores(fonte:string){
    const {provas,temas,itens}=JSON.parse(fonte);
    const grupos=equivalencias(itens.flatMap((lista:Questao[],i:number)=>
      lista.map(q=>({...q,prova:provas[i],id:provas[i].id+":"+q.numero}))));
    return JSON.stringify({provas,temas,itens:itens.map((lista:Questao[],i:number)=>
      lista.map(({numero,gabarito,provavel,comentada,letras,alternativas,enunciado,imagem,figuras})=>({
        numero,gabarito,provavel,comentada,imagem,figuras,equivalente:grupos.get(provas[i].id+":"+numero),
        caracteres:enunciado&&alternativas?[enunciado.length,alternativas.join("").length]:undefined,
        letras:letras??"ABCDEFGHIJKLMNOPQRSTUVWXYZ".slice(0,alternativas?.length??0)
      })))});
  }
  let banco:string;
  let indice:string;
  let leve:string,hashLeve="";
  return {
    name:"acervo-ped",
    config(_,ambiente){
      let versao="",versaoIndice="";
      if(ambiente.command==="build"){
        banco=montar();
        indice=indicadores(banco);
        // O resultado da sessão ainda consulta o histórico e os temas de todas as bancas.
        const parcial=JSON.parse(indice), completo=JSON.parse(banco);
        parcial.provas.forEach((p:{tipo:string},i:number)=>{
          if(p.tipo!=="externa") parcial.itens[i]=completo.itens[i];
        });
        leve=JSON.stringify(parcial);
        hashLeve=createHash("sha256").update(leve).digest("hex").slice(0,20);
        versaoIndice=createHash("sha256").update(indice).digest("hex").slice(0,20);
        versao=createHash("sha256").update(banco).digest("hex").slice(0,20);
      }
      return {define:{__VERSAO_TEP__:JSON.stringify(hashLeve),__VERSAO_ACERVO__:JSON.stringify(versao),__VERSAO_INDICADORES__:JSON.stringify(versaoIndice)}};
    },
    configureServer(server){
      for(const [nome,gerar] of Object.entries({"treino.json":montar,"provas/indicadores.json":()=>indicadores(montar())})){
        server.middlewares.use("/"+nome,(_req,res,next)=>{
          try {res.setHeader("Content-Type","application/json");res.end(gerar())}
          catch(e){next(e)}
        });
      }
    },
    generateBundle(){
      this.emitFile({type:"asset",fileName:"treino-tep-"+hashLeve+".json",source:leve});
      this.emitFile({type:"asset",fileName:"treino.json",source:banco});
      this.emitFile({type:"asset",fileName:"provas/indicadores.json",source:indice});
    }
  };
}

// Incluir só a entrada e a página inicial com suas importações estáticas.
// As outras telas, artes e leituras são guardadas conforme o uso.
function aplicativo():Plugin {
  return {
    name:"aplicativo-ped",apply:"build",enforce:"post",
    writeBundle(opcoes,bundle){
      // O Vite copia public inteiro, inclusive material ainda em conferência.
      if(!DOSES_LIBERADAS) for(const id of ["doses","eletrolitos"]){
        const caminho=opcoes.dir+"/calculadoras/"+id+".json";
        if(existsSync(caminho))unlinkSync(caminho);
      }
      const arquivos=new Set(["index.html","vacinas/calendario.json","manifest.webmanifest","gigi.png","gigi-q-192.png","gigi-q-512.png"]);
      function incluir(nome:string){
        const parte=bundle[nome];
        if(!parte||parte.type!=="chunk"||arquivos.has(nome))return;
        arquivos.add(nome);
        for(const css of parte.viteMetadata?.importedCss??[])arquivos.add(css);
        parte.imports.forEach(incluir);
      }
      for(const parte of Object.values(bundle)){
        // As figuras da régua funcionam sem rede.
        if(parte.type==="asset" && parte.originalFileNames.some(n=>n.includes("arte/criancas/vacinas/")))arquivos.add(parte.fileName);
        if(parte.type==="chunk"&&(parte.isEntry||parte.name==="Inicio"||parte.facadeModuleId?.endsWith("/biblioteca/vacinas/Pagina.tsx")))incluir(parte.fileName);
      }
      const codigo=readFileSync("public/ped-offline.js","utf8");
      const hash=createHash("sha256").update(codigo);
      for(const nome of arquivos)hash.update(readFileSync(opcoes.dir+"/"+nome));
      const dados={versao:hash.digest("hex").slice(0,16),arquivos:[...arquivos]};
      writeFileSync(opcoes.dir+"/ped-offline.js","self.inicialPed="+JSON.stringify(dados)+";\n"+codigo);
    }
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
    __INVESTIGA_PED__: JSON.stringify(["achados","doencas","casos"].every(nome=>existsSync("public/investiga/"+nome+".json"))),
    __DOSES_LIBERADAS__:JSON.stringify(DOSES_LIBERADAS),
    __SITE_PED__: JSON.stringify(site),
    __CONTA_PED__: JSON.stringify(conta),
    __FERRAMENTAS_PED__: JSON.stringify(ferramentas.map(({id,nome,grupo,descricao,publico})=>({id,nome,grupo,descricao,publico}))),
    __TEMAS_PED__: JSON.stringify(resumo),
    __LIVROS_PED__: JSON.stringify(livros)
  },
  base: new URL(site).pathname,
  plugins: [react(),leituras(),acervo(),blog(site,livros),aplicativo(),bibliotecaLocal()],
  build: { outDir: "dist", sourcemap: false }
  };
});
