import {chaveReal,type BancoReal} from "../provaReal";
import type {Questao} from "../tipos";
import type {Assunto} from "./ranking";

export const ABERTOS=5;
export const MINIMO=5;
export type Ordem="cai"|"derruba";
type Dificil={id:string;ano:number;numero:number;acerto:number};
export type Leitura={media:number|null;decadas:[number,number[]][];dificeis:Dificil[]};

// A mesma questão aparece na área, no assunto e em diferentes recortes.
const porBanco=new WeakMap<BancoReal,WeakMap<Questao,number|null>>();
function acertoReal(q:Questao,banco:BancoReal){
  let cache=porBanco.get(banco);
  if(!cache) porBanco.set(banco,cache=new WeakMap());
  if(cache.has(q)) return cache.get(q)!;
  const chave=chaveReal(q);
  const valor=chave&&q.gabarito?banco[chave]?.[q.gabarito]:undefined;
  const valido=typeof valor==="number"&&valor>=0&&valor<=100?valor:null;
  cache.set(q,valido);
  return valido;
}

// A atualização do relógio recria os estados, mas preserva as questões do índice.
// Conferir o recorte inteiro evita reaproveitar a média de outro período ou edição.
const gruposLidos=new WeakMap<Questao,{banco:BancoReal;questoes:Questao[];leitura:Leitura}>();
export function lerGrupo(questoes:Questao[],banco:BancoReal):Leitura{
  const anterior=gruposLidos.get(questoes[0]);
  if(anterior?.banco===banco&&anterior.questoes.length===questoes.length&&
    questoes.every((q,i)=>q===anterior.questoes[i])) return anterior.leitura;
  const leitura=calcularGrupo(questoes,banco);
  if(questoes.length) gruposLidos.set(questoes[0],{banco,questoes,leitura});
  return leitura;
}

function calcularGrupo(questoes:Questao[],banco:BancoReal):Leitura{
  const anos=new Set<number>();
  const dados:Dificil[]=[];
  let soma=0;
  for(const q of questoes){
    const ano=q.prova.ano;
    anos.add(ano);
    const acerto=acertoReal(q,banco);
    if(acerto===null) continue;
    soma+=acerto;
    dados.push({id:q.id,ano,numero:q.numero,acerto});
  }
  const decadas=new Map<number,number[]>();
  for(const ano of [...anos].sort((a,b)=>a-b)){
    const inicio=ano-ano%10;
    if(!decadas.has(inicio)) decadas.set(inicio,[]);
    decadas.get(inicio)!.push(ano);
  }
  return {media:dados.length>=MINIMO?soma/dados.length:null,decadas:[...decadas],
    dificeis:dados.sort((a,b)=>a.acerto-b.acerto||b.ano-a.ano||a.numero-b.numero).slice(0,3)};
}

export function ordenarTemas(lista:Assunto[],leituras:Map<string,Leitura>,ordem:Ordem,visitante=false){
  // O corte vem antes da ordenação para nunca liberar mais assuntos ao alternar.
  const visiveis=visitante?lista.slice(0,ABERTOS):[...lista];
  const media=(a:Assunto)=>leituras.get(a.chave)?.media??101;
  return ordem==="derruba"?visiveis.sort((a,b)=>media(a)-media(b)):visiveis;
}

export function abaixoDaMedia(lista:Assunto[],leituras:Map<string,Leitura>,pessoal:(a:Assunto)=>number|null){
  const diferenca=(a:Assunto)=>Math.round(leituras.get(a.chave)?.media??0)-(pessoal(a)??100);
  return lista.filter(a=>diferenca(a)>0).sort((a,b)=>diferenca(b)-diferenca(a)).slice(0,3);
}

const areasLidas=new WeakMap<Questao[],{banco:BancoReal;medias:Map<string,number|null>}>();
export function mediasPorArea(questoes:Questao[],banco:BancoReal){
  const anterior=areasLidas.get(questoes);
  if(anterior?.banco===banco) return anterior.medias;
  const grupos=new Map<string,{soma:number;n:number}>();
  for(const q of questoes){
    if(q.prova.tipo!=="objetiva"||!q.prova.id.startsWith("tep-")||!q.tema||q.tema==="Sem classificação") continue;
    const acerto=acertoReal(q,banco);
    if(!grupos.has(q.tema)) grupos.set(q.tema,{soma:0,n:0});
    if(acerto===null) continue;
    const grupo=grupos.get(q.tema)!;
    grupo.soma+=acerto;
    grupo.n++;
  }
  const medias=new Map([...grupos].map(([tema,{soma,n}])=>[tema,n>=MINIMO?soma/n:null]));
  areasLidas.set(questoes,{banco,medias});
  return medias;
}
