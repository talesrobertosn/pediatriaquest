import {criarAncora,type TrechoAncora,type Ancora} from "./ancoras";

/** Grifo ou nota. Os campos opcionais foram acrescentados depois: grifos antigos continuam válidos. */
export type Marca={id:string;ancora:Ancora;cor:string;nota:string;favorita?:boolean;marcador?:boolean;criadaEm?:number};
export const cores=["amarelo","verde","azul","rosa","lilas"];
export type Bloco={id:string;texto:string;nivel:number};
export function separar(texto:string){
  return texto.replace(/\r/g,"").trim().replace(/^#\s+[^\n]*\n?/,"")
    .replace(/^(#{2,3} [^\n]+)/gm,"\n\n$1\n\n").split(/\n\s*\n/)
    .map(s=>s.trim()).filter(Boolean).map((s,i)=>{
      const nivel=/^(#{2,3})\s/.exec(s)?.[1].length??0;
      return {id:"b"+i,nivel,texto:nivel?s.slice(nivel+1):s};
    });
}
export const normalizar=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
export function buscar(textos:Map<string,string>,termo:string){
  const alvo=normalizar(termo.trim()),achados:TrechoAncora[]=[];
  if(!alvo)return achados;
  for(const [bloco,t] of textos){
    const s=normalizar(t);
    for(let i=s.indexOf(alvo);i!==-1;i=s.indexOf(alvo,i+alvo.length)){
      const fim=i+alvo.length;
      achados.push({bloco,inicio:i,fim,exato:t.slice(i,fim)});
    }
  }
  return achados;
}
export function mapear(el:HTMLElement){
  const blocos=new Map([...el.querySelectorAll<HTMLElement>("[data-bloco]")].map(b=>[b.dataset.bloco!,b]));
  const textos=new Map([...blocos].map(([k,b])=>[k,b.textContent??""]));
  const ordem=[...textos.keys()];
  const ponta=(no:Node,n:number)=>{
    const b=(no instanceof Element?no:no.parentElement)?.closest<HTMLElement>("[data-bloco]");
    if(!b||!el.contains(b))return null;
    const antes=document.createRange();
    antes.selectNodeContents(b);antes.setEnd(no,n);
    return {bloco:b.dataset.bloco!,offset:antes.toString().length};
  };
  function selecionar(capitulo:string){
    const s=window.getSelection();
    if(!s?.rangeCount||s.isCollapsed)return null;
    const r=s.getRangeAt(0);
    const a=ponta(r.startContainer,r.startOffset),b=ponta(r.endContainer,r.endOffset);
    return a&&b?criarAncora(capitulo,1,ordem,textos,a,b):null;
  }
  function faixa(t:TrechoAncora){
    const b=blocos.get(t.bloco);
    if(!b)return;
    const walker=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);
    const r=document.createRange();let pos=0,aberto=false;
    while(walker.nextNode()){
      const no=walker.currentNode,ate=pos+(no.textContent?.length??0);
      if(!aberto&&t.inicio<ate){r.setStart(no,t.inicio-pos);aberto=true}
      if(aberto&&t.fim<=ate){r.setEnd(no,t.fim-pos);return r}
      pos=ate;
    }
  }
  return {blocos,textos,ordem,selecionar,faixa,ponta};
}
export type Mapa=ReturnType<typeof mapear>;
export function pintar(nome:string,ranges:(Range|undefined)[]){
  if(!("highlights" in CSS)||typeof Highlight==="undefined")return;
  const chave="ped-livro-"+nome;
  const destaque=new Highlight();
  for(const r of ranges)if(r)destaque.add(r);
  CSS.highlights.set(chave,destaque);
  return ()=>{CSS.highlights.delete(chave)};
}
