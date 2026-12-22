import type {Questao} from "./tipos";

export type BancoReal=Record<string,Record<string,number>>;
type Identificacao=Pick<Questao,"id"|"gabarito">;
export const faixas={facil:"Fáceis",media:"Médias",dificil:"Difíceis"};
export type Faixa=keyof typeof faixas;
export const faixa=(p:number):Faixa=>p>=75?"facil":p>=40?"media":"dificil";
export const percentual=(p:number)=>p<1?"menos de 1%":Math.round(p)+"%";

export function chaveReal(q:Identificacao){
  const partes=/^tep-(199[89]|20[01]\d):(\d+)$/.exec(q.id);
  return partes&&q.gabarito?partes[1]+"-"+partes[2]:null;
}

export function dadosReais(q:Identificacao,banco?:BancoReal|null){
  const chave=chaveReal(q);
  const letras=chave&&banco?.[chave];
  if(!letras||!q.gabarito||!Number.isFinite(letras[q.gabarito])) return null;
  const acerto=letras[q.gabarito];
  const erradas=Object.keys(letras).filter(l=>l!==q.gabarito);
  const maior=Math.max(...erradas.map(l=>letras[l]));
  const destaques=erradas.filter(l=>letras[l]===maior);
  return {letras,acerto,destaques,maioria:maior>acerto&&destaques.length===1?destaques[0]:null};
}

export function aposResposta(q:Identificacao,banco:BancoReal|null|undefined,corrigir:boolean,marcada?:string){
  return corrigir&&marcada?dadosReais(q,banco):null;
}

export type Comparavel={q:Identificacao;certa:boolean};
export function comparar(linhas:Comparavel[],banco:BancoReal){
  let n=0,soma=0,certas=0;
  for(const {q,certa} of linhas){
    const dado=dadosReais(q,banco);
    if(!dado) continue;
    n++;
    soma+=dado.acerto;
    if(certa) certas++;
  }
  return n>=10?{pessoal:100*certas/n,media:soma/n}:null;
}
