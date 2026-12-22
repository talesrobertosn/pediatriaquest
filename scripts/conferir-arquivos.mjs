// Valida um arquivo ou todos os JSON da pasta, sem chamar o publicador de disco.
import {readFileSync,readdirSync,statSync} from "node:fs";
import {join,basename} from "node:path";
export const ler = p=>JSON.parse(readFileSync(p,"utf8"));
export const provas = ()=>ler("public/provas/catalogo.json").map(p=>({...p,questoes:ler("public/provas/"+p.id+".json")}));
export function conferirArquivos(origem,validar){
  try{
    const lista=statSync(origem).isDirectory()?readdirSync(origem).filter(x=>x.endsWith(".json")).sort().map(x=>join(origem,x)):[origem];
    if(!lista.length)throw Error("Nenhum JSON em "+origem);
    for(const arquivo of lista){
      try{
        const erros=validar(basename(arquivo,".json"),ler(arquivo));
        if(!erros.length)console.log("OK",arquivo);
        for(const erro of erros){console.error(arquivo,erro);process.exitCode=1}
      }catch(e){console.error(arquivo,e.message);process.exitCode=1}
    }
  }catch(e){console.error(e.message);process.exitCode=1}
}
