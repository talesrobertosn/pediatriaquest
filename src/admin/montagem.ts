import {estimada} from "../treino/chaves";
import {conferirAgenda,type Agenda} from "./agenda";
import type {Questao} from "../treino/tipos";

export const tamanhos=[10,20,30,50];
export type Edicao={mes:string;rodada:number;itens:Questao[];agenda?:Agenda};

const chave=(q:Questao)=>q.enunciado?.trim().toLowerCase().replace(/\s+/g," ");
export function candidatas(banco:Questao[]){
  const vistas=new Set<string>();
  return banco.filter(q=>{
    const enunciado=chave(q);
    if(estimada(q)||q.prova.tipo!=="objetiva"||!/^tep-\d{4}$/.test(q.prova.id)||!enunciado||!q.gabarito||
      !q.alternativas||q.alternativas.length<2||q.alternativas.some(a=>!a.trim()))return false;
    const letras=q.letras??"ABCDE".slice(0,q.alternativas.length);
    if(letras.length!==q.alternativas.length||!letras.split("").includes(q.gabarito)||vistas.has(enunciado))return false;
    vistas.add(enunciado);
    return true;
  });
}

function embaralhar(lista:Questao[],semente:string){
  const itens=[...lista].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  let estado=1;
  for(const c of semente)estado=(Math.imul(31,estado)+c.charCodeAt(0))>>>0;
  for(let i=itens.length-1;i>0;i--){
    estado=(Math.imul(1664525,estado)+1013904223)>>>0;
    const j=Math.floor(estado/4294967296*(i+1));
    [itens[i],itens[j]]=[itens[j],itens[i]];
  }
  return itens;
}

function conferir(mes:string,rodada:number,total:number){
  if(typeof mes!=="string"||!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)||
    !Number.isSafeInteger(rodada)||rodada<1||rodada>999999||!tamanhos.includes(total))throw Error();
}

export function montar(pool:Questao[],mes:string,total:number,rodada=1):Edicao{
  conferir(mes,rodada,total);
  if(total>pool.length)throw Error();
  const seed=mes+"-"+rodada;
  const grupos=new Map<string,Questao[]>();
  for(const q of embaralhar(pool,seed)){
    if(!grupos.has(q.tema))grupos.set(q.tema,[]);
    grupos.get(q.tema)!.push(q);
  }
  // Maiores restos completam a quantidade exata sem arredondar todos os temas para cima.
  const cotas=[...grupos.values()].map(lista=>({
    lista,n:Math.floor(lista.length*total/pool.length),resto:(lista.length*total)%pool.length
  })).sort((a,b)=>b.resto-a.resto);
  const faltam=total-cotas.reduce((s,c)=>s+c.n,0);
  const itens=cotas.flatMap((c,i)=>c.lista.slice(0,c.n+Number(i<faltam)));
  return {mes,rodada,itens:embaralhar(itens,seed+"-ordem")};
}

export function trocar(pool:Questao[],edicao:Edicao,pos:number){
  const anterior=edicao.itens[pos];
  const usadas=new Set(edicao.itens.map(q=>q.id));
  const opcoes=embaralhar(pool.filter(q=>q.tema===anterior.tema),edicao.mes+"-"+edicao.rodada);
  const inicio=opcoes.findIndex(q=>q.id===anterior.id);
  const nova=[...opcoes.slice(inicio+1),...opcoes.slice(0,inicio)].find(q=>!usadas.has(q.id));
  if(!nova)return;
  return {...edicao,itens:edicao.itens.map((q,i)=>i===pos?nova:q)};
}

export function serializar({mes,rodada,itens,agenda}:Edicao){
  return JSON.stringify({formato:"ped-simulado-v1",mes,rodada,ids:itens.map(q=>q.id),agenda:agenda===undefined?undefined:conferirAgenda(agenda,mes).agenda});
}
export function restaurar(pool:Questao[],texto:string):Edicao{
  const {formato,mes,rodada,ids,agenda}=JSON.parse(texto);
  if(formato!=="ped-simulado-v1"||!Array.isArray(ids)||new Set(ids).size!==ids.length)throw Error();
  conferir(mes,rodada,ids.length);
  const mapa=new Map(pool.map(q=>[q.id,q]));
  const itens=ids.map(id=>{
    const q=mapa.get(id);
    if(!q)throw Error();
    return q;
  });
  return agenda===undefined?{mes,rodada,itens}:{mes,rodada,itens,agenda:conferirAgenda(agenda,mes).agenda};
}
