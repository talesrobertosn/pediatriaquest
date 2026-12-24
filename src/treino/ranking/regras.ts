import type {Linha,Periodo,Ranking} from "./api";

/** Leitura da lista que o servidor mandou (do Orto, src/componentes/cem/regras.ts). Nenhum ponto é calculado aqui. */
export const mil=(n:number)=>n.toLocaleString("pt-BR");
export const questoes=(n:number)=>mil(n)+(n===1?" questão":" questões");
export const posicoes=(n:number)=>n+(n===1?" posição":" posições");
export const diaCurto=(iso:string)=>iso.split("-").reverse().slice(0,2).join("/");
/** Saltos que merecem destaque: 3 posições no dia ou 5 na semana. */
const NO_DIA=3,NA_SEMANA=5;
export const TOPO=50;

export function iniciais(apelido:string){
  const partes=apelido.split(/[\s.]+/).filter(Boolean);
  return ((partes[0]?.[0]??"")+(partes.length>1?partes[partes.length-1][0]:"")).toLocaleUpperCase("pt-BR")||"?";
}

export type Movimento={tipo:"novo"|"subiu"|"desceu"|"igual";quantas:number;forte:boolean;frase:string};
/** Em palavras, porque a cor não é a única pista. Nulo quando ainda não há dia anterior para comparar. */
export function movimento(l:Linha):Movimento|null{
  if(l.novo) return {tipo:"novo",quantas:0,forte:false,frase:"Entrou desde o último registro"};
  if(!l.desde||l.dia==null) return null;
  const semana=l.semana??0,quantas=Math.abs(l.dia),desde=" desde "+diaCurto(l.desde);
  return {tipo:l.dia>0?"subiu":l.dia<0?"desceu":"igual",quantas,forte:l.dia>=NO_DIA||semana>=NA_SEMANA,
    frase:(l.dia?(l.dia>0?"Subiu ":"Desceu ")+posicoes(quantas):"Mesma posição")+desde+(semana>0?", subiu "+posicoes(semana)+" na semana":"")};
}

export type Subida={linha:Linha;salto:number;quando:"no dia"|"na semana";de:number};
/** Quem mais subiu: até três, pelo salto do dia e, sem ele, pelo da semana. */
export function subidas(lista:Linha[]):Subida[]{
  return lista.filter(l=>(l.dia??0)>0||(l.semana??0)>=NA_SEMANA)
    .sort((a,b)=>(b.dia??0)-(a.dia??0)||(b.semana??0)-(a.semana??0)||a.posicao-b.posicao).slice(0,3)
    .map(linha=>{const dia=linha.dia??0,salto=dia>0?dia:linha.semana??0;return {linha,salto,quando:dia>0?"no dia":"na semana",de:linha.posicao+salto}});
}

/**
 * A próxima posição ao alcance. No empate fica à frente quem entrou antes, então passar alguém pede uma questão a mais.
 * `parte` é o caminho já feito entre quem está logo atrás e o alvo.
 */
export type Meta={tipo:"passar"|"entrar";faltam:number;posicao:number;parte:number}|{tipo:"lider";vantagem:number|null};
export function proximaMeta(r:Ranking,periodo:Periodo):Meta|null{
  const {lista,voce}=r,i=lista.findIndex(l=>l.voce);
  if(i===0) return {tipo:"lider",vantagem:lista[1]?lista[0].total-lista[1].total:null};
  const fora=i<0;
  if(fora&&(!voce.posicao||voce.posicao<=lista.length||!lista.length)) return null;
  const meu=fora?voce.linha?.total??voce[periodo]:lista[i].total;
  const alvo=(fora?lista[lista.length-1]:lista[i-1]).total+1,faltam=Math.max(1,alvo-meu);
  const atras=fora?0:lista[i+1]?.total??0,piso=atras<meu?atras:0;
  return {tipo:fora?"entrar":"passar",faltam,posicao:fora?lista.length:i,parte:Math.min(.96,Math.max(.06,(meu-piso)/Math.max(1,alvo-piso)))};
}
