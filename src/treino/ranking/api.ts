import {contaPed} from "../imagens";

/** Ranking entre alunos (do Orto, src/paginas/Ranking.tsx). Só aparece quem escolhe participar, com o apelido. */
export type Periodo="geral"|"semana";
export type Linha={posicao:number;apelido:string;total:number;voce:boolean};
export type Ranking={
  /** Questões diferentes para entrar na lista. */
  minimo:number;
  /** Participantes necessários para a lista aparecer. */
  gente:number;
  participantes:number;
  lista:Linha[];
  voce:{apelido:string|null;posicao:number|null;geral:number;semana:number};
};
/** "fechado": o servidor ainda não tem o ranking. A tela diz isso e não inventa posição. */
export type Leitura={estado:"pronto";ranking:Ranking}|{estado:"fechado"|"falhou"};

const inteiro=(n:unknown,de=0):n is number=>Number.isSafeInteger(n)&&(n as number)>=de;
const texto=(v:unknown):v is string=>typeof v==="string"&&v.length>0&&v.length<=24;

export function lerRanking(v:unknown):Ranking|null{
  const d=v as Ranking|null,eu=d?.voce;
  if(!d||typeof d!=="object"||!inteiro(d.minimo,1)||!inteiro(d.gente,1)||!inteiro(d.participantes)||!Array.isArray(d.lista)||
    !eu||typeof eu!=="object"||!inteiro(eu.geral)||!inteiro(eu.semana)||(eu.apelido!==null&&!texto(eu.apelido))||(eu.posicao!==null&&!inteiro(eu.posicao,1))) return null;
  if(!d.lista.every((l,i)=>l&&l.posicao===i+1&&texto(l.apelido)&&inteiro(l.total,1)&&typeof l.voce==="boolean")) return null;
  return {minimo:d.minimo,gente:d.gente,participantes:d.participantes,lista:d.lista,voce:eu};
}

/** O mesmo formato que o servidor aceita: letras, números, espaço, ponto, hífen e apóstrofo. */
export function conferirApelido(bruto:string):{apelido:string}|{erro:string}{
  const apelido=bruto.trim().replace(/\s+/g," ");
  if(apelido.length<2) return {erro:"Escreva pelo menos 2 letras."};
  if(apelido.length>24) return {erro:"Use até 24 caracteres."};
  if(!/^[\p{L}\p{N}][\p{L}\p{N} .'-]*[\p{L}\p{N}.]$/u.test(apelido)) return {erro:"Use só letras, números, espaço, ponto e hífen."};
  return {apelido};
}

/** Quantas questões faltam para passar quem está logo acima. Nulo para quem lidera ou não está na lista. */
export function paraSubir(r:Ranking):{faltam:number;posicao:number}|null{
  const i=r.lista.findIndex(l=>l.voce);
  return i>0?{faltam:r.lista[i-1].total-r.lista[i].total+1,posicao:i}:null;
}

async function cliente(){
  const conta=contaPed();
  return conta?(await import("../PainelConta")).iniciar(conta.url,conta.chave):null;
}
export async function buscarRanking(periodo:Periodo):Promise<Leitura>{
  try{
    const c=await cliente();
    if(!c) return {estado:"fechado"};
    const {data,error}=await c.rpc("ped_ranking",{periodo});
    if(error) return {estado:error.code==="PGRST202"?"fechado":"falhou"};
    const ranking=lerRanking(data);
    return ranking?{estado:"pronto",ranking}:{estado:"falhou"};
  }catch{return {estado:"falhou"}}
}
/** Devolve a frase do erro, ou vazio quando deu certo. */
export async function participar(apelido:string|null):Promise<string>{
  const falha="Não conseguimos salvar agora. Tente de novo em instantes.";
  try{
    const c=await cliente();
    if(!c) return falha;
    const {error}=await c.rpc("ped_ranking_participar",{participa:apelido!==null,apelido});
    if(!error) return "";
    return error.code==="23505"?"Esse apelido já está em uso. Escolha outro.":error.code==="23514"?"Esse apelido não é aceito. Use só letras, números, espaço, ponto e hífen.":falha;
  }catch{return falha}
}
