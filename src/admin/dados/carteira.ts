import {comAcesso,liquido} from "./calculos";
import {PRECOS,planos,somar,type IdPlano} from "./dinheiro";
import type {Assinante,Cobranca} from "./fontes";
import {andar,andarMes,curto,diaDe,diasNoMes,mesDe,nomeMes,nomeMesCurto,segundaDe} from "./tempo";

/** As contas do Financeiro, trazidas do Orto (receita.ts, hub.ts e financeiro.ts). Tudo em centavos inteiros, no horário de Brasília. */
const DIA=86400000;
export const mesesDe=(p:IdPlano)=>PRECOS[p].meses as number;
/** A mesma data alguns meses depois. 31 de janeiro mais um mês é o último dia de fevereiro. */
export function somarMeses(em:number|string,n:number){
  const dia=diaDe(em),mes=andarMes(dia.slice(0,7),n);
  const alvo=mes+"-"+String(Math.min(Number(dia.slice(8)),diasNoMes(mes))).padStart(2,"0");
  return new Date(em).getTime()+(Date.parse(alvo)-Date.parse(dia));
}

export type Pagante={conta:string;nome:string;email:string|null;plano:IdPlano;meses:number;meio:"cartao"|"pix";renova:boolean;saindo:boolean;centavos:number;inicio:string;fim:number};
/** Quem tem acesso pago agora: uma linha por pessoa, pelo plano que vale por mais tempo. */
export function carteira(lista:Assinante[],agora=Date.now()):Pagante[]{
  const melhor=new Map<string,Assinante>();
  for(const a of lista)if(a.vence&&comAcesso(a,agora)){
    const m=melhor.get(a.conta);
    if(!m||Date.parse(a.vence)>Date.parse(m.vence!))melhor.set(a.conta,a);
  }
  return [...melhor.values()].map(a=>{
    const meio=a.meio==="cartao"?"cartao" as const:"pix" as const,renova=meio==="cartao"&&a.renova;
    return {conta:a.conta,nome:a.nome||a.email||"Nome não informado",email:a.email,plano:a.plano,meses:mesesDe(a.plano),meio,renova,saindo:meio==="cartao"&&!renova,centavos:a.centavos,inicio:a.inicio,fim:Date.parse(a.vence!)};
  }).sort((a,b)=>a.fim-b.fim);
}
export const porPlano=(c:Pagante[])=>planos.map(plano=>{
  const dele=c.filter(x=>x.plano===plano);
  return {plano,total:dele.length,pix:dele.filter(x=>x.meio==="pix").length,renova:dele.filter(x=>x.renova).length,saindo:dele.filter(x=>x.saindo).length};
});
/** Semestral dividido por 6, anual por 12, pelo que cada pessoa pagou. */
export const porMes=(itens:{plano:IdPlano;centavos:number}[])=>Math.round(itens.reduce((t,i)=>t+i.centavos/mesesDe(i.plano),0));

export type Vencimento={quem:Pagante;em:number;mes:string;ciclo:number};
/** Os próximos pagamentos de quem continua: cartão que renova e Pix, que precisa pagar de novo. */
export function vencimentos(c:Pagante[],ate:number,agora=Date.now()):Vencimento[]{
  const lista:Vencimento[]=[];
  for(const quem of c)if(!quem.saindo)for(let j=0;j<40;j++){
    const em=somarMeses(quem.fim,j*quem.meses);
    if(em>ate)break;
    if(em>=agora)lista.push({quem,em,mes:mesDe(em),ciclo:j+1});
  }
  return lista.sort((a,b)=>a.em-b.em);
}
/** No Pix, só renova de novo quem renovou antes: a chance se acumula a cada ciclo. */
export const esperado=(v:Vencimento,taxa:number)=>v.quem.meio==="pix"?v.quem.centavos*taxa**v.ciclo:v.quem.centavos;

