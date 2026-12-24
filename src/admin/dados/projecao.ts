import type {Pessoa} from "../pessoas";
import type {Assinante} from "./fontes";
import {comAcesso} from "./calculos";
import {PRECOS,planos,type IdPlano} from "./dinheiro";
import {andarMes,mesDe} from "./tempo";
import {UM_DIA,baseEm,inicioDoMes,renovacaoPix,type Compra} from "./negocio";

/**
 * O modelo de crescimento do Orto (dados/projecao.ts): o público é finito, então quanto mais gente já entrou, menos sobra.
 * Tudo é mês a mês e sem sorteio. O que dá para medir sai dos dados do Ped; o resto é hipótese e a tela diz qual é qual.
 */
export type Modelo={
  inicio:string;publico:number;jaCadastrados:number;cadastros:number;turmaMarco:number;conversao:number;conversaoDepois:number;gratis:number;divulgacao:number;
  mistura:Record<IdPlano,number>;noPix:number;pixRenova:number;cartaoContinua:number;longoRenova:number;
  mensais:number;longos:{vence:string;meses:number;quantos:number;centavos:number}[];
};
export type Medida="cadastros"|"conversao"|"mistura"|"noPix"|"pixRenova";
/** Pontos de partida enquanto não há medida. São hipóteses para mexer na tela, não resultados. */
const hipoteses={publico:3000,turmaMarco:500,conversao:.1,conversaoDepois:.01,mistura:{mensal:.6,semestral:.2,anual:.2},noPix:.5,pixRenova:.5,cartaoContinua:.9,longoRenova:.5};

export function modeloDeHoje(publico:Pessoa[],compras:Compra[],assinantes:Assinante[],agora=Date.now()):{modelo:Modelo;medidos:Set<Medida>}{
  const mes=mesDe(agora),inicio=inicioDoMes(mes),medidos=new Set<Medida>();
  const medir=<T,>(id:Medida,valor:T|null,reserva:T)=>{if(valor===null)return reserva;medidos.add(id);return valor};
  const passados=(agora-inicio)/UM_DIA,noMes=(inicioDoMes(andarMes(mes,1))-inicio)/UM_DIA;
  const criado=publico.map(p=>({id:p.id,em:Date.parse(p.cadastro)})),doMes=criado.filter(c=>c.em>=inicio).length,recentes=criado.filter(c=>c.em>agora-30*UM_DIA).length;
  const comprou=new Map<string,number>();
  for(const c of compras)if(!comprou.has(c.conta))comprou.set(c.conta,c.em);
  const turma=criado.filter(c=>c.em<=agora-14*UM_DIA&&c.em>=agora-120*UM_DIA);
  const novas=compras.filter(c=>c.tipo==="nova"&&c.plano&&c.em>agora-60*UM_DIA);
  const mensaisHoje=assinantes.filter(a=>a.plano==="mensal"&&comAcesso(a,agora));
  const base=baseEm(compras,inicio-1).lista;
  // Depois do sétimo dia vale o ritmo do mês; antes, o dos últimos 30 dias.
  const ritmo=passados>=7?doMes/passados*noMes:recentes/30*noMes;
  const algumaVenda=compras.length>0;
  return {medidos,modelo:{...hipoteses,inicio:mes,divulgacao:1,
    publico:Math.max(hipoteses.publico,Math.ceil(publico.length*2/100)*100),
    jaCadastrados:criado.filter(c=>c.em<inicio).length,cadastros:medir("cadastros",ritmo>0?Math.max(1,Math.round(ritmo)):null,1),
    conversao:medir("conversao",algumaVenda&&turma.length>=20?turma.filter(c=>comprou.has(c.id)).length/turma.length:null,hipoteses.conversao),
    gratis:criado.filter(c=>c.em<inicio&&(comprou.get(c.id)??Infinity)>=inicio).length,
    mistura:medir("mistura",novas.length>=10?Object.fromEntries(planos.map(p=>[p,novas.filter(c=>c.plano===p).length/novas.length])) as Record<IdPlano,number>:null,hipoteses.mistura),
    noPix:medir("noPix",mensaisHoje.length>=5?mensaisHoje.filter(a=>a.meio==="pix").length/mensaisHoje.length:null,hipoteses.noPix),
    pixRenova:medir("pixRenova",renovacaoPix(compras,agora),hipoteses.pixRenova),
    mensais:base.filter(c=>c.plano==="mensal").length,
    longos:base.filter(c=>c.plano&&c.plano!=="mensal").map(c=>({vence:mesDe(c.fim),meses:PRECOS[c.plano!].meses,quantos:1,centavos:c.centavos}))}};
}

export type MesProjetado={mes:string;cadastros:number;assinaturas:number;mensais:number;longos:number;ativos:number;mensal:number;recebido:number;novas:number;renovamMensais:number;renovamLongas:number;alcance:number};
export function projetar(m:Modelo,quantos=12):MesProjetado[]{
  const fica=m.noPix*m.pixRenova+(1-m.noPix)*m.cartaoContinua,fracao=Math.min(.9,m.cadastros/Math.max(1,m.publico-m.jaCadastrados));
  let entraram=m.jaCadastrados,publico=m.publico,gratis=m.gratis,mensais=m.mensais,longos=m.longos;
  return Array.from({length:quantos},(_,i)=>{
    const mes=andarMes(m.inicio,i);
    if(i&&mes.endsWith("-03"))publico+=m.turmaMarco;
    const sobra=Math.max(0,publico-entraram),cadastros=Math.min(sobra,sobra*fracao*m.divulgacao),depois=gratis*m.conversaoDepois,logo=cadastros*m.conversao;
    entraram+=cadastros;gratis+=cadastros-logo-depois;
    const assinaturas=logo+depois,novos=(p:IdPlano)=>assinaturas*m.mistura[p],continuam=mensais*fica;
    mensais=continuam+novos("mensal");
    let renovamLongas=0;
    const seguem:Modelo["longos"]=[];
    for(const l of longos){
      if(l.vence>mes)seguem.push(l);
      else if(l.vence===mes){const q=l.quantos*m.longoRenova;renovamLongas+=q*l.centavos;if(q)seguem.push({...l,quantos:q,vence:andarMes(mes,l.meses)})}
    }
    for(const p of ["semestral","anual"] as const)if(novos(p))seguem.push({vence:andarMes(mes,PRECOS[p].meses),meses:PRECOS[p].meses,quantos:novos(p),centavos:PRECOS[p].centavos});
    longos=seguem;
    const noLongo=longos.reduce((t,l)=>t+l.quantos,0),novas=planos.reduce((t,p)=>t+novos(p)*PRECOS[p].centavos,0),renovamMensais=continuam*PRECOS.mensal.centavos;
    return {mes,cadastros,assinaturas,mensais,longos:noLongo,ativos:mensais+noLongo,novas,renovamMensais,renovamLongas,recebido:novas+renovamMensais+renovamLongas,
      mensal:mensais*PRECOS.mensal.centavos+longos.reduce((t,l)=>t+l.quantos*l.centavos/l.meses,0),alcance:publico?Math.min(1,entraram/publico):1};
  });
}
