import type {Pessoa} from "../pessoas";
import type {Assinante,Cobranca} from "./fontes";
import {somar,valorMensal} from "./dinheiro";
import {andar,andarMes,curto,diaDe,diasNoMes,mesDe,nomeMesCurto,segundaDe} from "./tempo";

export type Ponto={chave:string;rotulo:string;valor:number;parcial?:boolean};
export type Escala="dia"|"semana"|"mes";

/** As contas de estudantes. A equipe e as contas de teste ficam de fora de toda soma. */
export const estudantes=(lista:Pessoa[])=>lista.filter(p=>!p.equipe&&!p.teste);

export function porPeriodo(datas:string[],escala:Escala,quantos:number,agora:number|Date=Date.now()):Ponto[]{
  const hoje=diaDe(agora);
  const chaveDe=(dia:string)=>escala==="dia"?dia:escala==="semana"?segundaDe(dia):dia.slice(0,7);
  const atual=chaveDe(hoje);
  const chaves=Array.from({length:quantos},(_,i)=>{
    const n=i-quantos+1;
    return escala==="dia"?andar(atual,n):escala==="semana"?andar(atual,7*n):andarMes(atual,n);
  });
  const conta=new Map(chaves.map(c=>[c,0]));
  for(const d of datas){
    const c=chaveDe(diaDe(d));
    if(conta.has(c))conta.set(c,conta.get(c)!+1);
  }
  return chaves.map(chave=>({chave,rotulo:escala==="mes"?nomeMesCurto(chave):curto(chave),valor:conta.get(chave)!,parcial:chave===atual}));
}

/** Cada etapa está contida na anterior, então a porcentagem é sempre sobre as contas criadas. */
export function funil(lista:Pessoa[]){
  const confirmadas=lista.filter(p=>p.confirmado),estudaram=confirmadas.filter(p=>p.tentativas>0);
  return [
    {nome:"Criaram a conta",valor:lista.length},
    {nome:"Confirmaram o e-mail",valor:confirmadas.length},
    {nome:"Responderam uma questão",valor:estudaram.length},
    {nome:"Responderam 50 questões ou mais",valor:estudaram.filter(p=>p.questoes>=50).length}
  ];
}
export function agrupar(valores:(string|null)[],vazio:string){
  const conta=new Map<string,number>();
  for(const v of valores)conta.set(v?.trim()||vazio,(conta.get(v?.trim()||vazio)??0)+1);
  return [...conta].map(([nome,valor])=>({nome,valor})).sort((a,b)=>Number(a.nome===vazio)-Number(b.nome===vazio)||b.valor-a.valor||a.nome.localeCompare(b.nome,"pt-BR"));
}

/** O ritmo do mês: a média por dia até agora repetida até o fim. Antes do terceiro dia não há projeção. */
export function ritmo(feito:number,agora:number|Date=Date.now()){
  const hoje=diaDe(agora),passados=Number(hoje.slice(8)),total=diasNoMes(hoje.slice(0,7));
  return {passados,total,restam:total-passados,porDia:feito/passados,projecao:passados<3?null:Math.round(feito/passados*total)};
}
/** O que falta por dia para chegar à meta. Hoje ainda conta. */
export function faltaPorDia(meta:number,feito:number,agora:number|Date=Date.now()){
  const falta=Math.max(0,meta-feito);
  return {falta,porDia:falta/(ritmo(feito,agora).restam+1)};
}

/** Dinheiro que entrou e ficou: cobrança com data de pagamento, menos o que voltou. Contestada não conta. */
export const liquido=(c:Cobranca)=>c.paga&&(c.situacao==="aprovada"||c.situacao==="estornada")?c.centavos-c.devolvidos:0;
const recebidas=(lista:Cobranca[])=>lista.filter(c=>c.paga&&(c.situacao==="aprovada"||c.situacao==="estornada"));
export function recebido(lista:Cobranca[],agora:number|Date=Date.now()){
  const hoje=diaDe(agora),mes=hoje.slice(0,7),anterior=andarMes(mes,-1),dia=hoje.slice(8);
  const validas=recebidas(lista).map(c=>({dia:diaDe(c.paga!),valor:liquido(c),primeira:c.primeira}));
  const soma=(quais:(d:string)=>boolean)=>somar(validas.filter(c=>quais(c.dia)).map(c=>c.valor));
  const inicio=validas.reduce((m,c)=>c.dia<m?c.dia:m,hoje).slice(0,7);
  const meses:{mes:string;primeiras:number;renovacoes:number;total:number;pagamentos:number}[]=[];
  for(let m=inicio;m<=mes;m=andarMes(m,1)){
    const dele=validas.filter(c=>c.dia.startsWith(m));
    const primeiras=somar(dele.filter(c=>c.primeira).map(c=>c.valor)),total=somar(dele.map(c=>c.valor));
    meses.push({mes:m,primeiras,renovacoes:total-primeiras,total,pagamentos:dele.length});
  }
  return {
    hoje:soma(d=>d===hoje),semana:soma(d=>d>andar(hoje,-7)&&d<=hoje),mes:soma(d=>d.startsWith(mes)),
    anteriorAteODia:soma(d=>d.startsWith(anterior)&&d.slice(8)<=dia),anterior:soma(d=>d.startsWith(anterior)),
    total:soma(()=>true),pagamentos:validas.length,meses
  };
}

/** Quem tem acesso pago agora. Cancelada continua valendo até o vencimento. */
export function comAcesso(a:Assinante,agora=Date.now()){
  const dentro=!a.vence||Date.parse(a.vence)>agora;
  return dentro&&(a.situacao==="ativa"||a.situacao==="cancelada"&&!!a.vence);
}
export function resumoAssinantes(lista:Assinante[],agora=Date.now()){
  const vigentes=lista.filter(a=>comAcesso(a,agora));
  return {
    vigentes,mensal:valorMensal(vigentes),
    renovam:vigentes.filter(a=>a.renova).length,saem:vigentes.filter(a=>!a.renova).length,
    atrasadas:lista.filter(a=>a.situacao==="atrasada").length,
    vencemEm30:vigentes.filter(a=>a.vence&&Date.parse(a.vence)<=agora+30*86400000).sort((a,b)=>Date.parse(a.vence!)-Date.parse(b.vence!)),
    novasNoMes:lista.filter(a=>["ativa","cancelada","atrasada","vencida"].includes(a.situacao)&&mesDe(a.inicio)===mesDe(agora)).length
  };
}
export function tamanho(bytes:number){
  const unidades=["B","KB","MB","GB","TB"];
  let n=bytes,i=0;
  while(n>=1024&&i<unidades.length-1){n/=1024;i++}
  return n.toLocaleString("pt-BR",{maximumFractionDigits:n<10&&i?1:0})+" "+unidades[i];
}