export type Tipo="nova"|"renovacao"|"volta";
export type Entrada={conta:string;nome:string;plano:IdPlano|null;meio:"cartao"|"pix"|null;em:number;dia:string;valor:number;tipo:Tipo;fim:number;devolvida:boolean};
/** Cada pagamento recebido, já sem o devolvido. Voltou é quem paga de novo depois de mais de 30 dias sem acesso. */
export function entradas(lista:Cobranca[]):Entrada[]{
  const fim=new Map<string,number>();
  return lista.filter(c=>c.paga&&(c.situacao==="aprovada"||c.situacao==="estornada")).sort((a,b)=>Date.parse(a.paga!)-Date.parse(b.paga!)).map(c=>{
    const em=Date.parse(c.paga!),conta=c.conta??c.id,antes=fim.get(conta),valor=liquido(c);
    const ate=somarMeses(Math.max(em,antes??0),valor>0&&c.plano?mesesDe(c.plano):0);
    if(valor>0)fim.set(conta,ate);
    return {conta,nome:c.nome||c.email||"Pessoa não identificada",plano:c.plano,meio:c.meio,em,dia:diaDe(em),valor,fim:ate,devolvida:c.devolvidos>0,
      tipo:c.primeira?"nova":antes&&em-antes>30*DIA?"volta":"renovacao"};
  });
}
/** Quem tinha acesso pago em um instante, pelos pagamentos recebidos. */
export function baseEm(e:Entrada[],em:number){
  const vale=new Map<string,Entrada>();
  for(const x of e)if(x.valor>0&&x.plano&&x.em<=em&&x.fim>em)vale.set(x.conta,x);
  const lista=[...vale.values()];
  return {contas:new Set(vale.keys()),total:lista.length,porPlano:Object.fromEntries(planos.map(p=>[p,lista.filter(x=>x.plano===p).length])) as Record<IdPlano,number>,
    porMes:porMes(lista.map(x=>({plano:x.plano!,centavos:x.valor})))};
}
/** O retrato de um mês até um instante: o que entrou, quem chegou, quem renovou e quem saiu. */
export function foto(mes:string,e:Entrada[],assinantes:Assinante[],ate:number){
  const inicio=Date.parse(mes+"-01T00:00:00-03:00"),fim=Math.min(ate,Date.parse(andarMes(mes,1)+"-01T00:00:00-03:00")-1);
  const dele=e.filter(x=>x.em>=inicio&&x.em<=fim),de=(t:Tipo)=>dele.filter(x=>x.tipo===t),soma=(l:Entrada[])=>somar(l.map(x=>x.valor));
  const novas=de("nova"),antes=baseEm(e,inicio),depois=baseEm(e,fim);
  return {mes,fim,recebido:soma(dele),deNovas:soma(novas),deRenovacoes:soma(dele)-soma(novas),media:novas.length?Math.round(soma(novas)/novas.length):0,
    novas:novas.length,novasPix:novas.filter(x=>x.meio==="pix").length,novasPorPlano:Object.fromEntries(planos.map(p=>[p,novas.filter(x=>x.plano===p).length])) as Record<IdPlano,number>,
    renovacoes:de("renovacao").length,renovacoesPix:de("renovacao").filter(x=>x.meio==="pix").length,voltas:de("volta").length,
    desligaram:new Set(assinantes.filter(a=>a.meio==="cartao"&&a.cancelada&&Date.parse(a.cancelada)>=inicio&&Date.parse(a.cancelada)<=fim).map(a=>a.conta)).size,
    devolvidas:dele.filter(x=>x.devolvida).length,perderam:[...antes.contas].filter(c=>!depois.contas.has(c)).length,
    antes,depois,cartoes:assinantes.filter(a=>a.meio==="cartao"&&Date.parse(a.inicio)<inicio&&a.vence&&Date.parse(a.vence)>inicio&&(!a.cancelada||Date.parse(a.cancelada)>=inicio)).length};
}
export type Foto=ReturnType<typeof foto>;
/** O mesmo dia e hora no mês passado. Em 31 de março, o fim de fevereiro. */
export const mesmaAltura=(agora:number)=>somarMeses(agora,-1);
export function mesesDesde(e:Entrada[],agora:number){
  const atual=mesDe(agora),lista:string[]=[];
  for(let m=e.length?e[0].dia.slice(0,7):atual;m<=atual;m=andarMes(m,1))lista.push(m);
  return lista;
}
/** Quantos do Pix pagaram de novo. Só conta como certo depois de 30 dias do fim; com pouca gente, vale a regra de partida. */
export function taxaDoPix(e:Entrada[],agora:number){
  const pix=e.filter(x=>x.meio==="pix"&&x.valor>0&&x.fim<=agora),voltou=(x:Entrada)=>e.some(y=>y.conta===x.conta&&y.em>x.em&&y.em<=x.fim+30*DIA&&y.valor>0);
  const fechados=pix.filter(x=>x.fim+30*DIA<=agora),quais=fechados.length>=5?fechados:pix;
  const renovaram=quais.filter(voltou).length;
  return quais.length<5?{taxa:.8,fonte:"regra" as const,renovaram,total:quais.length}:{taxa:Math.round(20*renovaram/quais.length)/20,fonte:quais===fechados?"fechada" as const:"parcial" as const,renovaram,total:quais.length};
}
export type Escala="dia"|"semana"|"mes";
export function porPeriodo(e:Entrada[],escala:Escala,quantos:number,agora:number){
  const chaveDe=(d:string)=>escala==="dia"?d:escala==="semana"?segundaDe(d):d.slice(0,7),atual=chaveDe(diaDe(agora));
  return Array.from({length:quantos},(_,i)=>{
    const n=i-quantos+1,chave=escala==="dia"?andar(atual,n):escala==="semana"?andar(atual,7*n):andarMes(atual,n),itens=e.filter(x=>chaveDe(x.dia)===chave);
    return {chave,itens,total:somar(itens.map(x=>x.valor)),parcial:chave===atual,
      curto:escala==="mes"?nomeMesCurto(chave):escala==="semana"?curto(chave):chave.slice(8),
      longo:escala==="mes"?nomeMes(chave):escala==="semana"?"Semana de "+curto(chave):diaPorExtenso(chave)};
  });
}
export const diaPorExtenso=(dia:string)=>{const t=new Date(dia+"T12:00:00Z").toLocaleDateString("pt-BR",{weekday:"long",day:"2-digit",month:"long",timeZone:"UTC"});return t[0].toUpperCase()+t.slice(1)};
/** O que as primeiras compras dos últimos 30 dias trazem por dia. Base da estimativa de clientes novos. */
export const ritmoDeNovas=(e:Entrada[],agora:number)=>somar(e.filter(x=>x.tipo==="nova"&&x.em>agora-30*DIA&&x.em<=agora).map(x=>x.valor))/30;
