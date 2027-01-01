import {createHash} from "node:crypto";
import sharp from "sharp";
import {caminhoFigura} from "./resumos/blocos.mjs";
import {readdirSync,readFileSync} from "node:fs";
import type {Plugin} from "vite";
import {montar,type Livro,type Resumo,type FichaLivro,type Indice} from "../src/biblioteca/modelo.ts";
import {cortarLivro} from "../src/biblioteca/porta.ts";

const hash=(json:string)=>createHash("sha256").update(json).digest("hex").slice(0,20);

type Medidas=Map<string,[number,number]>;

export async function medirFiguras(){
  const medidas:Medidas=new Map();
  const pasta="public/figuras/";
  const nomes=readdirSync(pasta,{recursive:true}).map(n=>n.replaceAll("\\","/")).filter(caminhoFigura);
  await Promise.all(nomes.map(async nome=>{
    const {autoOrient}=await sharp(pasta+nome).metadata();
    if(autoOrient?.width&&autoOrient.height)medidas.set(nome,[autoOrient.width,autoOrient.height]);
  }));
  return medidas;
}

export function gerarLeituras(resumos:Resumo[],provas:Record<string,Record<string,unknown>>,medidas:Medidas=new Map()){
  const arquivos=new Map<string,string>();
  function publicar(tipo:string,dados:unknown){
    const json=JSON.stringify(dados);
    const nome=tipo+"-"+hash(json)+".json";
    arquivos.set(nome,json);
    return nome;
  }
  const textos:Record<string,string>={},previas:Record<string,[string,string,number][]>={};
  function ficha(l:Livro):FichaLivro{
    const {texto,blocos,aprofundamento,referencias,...meta}=l;
    const corte=cortarLivro(l);
    const dimensoes:Record<string,[number,number]>={};
    for(const {extra} of blocos){
      if(extra?.tipo!=="figura")continue;
      const tamanho=medidas.get(extra.arquivo);
      if(tamanho)dimensoes[extra.arquivo]=tamanho;
    }
    const partes=[...texto.matchAll(/^##+\s+(.+)$/gm)].map(m=>m[1].trim());
    const iguais=partes.length===l.secoes.length&&partes.every((t,i)=>t===l.secoes[i].titulo);
    // A biblioteca local só precisa dos nomes das obras citadas.
    return {...meta,partesPortal:iguais?undefined:partes,referencias:[...new Set(referencias?.map(r=>typeof r==="string"?r:r.livro))],
      arquivo:publicar("resumo",{texto,referencias,dimensoes:Object.keys(dimensoes).length?dimensoes:undefined}),
      abertura:{partes:corte.secoes.length,blocos:corte.blocos.length,previa:corte.previa},
      aprofundamento:aprofundamento&&ficha({...montar([aprofundamento])[0],volume:l.volume})};
  }
  const livros=montar(resumos).map(l=>{
    textos[l.id]=l.texto;
    previas[l.id]=cortarLivro(l).blocos.map(b=>[b.id,b.texto,b.nivel]);
    return ficha(l);
  });
  const indice:Indice={livros,busca:publicar("busca",textos),previas:publicar("previas",previas)};
  arquivos.set("indice.json",JSON.stringify(indice));

  const lotes:Record<string,Record<number,string>>={};
  const tamanho=5;
  for(const [id,comentarios] of Object.entries(provas)){
    const grupos:Record<number,Record<string,unknown>>={};
    for(const [numero,c] of Object.entries(comentarios)){
      const grupo=Math.floor((Number(numero)-1)/tamanho);
      (grupos[grupo]??={})[numero]=c;
    }
    lotes[id]=Object.fromEntries(Object.entries(grupos).map(([n,g])=>[n,publicar("comentarios",g)]));
  }
  arquivos.set("comentarios.json",JSON.stringify({tamanho,lotes}));
  return arquivos;
}

async function gerar(){
  const ler=(nome:string)=>JSON.parse(readFileSync("public/"+nome+".json","utf8"));
  const pasta="provas/comentarios/";
  return gerarLeituras(ler("biblioteca-tep"),Object.fromEntries(Object.keys(ler(pasta+"indice")).map(id=>[id,ler(pasta+id)])),await medirFiguras());
}

export function leituras():Plugin{
  let compilados:Awaited<ReturnType<typeof gerar>>;
  return {
    name:"leituras-ped",
    async config(_,ambiente){
      if(ambiente.command!=="build")return;
      compilados=await gerar();
      // A casca e o pacote offline apontam para os mesmos índices, mesmo após uma publicação.
      function versionar(tipo:string){
        const json=compilados.get(tipo+".json")!;
        const nome=tipo+"-"+hash(json)+".json";
        compilados.delete(tipo+".json");
        compilados.set(nome,json);
        return JSON.stringify(nome);
      }
      return {define:{__INDICE_LIVROS__:versionar("indice"),__INDICE_COMENTARIOS__:versionar("comentarios")}};
    },
    configureServer(server){
      let arquivos:ReturnType<typeof gerar>|undefined;
      server.watcher.on("all",(_,nome)=>{
        if(nome.endsWith("/biblioteca-tep.json")||nome.includes("/figuras/")||nome.includes("/provas/comentarios/"))arquivos=undefined;
      });
      server.middlewares.use("/leituras",async (req,res,next)=>{
        try{
          const json=(await (arquivos??=gerar())).get(req.url!.slice(1).split("?")[0]);
          if(!json){res.statusCode=404;res.end();return}
          res.setHeader("Content-Type","application/json");
          res.setHeader("Cache-Control","no-cache");
          res.end(json);
        }catch(e){next(e)}
      });
    },
    generateBundle(){
      for(const [nome,source] of compilados)this.emitFile({type:"asset",fileName:"leituras/"+nome,source});
    }
  };
}
