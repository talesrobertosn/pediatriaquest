// O que o painel do Cronograma mostra além do roteiro: tudo sai do histórico e do plano, nada é gravado aqui.
import {META_STREAK_DIARIA} from "../../estado/streak";
import {chaveDoDia,diaDaSemana,diasEntre,somarDias} from "../../util/dia";
import {registros} from "../historico";
import type {Plano} from "../ritmo";
import type {Dados,Questao} from "../tipos";
import {elegivel,type roteiro} from "./roteiro";

export type Roteiro=ReturnType<typeof roteiro>;
export type DiaFeito={n:number;novas:number;certas:number;validas:number;temas:Map<string,number>};
const DIA=86400000;

/** O que foi respondido em cada dia de São Paulo. `novas` conta a primeira resposta de cada questão do banco do plano. */
export function historicoDosDias(questoes:Questao[],dados:Dados,agora:number){
  const porId=new Map(questoes.map(q=>[q.id,q]));
  const vistas=new Set<string>();
  const dias=new Map<string,DiaFeito>();
  for(const t of dados.historico){
    const q=porId.get(t.id);
    if(t.data>agora || !q) continue;
    const chave=chaveDoDia(t.data);
    const d=dias.get(chave)??{n:0,novas:0,certas:0,validas:0,temas:new Map<string,number>()};
    d.n++;
    if(!vistas.has(t.id)){vistas.add(t.id);if(elegivel(q)) d.novas++}
    if(t.certa!==null){d.validas++;if(t.certa) d.certas++}
    d.temas.set(q.tema,(d.temas.get(q.tema)??0)+1);
    dias.set(chave,d);
  }
  return dias;
}

/** Questões cuja última resposta foi errada, agrupadas pelo dia do erro (o mais recente primeiro). */
export function errosPendentes(questoes:Questao[],dados:Dados,agora:number){
  const validas=new Set(questoes.map(q=>q.id));
  const grupos=new Map<string,string[]>();
  let resolvidos=0;
  const itens=Object.entries(registros(dados)).filter(([id])=>validas.has(id)).sort((a,b)=>b[1].q-a[1].q);
  for(const [id,r] of itens){
    if(r.c===false) grupos.set(chaveDoDia(r.q),[...(grupos.get(chaveDoDia(r.q))??[]),id]);
    else if(r.c===true && (r.erros??0)>0 && r.q>=agora-14*DIA) resolvidos++;
  }
  const dias=[...grupos].map(([chave,ids])=>({chave,ids}));
  return {pendentes:dias.flatMap(d=>d.ids),dias,resolvidos};
}

/** Último dia em que entram questões novas: a véspera da reta final (ou null sem data de prova). */
export function fimDasNovas(p:Roteiro,plano:Plano){
  return p.ate===null?null:somarDias(p.hoje,p.ate-plano.retaFinal-1);
}

/**
 * Em que dia as questões novas acabam se a pessoa mantiver a média dos últimos 7 dias
 * (só os dias em que respondeu alguma nova), pulando as folgas.
 */
export function previsao(p:Roteiro,feitos:Map<string,DiaFeito>,plano:Plano){
  let soma=0,dias=0;
  for(let i=0;i<7;i++){
    const n=feitos.get(somarDias(p.hoje,-i))?.novas??0;
    if(n){soma+=n;dias++}
  }
  const ritmo=dias?Math.round(soma/dias*10)/10:null;
  const limite=fimDasNovas(p,plano);
  let termina:string|null=null;
  if(ritmo && p.pendentes>0){
    let falta=p.pendentes-(feitos.get(p.hoje)?.novas?0:ritmo);
    let dia=p.hoje;
    for(let i=0;i<1500 && falta>0;i++){
      dia=somarDias(dia,1);
      if(!plano.folgas.includes(diaDaSemana(dia))) falta-=ritmo;
    }
    if(falta<=0) termina=dia;
  }
  return {ritmo,precisa:p.cota,termina,limite,folga:termina&&limite?diasEntre(termina,limite):null};
}

export type Situacao="melhorar"|"na-media"|"forte"|"sem-dados";
/** Os temas na ordem de onde vale mais melhorar: abaixo da média primeiro, e os maiores do acervo antes. */
export function temasParaMelhorar(p:Roteiro){
  const lista=[...p.grupos.values()].map(t=>({nome:t.nome,total:t.total,vistas:t.vistas,erros:t.erros,
    acerto:t.vistas>=3?Math.round(100*(t.vistas-t.erros)/t.vistas):null}));
  const com=lista.filter(t=>t.acerto!==null);
  const vistas=com.reduce((s,t)=>s+t.vistas,0);
  const media=vistas?Math.round(com.reduce((s,t)=>s+t.acerto!*t.vistas,0)/vistas):null;
  const ordem:Record<Situacao,number>={melhorar:0,"na-media":1,forte:2,"sem-dados":3};
  const temas=lista.map(t=>{
    const diferenca=t.acerto===null||media===null?null:t.acerto-media;
    const situacao:Situacao=diferenca===null?"sem-dados":diferenca<=-5?"melhorar":diferenca>=5?"forte":"na-media";
    return {...t,diferenca,situacao,cobertura:t.total?Math.round(100*t.vistas/t.total):0};
  }).sort((a,b)=>ordem[a.situacao]-ordem[b.situacao]||b.total-a.total||a.nome.localeCompare(b.nome,"pt-BR"));
  return {temas,media};
}

