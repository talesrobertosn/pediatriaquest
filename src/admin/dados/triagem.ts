import type {Questao} from "../../treino/tipos";
import type {Fontes} from "./fontes";

/** As contas da triagem do Orto: o acerto é sempre o da primeira resposta de cada pessoa. */
export type Desempenho=Fontes["desempenho"][number];
export const SUSPEITA=.3,FACIL=.95,MINIMO_TEMA=10;
const acerto=(d:{acertos:number;pessoas:number})=>d.pessoas?d.acertos/d.pessoas:0;
export function filas(lista:Desempenho[],minimo:number){
  const com=lista.filter(d=>d.pessoas>=minimo);
  return {suspeitas:com.filter(d=>acerto(d)<=SUSPEITA).sort((a,b)=>acerto(a)-acerto(b)||b.pessoas-a.pessoas),faceis:com.filter(d=>acerto(d)>=FACIL).sort((a,b)=>b.pessoas-a.pessoas)};
}
export type Tema={tema:string;area:string;questoes:number;pessoas:number;acertos:number};
/** Do mais fraco ao mais forte. "pessoas" soma primeiras respostas, então a mesma pessoa conta uma vez por questão. */
export function temasFracos(lista:Desempenho[],questoes:Map<string,Pick<Questao,"tema"|"area">>,campo:"tema"|"area"="tema"):Tema[]{
  const por=new Map<string,Tema>();
  for(const d of lista){
    const q=questoes.get(d.questao);
    if(!q)continue;
    const t=por.get(q[campo])??{tema:q[campo],area:q.area,questoes:0,pessoas:0,acertos:0};
    t.questoes++;t.pessoas+=d.pessoas;t.acertos+=d.acertos;
    por.set(q[campo],t);
  }
  return [...por.values()].filter(t=>t.pessoas>=MINIMO_TEMA).sort((a,b)=>acerto(a)-acerto(b)||b.pessoas-a.pessoas);
}
