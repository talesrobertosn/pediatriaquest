// O que o painel do Cronograma mostra além do roteiro: tudo sai do histórico e do plano, nada é gravado aqui.
import {META_STREAK_DIARIA} from "../../estado/streak";
import {chaveDoDia,diaDaSemana,diasEntre,somarDias} from "../../util/dia";
import {registros} from "../historico";
import type {Plano} from "../ritmo";
import type {Dados,Questao} from "../tipos";
import {DIA_MINIMO,TAMANHO_MINI,diaDeMini,elegivel,generico,incidencia,segundaDe,type Passada,type roteiro} from "./roteiro";
import type {Marca,SessaoPlano} from "../cronograma/estado";
import {duracao} from "../ritmo";
export {DIA_MINIMO,TAMANHO_MINI,diaDeMini};

export type Roteiro=ReturnType<typeof roteiro>;
export type DiaFeito={n:number;novas:number;certas:number;validas:number;temas:Map<string,number>};
const DIA=86400000;

/** O que foi respondido em cada dia de São Paulo, só do recorte do plano. `novas` conta a primeira resposta de cada questão. */
export function historicoDosDias(questoes:Questao[],dados:Dados,agora:number){
  const porId=new Map(questoes.map(q=>[q.id,q]));
  const vistas=new Set<string>();
  const dias=new Map<string,DiaFeito>();
  for(const t of dados.historico){
    const q=porId.get(t.id);
    if(t.data>agora || !q || !elegivel(q)) continue;
    const chave=chaveDoDia(t.data);
    const d=dias.get(chave)??{n:0,novas:0,certas:0,validas:0,temas:new Map<string,number>()};
    d.n++;
    if(!vistas.has(t.id)){vistas.add(t.id);d.novas++}
    if(t.certa!==null){d.validas++;if(t.certa) d.certas++}
    d.temas.set(q.tema,(d.temas.get(q.tema)??0)+1);
    dias.set(chave,d);
  }
  return dias;
}

/** Questões cuja última resposta foi errada, agrupadas pelo dia do erro (o mais recente primeiro). */
export function errosPendentes(questoes:Questao[],dados:Dados,agora:number){
  const validas=new Set(questoes.filter(elegivel).map(q=>q.id));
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
    if(!reg || !elegivel(q)) continue;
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
  return questoes.filter(q=>q.tema===tema && (!subtema||q.subtema===subtema) && elegivel(q))
    .sort((a,b)=>peso(a.id)-peso(b.id)||(r[a.id]?.q??0)-(r[b.id]?.q??0)).slice(0,n).map(q=>q.id);
}