export type EstadoDia="cumprido"|"parcial"|"vazio"|"folga"|"hoje"|"antes";
/** Os últimos 14 dias: dia com a meta da sequência conta como cumprido, e folga não quebra. */
export function constancia(feitos:Map<string,DiaFeito>,plano:Plano,hoje:string){
  const primeiro=[...feitos.keys()].sort()[0]??hoje;
  let estudo=0,cumpridos=0;
  const ultimos=Array.from({length:14},(_,k)=>{
    const dia=somarDias(hoje,k-13),n=feitos.get(dia)?.n??0;
    const folga=plano.folgas.includes(diaDaSemana(dia));
    const estado:EstadoDia=n>=META_STREAK_DIARIA?"cumprido":dia===hoje?"hoje":n>0?"parcial":dia<primeiro?"antes":folga?"folga":"vazio";
    if(dia>=primeiro && dia<hoje && (!folga||n>0)){estudo++;if(estado==="cumprido") cumpridos++}
    return {dia,n,estado};
  });
  return {ultimos,aderencia:estudo?Math.round(100*cumpridos/estudo):null};
}

/** Temas já começados que ficaram parados: sem resposta há 14 dias ou mais, com erro guardado. */
export function temasParados(questoes:Questao[],dados:Dados,agora:number){
  const r=registros(dados);
  const temas=new Map<string,{nome:string;ultima:number;erros:number}>();
  for(const q of questoes){
    const reg=r[q.id];
    if(!reg) continue;
    const t=temas.get(q.tema)??{nome:q.tema,ultima:0,erros:0};
    t.ultima=Math.max(t.ultima,reg.q);
    if(reg.c===false) t.erros++;
    temas.set(q.tema,t);
  }
  return [...temas.values()].map(t=>({nome:t.nome,erros:t.erros,dias:diasEntre(chaveDoDia(t.ultima),chaveDoDia(agora))}))
    .filter(t=>t.dias>=14 && t.erros>0).sort((a,b)=>b.erros-a.erros||b.dias-a.dias);
}

/** Uma sessão curta de um tema: erros primeiro, depois as que ainda não foram vistas, depois as mais antigas. */
export function idsDoTema(questoes:Questao[],dados:Dados,tema:string,n=15,subtema?:string){
  const r=registros(dados);
  const peso=(id:string)=>r[id]?.c===false?0:!r[id]?1:2;
  return questoes.filter(q=>q.tema===tema && (!subtema||q.subtema===subtema) && q.prova.tipo==="objetiva" && !!q.gabarito)
    .sort((a,b)=>peso(a.id)-peso(b.id)||(r[a.id]?.q??0)-(r[b.id]?.q??0)).slice(0,n).map(q=>q.id);
}

/** Assuntos (subtemas) com 3 respostas ou mais e menos de 65% de acerto, os maiores do acervo primeiro. */
export function assuntosEmRisco(questoes:Questao[],dados:Dados){
  const r=registros(dados);
  const mapa=new Map<string,{tema:string;assunto:string;total:number;vistas:number;certas:number}>();
  for(const q of questoes){
    if(!q.gabarito || q.prova.tipo!=="objetiva" || /^(Sem subtema|Prova de )/.test(q.subtema)) continue;
    const chave=q.tema+"\n"+q.subtema;
    const a=mapa.get(chave)??{tema:q.tema,assunto:q.subtema,total:0,vistas:0,certas:0};
    a.total++;
    const reg=r[q.id];
    if(reg && reg.c!==null){a.vistas++;if(reg.c) a.certas++}
    mapa.set(chave,a);
  }
  return [...mapa.values()].filter(a=>a.vistas>=3).map(a=>({...a,acerto:Math.round(100*a.certas/a.vistas)}))
    .filter(a=>a.acerto<65).sort((a,b)=>b.total-a.total||a.acerto-b.acerto);
}

export const TAMANHO_MINI=30;
/** Mini-simulado: questões objetivas já vistas, com os erros e as dúvidas primeiro e depois as vistas há mais tempo. */
export function idsMiniSimulado(questoes:Questao[],dados:Dados,n=TAMANHO_MINI){
  const r=registros(dados);
  const peso=(id:string)=>r[id].c===false?0:r[id].confianca==="seguro"?2:1;
  return questoes.filter(q=>r[q.id] && q.prova.tipo==="objetiva" && !!q.gabarito)
    .sort((a,b)=>peso(a.id)-peso(b.id)||r[a.id].q-r[b.id].q).slice(0,n).map(q=>q.id);
}
/** O mini-simulado cai a cada 14 dias contados do começo do plano. */
export const diaDeMini=(inicio:string,dia:string)=>{const n=diasEntre(inicio,dia);return n>0 && n%14===0};

export type Etapa={id:"novas"|"final"|"prova";nome:string;de:string;ate:string};
/** As etapas até a prova: questões novas, reta final só de revisão (se ligada) e o dia da prova. */
export function etapas(plano:Plano,inicio:string,hoje:string):Etapa[]{
  if(!plano.dataProva || plano.dataProva<hoje) return [];
  const prova=plano.dataProva,final=somarDias(prova,-plano.retaFinal);
  const lista:Etapa[]=[];
  const de=inicio<final?inicio:hoje<final?hoje:final;
  if(de<final) lista.push({id:"novas",nome:"Questões novas",de,ate:final});
  if(plano.retaFinal>0) lista.push({id:"final",nome:"Reta final",de:final,ate:prova});
  lista.push({id:"prova",nome:"Prova",de:prova,ate:somarDias(prova,1)});
  return lista;
}
