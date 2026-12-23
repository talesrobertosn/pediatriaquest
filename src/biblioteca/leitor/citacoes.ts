import type {Livro} from "../dados";
import {questoesDaSecao} from "../ligacoes";
import {previaDe} from "../porta";

export type Citacao={inicio:number;tamanho:number;texto:string;ids:string[]};
type Catalogo={has:(id:string)=>boolean};

// Não interpretar páginas, intervalos de anos ou números soltos como identificadores.
const padrao=/\b(?:(?:ped-simulado|sim)-([a-z0-9-]+?)[:-](\d+)|(?:tep[ -])?((?:19|20)\d\d)(?:[:-]|,\s*questão\s+|\s+\((?:questão )?)(\d{1,3})\)?|quest(?:ão|ões) (\d+)(?: e (\d+))? de (\d{4})(?: e (\d+) de (\d{4}))?|(?:TEP )?((?:19|20)\d\d)(?!-\d)|questão (\d+) do mesmo ano)(?=$|[^\p{L}\d_])/giu;

export function citacoes(texto:string,banco:Catalogo,ligadas:string[]=[],anoAnterior?:string){
  const lista:Citacao[]=[];
  for(const m of texto.matchAll(padrao)){
    const [original,sim,n,ano,numero,a,b,y,c,z,isolado,mesmoAno]=m;
    const inicio=m.index!;
    const tep=(ano:string,num:string)=>"tep-"+ano+":"+Number(num);
    let ids:string[];
    if(sim)ids=["ped-simulado-"+sim.toLowerCase()+":"+Number(n)];
    else if(ano)ids=[tep(ano,numero)];
    else if(mesmoAno){
      if(!anoAnterior)continue;
      ids=[tep(anoAnterior,mesmoAno)];
    }
    else if(y)ids=[tep(y,a),...b?[tep(y,b)]:[],...z?[tep(z,c)]:[]];
    else{
      // Nos compactos o ano sozinho só identifica uma prova no contexto da seção.
      const antes=texto.slice(0,inicio);
      if(!/^tep/i.test(original)&&!/(?:\bem |\bde |[,(] *|\d{4} e )$/i.test(antes))continue;
      if(/(?:edição|fonte|sbp|tratado|guia|manual|diretriz|ministério|consenso)\b[^.!?]*$/i.test(antes))continue;
      ids=ligadas.filter(id=>id.startsWith("tep-"+isolado+":"));
      if(ids.length!==1)continue;
    }
    if(!ids.every(id=>banco.has(id)))continue;
    const trecho=original.includes("(")?original:original.replace(/\)$/,"");
    const rotulo=/^tep-\d{4}:/i.test(original)?"TEP "+ano+", questão "+numero:trecho;
    lista.push({inicio,texto:rotulo,ids,tamanho:trecho.length});
  }
  return lista;
}

export function organizarSecoes(livro:Livro,banco:Catalogo){
  const inicio=new Map<string,string[]>(),fim=new Map<string,string[]>(),indice=new Map<string,string[]>();
  const porBloco=new Map<string,(texto:string)=>ReturnType<typeof citacoes>>();
  const previa=previaDe(livro);
  let anoAnterior:string|undefined;
  let parte="",secao="",ligadas:string[]=[],principais:string[]=[];
  for(const [i,bloco] of livro.blocos.entries()){
    if(bloco.nivel){
      secao=bloco.id;
      anoAnterior=undefined;
      ligadas=questoesDaSecao(livro,bloco.texto).filter(id=>banco.has(id));
      if(bloco.nivel===2){parte=secao;principais=ligadas}
      inicio.set(secao,[...ligadas]);
    }
    const grupos=bloco.extra?.tipo==="questoes"?Object.values(bloco.extra.ids).flat():[];
    const contexto=ligadas.length?ligadas:principais;
    // Na prévia só existiam os links da lista, dos quadros e os códigos explícitos no texto aberto.
    const visiveis=new Set([...contexto,...grupos,...bloco.texto.match(/\btep-\d{4}:\d+\b/g)??[]]);
    const ano=anoAnterior;
    const resolver=(texto:string)=>citacoes(texto,banco,contexto,ano).filter(m=>!previa||m.ids.every(id=>visiveis.has(id)));
    porBloco.set(bloco.id,resolver);
    const corpo=bloco.texto.replace(/\[\[(.*?)\]\]/g,(_,fonte:string)=>/questão|tep-/i.test(fonte)?fonte:"");
    const citadas=resolver(corpo).flatMap(m=>m.ids);
    anoAnterior=Array.from(corpo.matchAll(/questão \d+ de (\d{4})/gi)).at(-1)?.[1]??anoAnterior;
    const ids=[...new Set([...inicio.get(secao)??[],...grupos.filter(id=>banco.has(id)),...citadas])];
    inicio.set(secao,ids);
    indice.set(secao,ids);
    if(parte&&parte!==secao)indice.set(parte,[...new Set([...indice.get(parte)??[],...ids])]);
    const proximo=livro.blocos[i+1];
    if(!proximo||proximo.nivel)fim.set(bloco.id,ids);
  }
  return {inicio,fim,indice,porBloco};
}
