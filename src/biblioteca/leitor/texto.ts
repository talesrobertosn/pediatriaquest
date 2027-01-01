import {criarAncora,type TrechoAncora,type Ancora} from "./ancoras";

/** Grifo ou nota. Os campos opcionais foram acrescentados depois: grifos antigos continuam válidos. */
export type Marca={id:string;ancora:Ancora;cor:string;nota:string;favorita?:boolean;marcador?:boolean;criadaEm?:number};
export const cores=["amarelo","verde","azul","rosa","lilas"];
import {grupos,radar} from "../../../scripts/resumos/blocos.mjs";

type Extra=
  | {tipo:"tabela";titulo:string}
  | {tipo:"figura";numero:string;arquivo:string;largura?:number;altura?:number}
  | {tipo:"questoes";ids:ReturnType<typeof grupos>;linhas:[string,string][]};
export type Bloco={id:string;texto:string;nivel:number;extra?:Extra;radar?:string};

function especial(s:string):Pick<Bloco,"texto"|"extra"> {
  const [cabeca,...linhas]=s.split("\n");
  const texto=linhas.join("\n").trim();
  if(cabeca.startsWith("!tabela "))return {texto,extra:{tipo:"tabela",titulo:cabeca.slice(8)}};
  const figura=/^!figura\s+(\S+)\s+imagem=(\S+)/.exec(cabeca);
  if(figura)return {texto,extra:{tipo:"figura",numero:figura[1],arquivo:figura[2]}};
  const campos:[string,string][]=[];
  for(const linha of linhas){
    const m=/^(conceito|como|armadilha):\s*(.*)/i.exec(linha.trim());
    if(m)campos.push([m[1].toLowerCase(),m[2]]);
    else if(linha.trim()&&campos.length)campos[campos.length-1][1]+=" "+linha.trim();
  }
  return {texto,extra:{tipo:"questoes",ids:grupos(cabeca),linhas:campos}};
}

export function separar(texto:string):Bloco[]{
  // Protege inclusive linhas vazias dentro dos blocos. O restante mantém a numeração dos grifos antigos.
  const especiais:string[]=[];
  return texto.replace(/\r/g,"").trim().replace(/^#\s+[^\n]*\n?/,"")
    .replace(/^(!(?:tabela|figura|questoes) [^\n]*\n(?:(?!^(?:#{2,3}|!(?:tabela|figura|questoes)) )[^\n]*\n)*?)^!fim[ \t]*$/gm,(_,s)=>"\n\n\0"+(especiais.push(s)-1)+"\0\n\n")
    .replace(/^(#{2,3} [^\n]+)/gm,"\n\n$1\n\n").split(/\n\s*\n/)
    .map(s=>s.trim()).filter(Boolean).map((s,i)=>{
      const id="b"+i,nivel=/^(#{2,3})\s/.exec(s)?.[1].length??0;
      const marca=/^\0(\d+)\0$/.exec(s);
      if(marca&&especiais[+marca[1]])return {id,nivel,...especial(especiais[+marca[1]])};
      const tag=nivel?s.match(radar)?.[1]:undefined;
      return {id,nivel,texto:nivel?s.slice(nivel+1).replace(radar,""):s,...(tag?{radar:tag}:{})};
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
