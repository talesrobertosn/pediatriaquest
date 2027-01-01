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

// Aceita só rotas públicas conferidas, sem porta, parâmetros, fragmento ou outro endereço.
function paginaSemProtocolo(pagina:string){
  const trecho=pagina.match(/(?:^|\s)(www\.ncbi\.nlm\.nih\.gov\/books\/NBK[1-9]\d*\/|www\.medicines\.org\.uk\/emc\/product\/[1-9]\d*\/pil)$/)?.[1];
  if(!trecho||/www\.|:\/\//i.test(pagina.slice(0,-trecho.length)))return;
  return {trecho,link:enderecoWeb("https://"+trecho)};
}

export function dadosReferencia(r:Fonte){
  const pagina=String(r.pagina??"").trim(),capitulo=String(r.capitulo??"").trim();
  const c=finalDoCampo(capitulo);
  const p=(!r.url&&!c.link&&paginaSemProtocolo(pagina))||finalDoCampo(pagina);
  const link=enderecoWeb(r.url)??p.link??c.link;
  // Omite apenas o endereço já atendido pelo link, preservando o local da citação.
  const local=(valor:string,fim:ReturnType<typeof finalDoCampo>)=>
    fim.trecho&&fim.link&&fim.link===link?valor.slice(0,-fim.trecho.length).trimEnd():valor;
  return {link,pagina:local(pagina,p),capitulo:local(capitulo,c)};
}