/** Assuntos (subtemas) com 3 respostas ou mais e menos de 65% de acerto, os maiores do acervo primeiro. */
export function assuntosEmRisco(questoes:Questao[],dados:Dados){
  const r=registros(dados);
  const mapa=new Map<string,{tema:string;assunto:string;total:number;vistas:number;certas:number}>();
  for(const q of questoes){
    if(!elegivel(q) || generico(q.subtema)) continue;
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

/** Mini-simulado: questões objetivas já vistas, com os erros e as dúvidas primeiro e depois as vistas há mais tempo. */
export function idsMiniSimulado(questoes:Questao[],dados:Dados,n=TAMANHO_MINI){
  const r=registros(dados);
  const peso=(id:string)=>r[id].c===false?0:r[id].confianca==="seguro"?2:1;
  return questoes.filter(q=>r[q.id] && elegivel(q))
    .sort((a,b)=>peso(a.id)-peso(b.id)||r[a.id].q-r[b.id].q).slice(0,n).map(q=>q.id);
}

export type Etapa={id:"p1"|"p2"|"p3"|"novas"|"revisao"|"modo"|"prova";nome:string;de:string;ate:string};
export const ROTULO_PASSADA:Record<1|2|3,string>={1:"O que mais cai",2:"Aprofundar",3:"Fechar o banco"};
/**
 * As etapas até a prova. As questões novas se dividem nas passadas que ainda têm questão (quando o roteiro é informado);
 * a reta final, se ligada, em revisão dirigida (o que vem antes da última semana) e modo prova (a última semana,
 * com a véspera no fim); por último, o dia da prova.
 */
export function etapas(plano:Plano,inicio:string,hoje:string,inicioPassada:Partial<Record<Passada,string>>={}):Etapa[]{
  if(!plano.dataProva || plano.dataProva<hoje) return [];
  const prova=plano.dataProva,final=somarDias(prova,-plano.retaFinal);
  const lista:Etapa[]=[];
  const de=inicio<final?inicio:hoje<final?hoje:final;
  if(de<final){
    const marcos=([1,2,3] as const).map(p=>({p,dia:p===3?[inicioPassada[3],inicioPassada[4]].filter(Boolean).sort()[0]:inicioPassada[p]}))
      .filter((m):m is {p:1|2|3;dia:string}=>!!m.dia && m.dia<final).sort((a,b)=>a.dia.localeCompare(b.dia));
    if(marcos.length<2) lista.push({id:"novas",nome:"Questões novas",de,ate:final});
    else marcos.forEach((m,i)=>{
      const comeco=i===0?de:m.dia,fim=marcos[i+1]?.dia??final;
      if(fim>comeco) lista.push({id:("p"+m.p) as Etapa["id"],nome:ROTULO_PASSADA[m.p],de:comeco,ate:fim});
    });
  }
  if(plano.retaFinal>7) lista.push({id:"revisao",nome:"Revisão dirigida",de:final,ate:somarDias(prova,-7)});
  if(plano.retaFinal>0) lista.push({id:"modo",nome:"Modo prova",de:somarDias(prova,-Math.min(7,plano.retaFinal)),ate:prova});
  lista.push({id:"prova",nome:"Prova",de:prova,ate:somarDias(prova,1)});
  return lista;
}

// ── Sessões do próprio cronograma ──
type Andamento={fim:boolean;itens?:Record<string,{enviada?:boolean}>};
type RodadaLocal={chave:string;ids:string[]};
/**
 * A sessão do plano aberta hoje que ficou pela metade. Só entram as sessões que o cronograma abriu
 * (a meta do dia, o dia curto e um dia adiantado): um treino livre do mesmo dia não prende o botão.
 */
export function sessaoPendente<R extends RodadaLocal>(sessoes:SessaoPlano[],hoje:string,rodadas:R[],andamento:(r:R)=>Andamento){
  const ordem=["dia","curto","final","adiantar"];
  const candidatas=sessoes.filter(s=>s.dia===hoje && ordem.includes(s.tipo)).sort((a,b)=>ordem.indexOf(a.tipo)-ordem.indexOf(b.tipo)||b.inicio-a.inicio);
  for(const s of candidatas){
    const r=rodadas.find(x=>x.chave===s.chave);
    if(!r) continue;
    const pos=andamento(r);
    const feitas=r.ids.filter(id=>pos.itens?.[id]?.enviada).length;
    if(!pos.fim && feitas>0 && feitas<r.ids.length) return {chave:s.chave,tipo:s.tipo,alvo:s.alvo,feitas,total:r.ids.length};
  }
  return null;
}
export type EstadoMini={estado:"nenhum"|"iniciado"|"concluido";chave:string|null};
/**
 * O mini-simulado do próprio cronograma em um dia: iniciado ou concluído. Um simulado livre do mesmo tamanho não conta,
 * e um mini abandonado continua só iniciado. A conclusão vem da sessão encerrada ou, se ela já saiu deste aparelho,
 * das respostas em modo simulado gravadas depois que ela abriu.
 */
export function estadoMini<R extends RodadaLocal>(sessoes:SessaoPlano[],dia:string,rodadas:R[],andamento:(r:R)=>Andamento,dados:Dados,marca?:Marca):EstadoMini{
  const minis=sessoes.filter(s=>s.tipo==="mini" && s.dia===dia).sort((a,b)=>b.inicio-a.inicio);
  let iniciado:string|null=null;
  for(const s of minis){
    const r=rodadas.find(x=>x.chave===s.chave);
    const ids=new Set(s.ids??r?.ids??[]);
    if((r && andamento(r).fim) || dados.historico.some(t=>t.modo==="simulado" && t.data>=s.inicio && ids.has(t.id))) return {estado:"concluido",chave:s.chave};
    if(r) iniciado??=s.chave;
  }
  if(marca?.mini==="concluido") return {estado:"concluido",chave:null};
  return iniciado?{estado:"iniciado",chave:iniciado}:{estado:"nenhum",chave:null};
}

// ── Tempo real por questão ──
/**
 * Minutos por questão da própria pessoa: a média das respostas de treino com tempo plausível (de 5 s a 10 min, o que
 * deixa de fora pausas e toques acidentais). Com menos de 30 respostas válidas, vale a estimativa inicial de 1 min e 30 s.
 */
export function minutosPorQuestao(dados:Dados){
  const validas=dados.historico.filter(t=>t.modo==="treino" && t.segundos>=5 && t.segundos<=600).slice(-300);
  if(validas.length<30) return duracao;
  const media=validas.reduce((s,t)=>s+t.segundos,0)/validas.length/60;
  return Math.round(Math.min(4,Math.max(0.6,media))*10)/10;
}

// ── Balanço do último dia de estudo ──
export type Balanco={dia:string;tipo:"ausencia"|"parcial"|"excedente"|"cumprido";meta:number|null;feitas:number;faltou:number;aMais:number};
/**
 * Como foi o último dia de estudo antes de hoje (pula folgas, olha até 7 dias para trás). Com a meta daquele dia
 * registrada, separa ausência, dia parcial, meta cumprida e excedente; sem registro, só dá para afirmar a ausência.
 */
export function balanco(marcas:Record<string,Marca>,feitos:Map<string,DiaFeito>,plano:Plano,hoje:string,inicio:string):Balanco|null{
  for(let k=1;k<=7;k++){
    const dia=somarDias(hoje,-k);
    if(dia<inicio) return null;
    if(plano.folgas.includes(diaDaSemana(dia))) continue;
    const meta=marcas[dia]?.meta,f=feitos.get(dia),feitas=f?.n??0;
    if(!meta) return feitas?null:{dia,tipo:"ausencia",meta:null,feitas:0,faltou:0,aMais:0};
    const aMais=Math.max(0,(f?.novas??0)-meta.novas),faltou=Math.max(0,meta.total-feitas);
    if(!feitas) return meta.total?{dia,tipo:"ausencia",meta:meta.total,feitas,faltou,aMais:0}:null;
    return {dia,tipo:faltou>0?"parcial":aMais>0?"excedente":"cumprido",meta:meta.total,feitas,faltou,aMais};
  }
  return null;
}

/** O que muda ao marcar (ou desmarcar) uma semana difícil, antes de salvar: a carga da semana e a meta dos outros dias. */
export function efeitoDaSemana(antes:Roteiro,depois:Roteiro,segunda:string){
  const domingo=somarDias(segunda,6);
  const carga=(p:Roteiro)=>p.dias.filter(d=>d.data>=segunda && d.data<=domingo).reduce((s,d)=>s+d.novas.length+d.revisar.length,0);
  return {semanaAntes:carga(antes),semanaDepois:carga(depois),cotaAntes:antes.cota,cotaDepois:depois.cota,foraAntes:antes.fora,foraDepois:depois.fora};
}
export {segundaDe};

// ── Personalização ──
export const TAMANHO_DIAGNOSTICO=30;
/**
 * Diagnóstico inicial: questões ainda não respondidas do recorte, repartidas pelos temas na proporção do tamanho de cada
 * um no acervo (no mínimo uma por tema), sempre dos assuntos que mais caem e um assunto por vez. Intercaladas por tema.
 * A mesma seleção para o mesmo histórico.
 */
export function idsDiagnostico(questoes:Questao[],dados:Dados,n=TAMANHO_DIAGNOSTICO){
  const banco=questoes.filter(elegivel),r=registros(dados),inc=incidencia(banco);
  const temas=new Map<string,Questao[]>();
  for(const q of banco) temas.set(q.tema,[...(temas.get(q.tema)??[]),q]);
  const lista=[...temas].map(([nome,qs])=>({nome,total:qs.length,livres:qs.filter(q=>!r[q.id]).sort((a,b)=>inc(b)-inc(a)||a.id.localeCompare(b.id))}))
    .filter(t=>t.livres.length).sort((a,b)=>b.total-a.total||a.nome.localeCompare(b.nome,"pt-BR"));
  if(!lista.length) return [];
  const soma=lista.reduce((s,t)=>s+t.total,0);
  const cotas=lista.map(t=>({t,n:Math.min(t.livres.length,Math.max(1,Math.round(t.total/soma*n)))}));
  while(cotas.reduce((s,c)=>s+c.n,0)>n){const maior=cotas.reduce((m,c)=>c.n>m.n?c:m);if(maior.n<=1) break;maior.n--}
  const porTema=cotas.slice(0,n).map(({t,n:cota})=>{
    const escolhidas:string[]=[],usados=new Set<string>();
    for(const passo of [0,1]) for(const q of t.livres){
      if(escolhidas.length>=cota) break;
      const assunto=generico(q.subtema)?q.id:q.subtema;
      if(escolhidas.includes(q.id) || (passo===0 && usados.has(assunto))) continue;
      usados.add(assunto);escolhidas.push(q.id);
    }
    return escolhidas;
  });
  const saida:string[]=[];
  for(let i=0;porTema.some(l=>i<l.length);i++) for(const l of porTema) if(i<l.length) saida.push(l[i]);
  return saida.slice(0,n);
}

/** Pontos cegos: assuntos importantes (5 questões ou mais no recorte) em que a pessoa ainda não respondeu nenhuma. */
export function pontosCegos(questoes:Questao[],dados:Dados,maximo=6){
  const r=registros(dados);
  const mapa=new Map<string,{tema:string;assunto:string;total:number;vistas:number}>();
  for(const q of questoes){
    if(!elegivel(q) || generico(q.subtema)) continue;
    const chave=q.tema+"\n"+q.subtema;
    const a=mapa.get(chave)??{tema:q.tema,assunto:q.subtema,total:0,vistas:0};
    a.total++;if(r[q.id]) a.vistas++;
    mapa.set(chave,a);
  }
  return [...mapa.values()].filter(a=>a.total>=5 && a.vistas===0).sort((a,b)=>b.total-a.total||a.assunto.localeCompare(b.assunto,"pt-BR")).slice(0,maximo);
}

export const BASE_PEQUENA=10;
/**
 * Prontidão por tema: quanto do tema já foi visto vezes o acerto nele (a última resposta de cada questão).
 * É um retrato do que foi respondido aqui, não uma previsão de aprovação. Com menos de 10 respostas, a base é pequena.
 */
export function prontidaoPorTema(p:Roteiro){
  return [...p.grupos.values()].map(t=>{
    const cobertura=t.total?Math.round(100*t.vistas/t.total):0;
    const acerto=t.vistas?Math.round(100*(t.vistas-t.erros)/t.vistas):null;
    return {nome:t.nome,total:t.total,vistas:t.vistas,cobertura,acerto,prontidao:acerto===null?0:Math.round(cobertura*acerto/100),basePequena:t.vistas<BASE_PEQUENA};
  }).sort((a,b)=>b.total-a.total||a.nome.localeCompare(b.nome,"pt-BR"));
}

// ── Reta final ──
export const TAMANHO_AQUECIMENTO=15;
/** Erros prioritários: questões com a última resposta errada, dos assuntos que mais caem primeiro. */
export function errosPrioritarios(questoes:Questao[],dados:Dados,n=20){
  const banco=questoes.filter(elegivel),r=registros(dados),inc=incidencia(banco);
  return banco.filter(q=>r[q.id]?.c===false).sort((a,b)=>inc(b)-inc(a)||r[b.id].q-r[a.id].q).slice(0,n).map(q=>q.id);
}
/** Aquecimento de véspera: poucas questões dos assuntos que mais caem, já acertadas, as vistas há mais tempo primeiro. */
export function idsAquecimento(questoes:Questao[],dados:Dados,n=TAMANHO_AQUECIMENTO){
  const banco=questoes.filter(elegivel),r=registros(dados),inc=incidencia(banco);
  const usados=new Map<string,number>();
  return banco.filter(q=>r[q.id]?.c===true).sort((a,b)=>inc(b)-inc(a)||r[a.id].q-r[b.id].q)
    .filter(q=>{const k=(usados.get(q.tema)??0)+1;usados.set(q.tema,k);return k<=3}).slice(0,n).map(q=>q.id);
}
/** Revisão dirigida: questões já vistas dos temas com o acerto mais baixo, erros e dúvidas primeiro. */
export function idsRevisaoDirigida(questoes:Questao[],dados:Dados,p:Roteiro,n=20){
  const fracos=temasParaMelhorar(p).temas.filter(t=>t.acerto!==null).slice(0,2).map(t=>t.nome);
  const r=registros(dados);
  const peso=(id:string)=>r[id].c===false?0:r[id].confianca==="seguro"?2:1;
  return {temas:fracos,ids:questoes.filter(q=>elegivel(q) && r[q.id] && fracos.includes(q.tema)).sort((a,b)=>peso(a.id)-peso(b.id)||r[a.id].q-r[b.id].q).slice(0,n).map(q=>q.id)};
}
