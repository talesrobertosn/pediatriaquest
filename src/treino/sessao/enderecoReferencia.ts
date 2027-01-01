import type {Questao} from "../tipos";

type Fonte=Exclude<NonNullable<Questao["referencias"]>[number],string>;

export function enderecoWeb(valor?:string){
  if(typeof valor!=="string"||!/^https?:\/\/[^/\s\\]+[^\s\\]*$/i.test(valor))return;
  try{
    const url=new URL(valor);
    if(!url.username&&!url.password)return url.href;
  }catch{ /* A referência continua legível mesmo sem destino. */ }
}

// Nos registros antigos o endereço pode vir após a localização, no fim do campo.
function finalDoCampo(valor:string){
  const trecho=valor.match(/(?:^|\s)(https?:\/\/\S+)$/i)?.[1];
  return {trecho,link:enderecoWeb(trecho)};
}

export function dadosReferencia(r:Fonte){
  const pagina=String(r.pagina??"").trim(),capitulo=String(r.capitulo??"").trim();
  const p=finalDoCampo(pagina),c=finalDoCampo(capitulo);
  const link=enderecoWeb(r.url)??p.link??c.link;
  // Omite apenas o endereço já atendido pelo link, preservando o local da citação.
  const local=(valor:string,fim:ReturnType<typeof finalDoCampo>)=>
    fim.trecho&&fim.link&&fim.link===link?valor.slice(0,-fim.trecho.length).trimEnd():valor;
  return {link,pagina:local(pagina,p),capitulo:local(capitulo,c)};
}
