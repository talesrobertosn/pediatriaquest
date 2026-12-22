import {createReadStream,createWriteStream,existsSync,linkSync,mkdirSync,readdirSync,rmSync,statSync} from "node:fs";
import {extname,join,resolve} from "node:path";
import {pipeline} from "node:stream/promises";
import type {WriteStream} from "node:fs";
import type {Plugin} from "vite";

/**
 * Biblioteca local do Tales: livros, provas e planilhas com direito autoral, que nunca entram no git nem no site.
 * Só existe em `npm run dev`. Os arquivos ficam em ~/PedQuestoes/Biblioteca/ (ao lado da pasta do repositório),
 * ou na pasta indicada em PED_BIBLIOTECA. A página é #/biblioteca-local.
 *
 *   GET  /__biblioteca                  lista as três pastas
 *   GET  /__biblioteca/<pasta>/<nome>   abre o arquivo
 *   PUT  /__biblioteca/<pasta>/<nome>   guarda o arquivo (não substitui um que já existe)
 */
export const PASTAS=["livros","provas","planilhas"] as const;
export type Pasta=typeof PASTAS[number];
export type Arquivo={nome:string;tamanho:number;em:number};
export type Listagem={raiz:string;pastas:Record<Pasta,Arquivo[]>};

const TIPOS:Record<string,string>={
  ".pdf":"application/pdf",".epub":"application/epub+zip",".djvu":"image/vnd.djvu",".mobi":"application/x-mobipocket-ebook",
  ".xlsx":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",".xls":"application/vnd.ms-excel",
  ".ods":"application/vnd.oasis.opendocument.spreadsheet",".csv":"text/csv; charset=utf-8",
  ".docx":"application/vnd.openxmlformats-officedocument.wordprocessingml.document",".doc":"application/msword",
  ".txt":"text/plain; charset=utf-8",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".zip":"application/zip",
};
export const EXTENSOES=Object.keys(TIPOS);

/** Nome de arquivo aceito: sem caminho, sem arquivo oculto, com extensão conhecida. Devolve null quando não serve. */
export function nomeSeguro(bruto:string):string|null{
  const nome=bruto.normalize("NFC").trim();
  if(!nome||nome.length>200||nome.startsWith(".")||/[\/\\:\u0000-\u001f]/.test(nome)||nome.includes(".."))return null;
  return EXTENSOES.includes(extname(nome).toLowerCase())?nome:null;
}

const local=(host?:string)=>/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host??"");

export function bibliotecaLocal():Plugin{
  const raiz=resolve(process.env.PED_BIBLIOTECA||join(process.cwd(),"..","Biblioteca"));
  const listar=(pasta:Pasta):Arquivo[]=>{
    const dir=join(raiz,pasta);
    if(!existsSync(dir))return [];
    return readdirSync(dir,{withFileTypes:true}).filter(e=>e.isFile()&&nomeSeguro(e.name))
      // O nome vai como está no disco: um arquivo posto direto na pasta pode ter os acentos em outra forma Unicode.
      .map(e=>{const s=statSync(join(dir,e.name));return {nome:e.name,tamanho:s.size,em:s.mtimeMs}})
      .sort((a,b)=>a.nome.localeCompare(b.nome,"pt-BR"));
  };
  /** O nome real, no disco, do arquivo pedido (a comparação ignora a forma Unicode dos acentos). */
  const achar=(pasta:string,nome:string):string|undefined=>{
    const dir=join(raiz,pasta);
    if(!existsSync(dir))return undefined;
    return readdirSync(dir,{withFileTypes:true}).find(e=>e.isFile()&&e.name.normalize("NFC")===nome)?.name;
  };
  return {
    name:"biblioteca-local-ped",
    apply:"serve",
    configureServer(server){
      server.middlewares.use("/__biblioteca",async (req,res,next)=>{
        const responder=(codigo:number,corpo:unknown)=>{
          res.statusCode=codigo;res.setHeader("Content-Type","application/json; charset=utf-8");res.end(JSON.stringify(corpo));
        };
        try{
          // Só o próprio computador conversa com a biblioteca.
          if(!local(req.headers.host)||!["127.0.0.1","::1","::ffff:127.0.0.1"].includes(req.socket.remoteAddress??""))
            return responder(403,{erro:"A biblioteca local só abre neste computador."});
          const partes=(req.url??"/").split("?")[0].split("/").filter(Boolean).map(decodeURIComponent);
          if(req.method==="GET"&&partes.length===0){
            const pastas=Object.fromEntries(PASTAS.map(p=>[p,listar(p)])) as Record<Pasta,Arquivo[]>;
            return responder(200,{raiz,pastas} satisfies Listagem);
          }
          const [pasta,bruto]=partes;
          const nome=partes.length===2&&PASTAS.includes(pasta as Pasta)?nomeSeguro(bruto):null;
          if(!nome)return responder(400,{erro:"Arquivo não aceito. Use PDF, EPUB, planilha, documento, imagem ou ZIP."});
          const real=achar(pasta,nome);
          if(req.method==="GET"){
            if(!real)return responder(404,{erro:"Arquivo não encontrado."});
            const destino=join(raiz,pasta,real);
            res.setHeader("Content-Type",TIPOS[extname(nome).toLowerCase()]);
            res.setHeader("Content-Length",statSync(destino).size);
            res.setHeader("Content-Disposition","inline; filename*=UTF-8''"+encodeURIComponent(nome));
            return void await pipeline(createReadStream(destino),res);
          }
          if(req.method==="PUT"){
            // O cabeçalho próprio impede que outro site aberto no navegador mande arquivos para cá.
            if(req.headers["x-ped-local"]!=="1")return responder(403,{erro:"Pedido recusado."});
            const repetido=()=>responder(409,{erro:"Já existe um arquivo com este nome na pasta, ou ele está sendo enviado agora."});
            if(real)return repetido();
            mkdirSync(join(raiz,pasta),{recursive:true});
            const destino=join(raiz,pasta,nome),parte=destino+".parte";
            // "wx" reserva o nome: de dois envios iguais ao mesmo tempo, só o primeiro abre o arquivo; o outro recebe 409
            // sem tocar no que o primeiro está gravando.
            let saida:WriteStream;
            try{saida=createWriteStream(parte,{flags:"wx"});await new Promise<void>((ok,falha)=>{saida.once("open",()=>ok());saida.once("error",falha)})}
            catch(e){if((e as NodeJS.ErrnoException).code==="EEXIST")return repetido();throw e}
            try{
              await pipeline(req,saida);
              // linkSync falha se o destino já existir; renameSync substituiria.
              linkSync(parte,destino);
            }catch(e){
              rmSync(parte,{force:true});
              if((e as NodeJS.ErrnoException).code==="EEXIST")return repetido();
              throw e;
            }
            rmSync(parte,{force:true});
            return responder(201,{nome,tamanho:statSync(destino).size});
          }
          responder(405,{erro:"Pedido não aceito."});
        }catch(e){next(e)}
      });
    },
  };
}
