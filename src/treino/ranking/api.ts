import {contaPed} from "../imagens";

/** Ranking entre alunos (do Orto, src/paginas/Ranking.tsx). Só aparece quem escolhe participar, com o apelido. */
export type Periodo="geral"|"semana";
/** O movimento, os emblemas e a sequência vêm da migração 20261224060000. No servidor anterior, ficam de fora. */
export type Linha={posicao:number;apelido:string;total:number;voce:boolean;
  /** Posições ganhas (ou perdidas, se negativo) desde o último dia registrado e na semana. */
  dia?:number|null;semana?:number|null;desde?:string|null;novo?:boolean;
  emblemas?:number[];
  /** Dias seguidos de estudo. Zero para quem não mostra. */
  dias?:number};
export type Ranking={
  /** Questões diferentes para entrar na lista. */
  minimo:number;
  /** Participantes necessários para a lista aparecer. */
  gente:number;
  participantes:number;
  /** Verdadeiro quando o servidor já sabe comparar os dias. */
  movimento?:boolean;
  atualizado?:string|null;
  lista:Linha[];
  voce:{apelido:string|null;posicao:number|null;geral:number;semana:number;
    /** A própria linha, também para quem está depois do 100º. */
    linha?:Linha|null;emblemas?:number[];mostraDias?:boolean;dias?:number};
};
/** "fechado": o servidor ainda não tem o ranking. A tela diz isso e não inventa posição. */
export type Leitura={estado:"pronto";ranking:Ranking}|{estado:"fechado"|"falhou"};

const inteiro=(n:unknown,de=0):n is number=>Number.isSafeInteger(n)&&(n as number)>=de;
const texto=(v:unknown):v is string=>typeof v==="string"&&v.length>0&&v.length<=24;
const salto=(n:unknown)=>Number.isSafeInteger(n)?n as number:null;
const emblemas=(v:unknown)=>Array.isArray(v)?v.filter((n):n is number=>inteiro(n,1)&&n<=48).slice(0,3):[];

/** O que é novo no servidor e vier torto some da linha, sem derrubar a lista. */
function lerLinha(v:unknown):Linha|null{
  const l=v as Linha|null;
  if(!l||!inteiro(l.posicao,1)||!texto(l.apelido)||!inteiro(l.total,1)||typeof l.voce!=="boolean") return null;
  return {posicao:l.posicao,apelido:l.apelido,total:l.total,voce:l.voce,dia:salto(l.dia),semana:salto(l.semana),
    desde:typeof l.desde==="string"&&/^\d{4}-\d\d-\d\d$/.test(l.desde)?l.desde:null,novo:l.novo===true,emblemas:emblemas(l.emblemas),dias:inteiro(l.dias)?l.dias:0};
}
export function lerRanking(v:unknown):Ranking|null{
  const d=v as (Omit<Ranking,"voce">&{voce:Ranking["voce"]&{mostra_dias?:unknown}})|null,eu=d?.voce;
  if(!d||typeof d!=="object"||!inteiro(d.minimo,1)||!inteiro(d.gente,1)||!inteiro(d.participantes)||!Array.isArray(d.lista)||
    !eu||typeof eu!=="object"||!inteiro(eu.geral)||!inteiro(eu.semana)||(eu.apelido!==null&&!texto(eu.apelido))||(eu.posicao!==null&&!inteiro(eu.posicao,1))) return null;
  const lista=d.lista.map(lerLinha);
  if(!lista.every((l,i):l is Linha=>l?.posicao===i+1)) return null;
  return {minimo:d.minimo,gente:d.gente,participantes:d.participantes,movimento:d.movimento===true,
    atualizado:typeof d.atualizado==="string"&&Number.isFinite(Date.parse(d.atualizado))?d.atualizado:null,lista:lista as Linha[],
    voce:{apelido:eu.apelido,posicao:eu.posicao,geral:eu.geral,semana:eu.semana,linha:lerLinha(eu.linha),
      emblemas:emblemas(eu.emblemas),mostraDias:eu.mostra_dias===true,dias:inteiro(eu.dias)?eu.dias:0}};
}

/** O mesmo formato que o servidor aceita: letras, números, espaço, ponto, hífen e apóstrofo. */
export function conferirApelido(bruto:string):{apelido:string}|{erro:string}{
  const apelido=bruto.trim().replace(/\s+/g," ");
  if(apelido.length<2) return {erro:"Escreva pelo menos 2 letras."};
  if(apelido.length>24) return {erro:"Use até 24 caracteres."};
  if(!/^[\p{L}\p{N}][\p{L}\p{N} .'-]*[\p{L}\p{N}.]$/u.test(apelido)) return {erro:"Use só letras, números, espaço, ponto e hífen."};
  return {apelido};
}

async function cliente(){
  const conta=contaPed();
  return conta?(await import("../PainelConta")).iniciar(conta.url,conta.chave):null;
}
const NINGUEM={apelido:null,posicao:null,geral:0,semana:0};
/** Sem conta, a lista aberta traz só as iniciais (ped_ranking_visitante). */
import {consultaPeriodica} from "../consultaPeriodica";
import {versaoConta} from "../historico";
export const intervaloRanking=10*60_000;
const cache=consultaPeriodica<Leitura>(intervaloRanking,l=>l.estado==="pronto");
export const limparRanking=cache.limpar;
export function buscarRanking(periodo:Periodo,visitante=false):Promise<Leitura>{
  return cache.ler([versaoConta,periodo,visitante].join("/"),()=>consultar(periodo,visitante));
}
async function consultar(periodo:Periodo,visitante:boolean):Promise<Leitura>{
  try{
    const c=await cliente();
    if(!c) return {estado:"fechado"};
    const {data,error}=await c.rpc(visitante?"ped_ranking_visitante":"ped_ranking",{periodo});
    if(error) return {estado:error.code==="PGRST202"?"fechado":"falhou"};
    const ranking=lerRanking(visitante&&data?{...data,voce:NINGUEM}:data);
    return ranking?{estado:"pronto",ranking}:{estado:"falhou"};
  }catch{return {estado:"falhou"}}
}
const FALHA="Não conseguimos salvar agora. Tente de novo em instantes.";
/** Os emblemas e a sequência ao lado do apelido. Devolve a frase do erro, ou vazio quando deu certo. */
export async function enfeitar(emblemas:number[],mostraDias:boolean):Promise<string>{
  try{
    const c=await cliente();
    if(!c) return FALHA;
    const {data,error}=await c.rpc("ped_ranking_vitrine",{emblemas,mostra_dias:mostraDias});
    if(!error&&data===true)limparRanking();
    return error||data!==true?FALHA:"";
  }catch{return FALHA}
}
/** Devolve a frase do erro, ou vazio quando deu certo. */
export async function participar(apelido:string|null):Promise<string>{
  try{
    const c=await cliente();
    if(!c) return FALHA;
    const {error}=await c.rpc("ped_ranking_participar",{participa:apelido!==null,apelido});
    if(!error){limparRanking();return ""}
    return error.code==="23505"?"Esse apelido já está em uso. Escolha outro.":error.code==="23514"?"Esse apelido não é aceito. Use só letras, números, espaço, ponto e hífen.":FALHA;
  }catch{return FALHA}
}
