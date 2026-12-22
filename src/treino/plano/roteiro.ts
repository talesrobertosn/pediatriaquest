import {planoRevisao} from "../../estado/planoRevisao";
import {chaveDoDia,diaDaSemana,diasEntre,inicioDaChave,somarDias} from "../../util/dia";
import {registros} from "../historico";
import {duracao,type Plano} from "../ritmo";
import type {Dados,Questao} from "../tipos";
import {normalizarOpcoes,type Marca,type Opcoes,type Reserva} from "../cronograma/estado";

/** Dia mínimo: a meta de cada dia de uma semana difícil. */
export const DIA_MINIMO=10;
/** Depois de um atraso, a meta de novas sobe no máximo 25% sobre a planejada. */
export const TETO_ATRASO=1.25;
export const INTERVALO_MINI=14;
export const TAMANHO_MINI=30;
/** Quantos dias de marcas entram na conta do crédito de questões feitas a mais. */
const JANELA_CREDITO=30;

export type Passada=1|2|3|4;
export type Fase="novas"|"revisao"|"prova"|"vespera";
export type TipoDia="folga"|"leve"|"dificil"|"estudo";
/** O que o cronograma sabe além do plano base. Tudo opcional: sem nada, a conta é a de sempre. */
export type Ajustes={
  opcoes?:Partial<Opcoes>;reservas?:Record<string,Reserva>;marcas?:Record<string,Marca>;
  /** O primeiro dia do plano: dele saem os dias de mini-simulado. */
  inicio?:string;
  /** Minutos por questão medidos nas respostas da própria pessoa. */
  minutosQuestao?:number;
  /** Meta de novas por dia quando o plano foi montado: referência do teto de recuperação. */
  planejada?:number;
  /** O mini-simulado de hoje já foi entregue (o tempo dele já está nas respostas do dia). */
  miniFeitoHoje?:boolean;
  /** Ainda não há 30 questões respondidas para montar o mini de hoje. */
  miniIndisponivelHoje?:boolean;
};

type Tema={nome:string;total:number;vistas:number;erros:number;duvidas:number;fila:string[];peso:number;indice:number};
/** O recorte do plano: objetivas do TEP até 2019 com gabarito da banca. É o único recorte disponível hoje. */
export const elegivel=(q:Questao)=>q.prova.tipo==="objetiva"&&q.prova.id.startsWith("tep-")&&q.prova.ano<=2019&&!!q.gabarito;
export const generico=(subtema:string)=>!subtema||/^(Sem subtema|Prova de )/.test(subtema);

/** Quantas questões do banco cada assunto tem: é a incidência dele nas provas do recorte. */
export function incidencia(questoes:Questao[]){
  const conta=new Map<string,number>();
  for(const q of questoes) if(!generico(q.subtema)){const k=q.tema+"\n"+q.subtema;conta.set(k,(conta.get(k)??0)+1)}
  return (q:Questao)=>generico(q.subtema)?0:conta.get(q.tema+"\n"+q.subtema)??0;
}

/** A fase de um dia a `faltam` dias da prova, com uma reta final de `retaFinal` dias. */
export function faseDoDia(faltam:number,retaFinal:number):Fase{
  if(faltam>retaFinal) return "novas";
  if(faltam<=1) return "vespera";
  return faltam<=7?"prova":"revisao";
}
/** O mini-simulado cai a cada 14 dias contados do começo do plano. */
export const diaDeMini=(inicio:string,dia:string)=>{const n=diasEntre(inicio,dia);return n>0 && n%INTERVALO_MINI===0};
export const segundaDe=(chave:string)=>somarDias(chave,-((diaDaSemana(chave)+6)%7));

/**
 * A fila de questões novas, em passadas. Dentro de cada tema, os assuntos que mais caem vêm primeiro. A primeira passada
 * traz o terço mais incidente de todos os temas, a segunda o terço do meio e a terceira fecha o banco: num plano curto,
 * todos os temas aparecem antes de qualquer um se aprofundar. Dentro da passada, os temas se alternam na proporção
 * do peso (tamanho no acervo, erros e dúvidas). Tema dominado só entra normalmente na primeira passada; o resto dele vai
 * para o fim. O tema escolhido para começar abre a fila.
 */
export function filaPorTema(questoes:Questao[],r:ReturnType<typeof registros>,op:Pick<Opcoes,"comecarPor"|"dominadas">={comecarPor:null,dominadas:[]}){
  const inc=incidencia(questoes);
  const grupos=new Map<string,Tema>();
  const todas=new Map<string,Questao[]>();
  for(const q of questoes){
    const t:Tema=grupos.get(q.tema)??{nome:q.tema,total:0,vistas:0,erros:0,duvidas:0,fila:[],peso:0,indice:0};
    const resp=r[q.id];
    t.total++;
    if(resp){
      t.vistas++;
      if(resp.c===false) t.erros++;
      else if(resp.confianca==="duvida"||resp.confianca==="chute") t.duvidas++;
    }
    grupos.set(q.tema,t);
    todas.set(q.tema,[...(todas.get(q.tema)??[]),q]);
  }
  const passadaDe=new Map<string,Passada>();
  const porPassada:Record<Passada,Map<string,string[]>>={1:new Map(),2:new Map(),3:new Map(),4:new Map()};
  const temas=[...grupos.values()];
  for(const t of temas){
    // Suavização para não transformar um erro isolado em prioridade absoluta.
    const lacuna=(t.erros+0.5*t.duvidas+1)/(t.vistas+3);
    const lista=todas.get(t.nome)!;
    const ordem=lista.map((q,i)=>({q,i,n:inc(q)})).sort((a,b)=>b.n-a.n||a.i-b.i);
    const dominado=op.dominadas.includes(t.nome) && op.comecarPor!==t.nome;
    ordem.forEach(({q},k)=>{
      const natural=(k<Math.ceil(lista.length/3)?1:k<Math.ceil(2*lista.length/3)?2:3) as Passada;
      const passada=dominado&&natural>1?4:natural;
      passadaDe.set(q.id,passada);
      if(r[q.id]) return;
      t.fila.push(q.id);
      porPassada[passada].set(t.nome,[...(porPassada[passada].get(t.nome)??[]),q.id]);
    });
    t.peso=Math.sqrt(t.total)*(1+3*lacuna+t.fila.length/t.total);
  }
  // Distribuição proporcional com desempate estável, sem repetir uma questão.
  const fila:string[]=[];
  for(const passada of [1,2,3,4] as Passada[]){
    const filas=porPassada[passada];
    const inicio=passada===1&&op.comecarPor?filas.get(op.comecarPor):undefined;
    if(inicio){fila.push(...inicio);filas.delete(op.comecarPor!)}
    const pos=new Map<string,number>();
    for(;;){
      let proximo:Tema|undefined,melhor=-1;
      for(const t of temas){
        const i=pos.get(t.nome)??0;
        if(i>=(filas.get(t.nome)?.length??0)) continue;
        const prioridade=t.peso/(i+1);
        if(prioridade>melhor){melhor=prioridade;proximo=t}
      }
      if(!proximo) break;
      const i=pos.get(proximo.nome)??0;
      fila.push(filas.get(proximo.nome)![i]);pos.set(proximo.nome,i+1);
    }
  }
  return {fila,grupos,passadaDe};
}

/**
 * Quanto sobrou de crédito de questões novas feitas a mais em dias anteriores. Cada dia com a meta registrada
 * consome o que descontou e acrescenta o que passou da meta. Vale para quem saiu sem reabrir o painel:
 * a conta sai do histórico de respostas e da meta guardada naquele dia.
 */
export function saldoDeCredito(marcas:Record<string,Marca>,novasPorDia:Map<string,number>,hoje:string){
  const desde=somarDias(hoje,-JANELA_CREDITO);
  let saldo=0;
  for(const dia of Object.keys(marcas).sort()){
    const meta=marcas[dia].meta;
    if(!meta || dia>=hoje || dia<desde) continue;
    saldo=Math.max(0,saldo-meta.desconto)+Math.max(0,(novasPorDia.get(dia)??0)-meta.novas);
  }
  return saldo;
}

export function roteiro(questoes:Questao[],dados:Dados,plano:Plano,agora:number,aj:Ajustes={}){
  const op=normalizarOpcoes(aj.opcoes);
  const minutosQuestao=aj.minutosQuestao && aj.minutosQuestao>0?aj.minutosQuestao:duracao;
  const hoje=chaveDoDia(agora),inicio=inicioDaChave(hoje);
  const ate=plano.dataProva?Math.round((Date.parse(plano.dataProva)-Date.parse(hoje))/86400000):null;
  const horizonte=ate===null?400:Math.max(0,Math.min(ate,730));
  const segunda=segundaDe(hoje);
  const banco=questoes.filter(elegivel);
  const ids=new Set(banco.map(q=>q.id));
  // O recorte vale para tudo o que o plano conta: novas, revisões, feitas hoje e extras.
  const porId=new Map(banco.map(q=>[q.id,q.tema]));
  const todos=registros(dados);
  const r=Object.fromEntries(Object.entries(todos).filter(([id])=>ids.has(id)));
  const {fila,grupos,passadaDe}=filaPorTema(banco,r,op);

  // Reservas: cada questão presa ao dia futuro de onde foi puxada (a primeira reserva vale).
  const dono=new Map<string,{dia:string;em:number}>();
  for(const [dia,res] of Object.entries(aj.reservas??{}).sort(([a],[b])=>a.localeCompare(b)))
    for(const id of res.ids) if(ids.has(id) && !dono.has(id)) dono.set(id,{dia,em:res.em});

  const primeiras=new Set<string>(),desdeReserva=new Set<string>();
  const creditos=new Map<string,{n:number;novas:number}>(),novasPorDia=new Map<string,number>();
  let novasHoje=0,novasSemana=0,revSemana=0,usadas=0;
  for(const t of dados.historico){
    if(t.data>agora || !porId.has(t.id)) continue;
    const nova=!primeiras.has(t.id);
    primeiras.add(t.id);
    const res=dono.get(t.id),dia=chaveDoDia(t.data);
    // Feita antes do dia a que pertence: conta para aquele dia, não para o dia em que foi respondida.
    const antecipada=!!res && t.data>=res.em && dia<res.dia;
    if(res && t.data>=res.em) desdeReserva.add(t.id);
    if(antecipada){
      const c=creditos.get(res.dia)??{n:0,novas:0};
      c.n++;if(nova) c.novas++;
      creditos.set(res.dia,c);
    }else if(nova) novasPorDia.set(dia,(novasPorDia.get(dia)??0)+1);
    if(t.data>=inicioDaChave(segunda)){
      if(nova) novasSemana++;
      else revSemana++;
    }
    if(t.data>=inicio && !antecipada){
      if(nova) novasHoje++;
      usadas++;
    }
  }
  // O que ainda falta de cada reserva que vale (de hoje em diante).
  const presas=new Map<string,{rev:string[];novas:string[]}>(),reservados=new Set<string>();
  for(const [id,res] of dono){
    if(res.dia<hoje || desdeReserva.has(id)) continue;
    const p=presas.get(res.dia)??{rev:[],novas:[]};
    (r[id]?p.rev:p.novas).push(id);
    presas.set(res.dia,p);reservados.add(id);
  }

  const agenda=planoRevisao(banco,r,horizonte,plano,agora);
  const capacidade=Math.max(1,Math.floor(plano.minutos/minutosQuestao));
  const errosAbertos=Object.entries(r).filter(([,x])=>x.c===false).sort((a,b)=>b[1].q-a[1].q).map(([id])=>id);
  const saldo=saldoDeCredito(aj.marcas??{},novasPorDia,hoje);
  const creditoHoje=creditos.get(hoje)??{n:0,novas:0};
  let sobra:string[]=[];
  const dias=Array.from({length:horizonte},(_,i)=>{
    const data=somarDias(hoje,i),semana=diaDaSemana(data);
    const folga=plano.folgas.includes(semana);
    const fase:Fase=ate===null?"novas":faseDoDia(ate-i,plano.retaFinal);
    const final=fase!=="novas";
    const tipo:TipoDia=folga?"folga":op.semanasDificeis.includes(segundaDe(data))?"dificil":op.diasLeves.includes(semana)?"leve":"estudo";
    const cheio=tipo==="folga"?0:tipo==="dificil"?Math.min(capacidade,DIA_MINIMO):tipo==="leve"?Math.min(capacidade,op.qtdLeve):capacidade;
    // O mini-simulado só é agendado em dia normal em que ele cabe no tempo escolhido, e ocupa o lugar de 30 questões.
    const mini=!!aj.inicio && !final && tipo==="estudo" && capacidade>=TAMANHO_MINI && diaDeMini(aj.inicio,data) && !(i===0 && aj.miniIndisponivelHoje);
    const credito=creditos.get(data)??{n:0,novas:0};
    const reservaMini=mini && !(i===0 && aj.miniFeitoHoje)?TAMANHO_MINI:0;
    const livres=Math.max(0,cheio-reservaMini-(i===0?usadas:0)-credito.n);
    const presa=presas.get(data)??{rev:[],novas:[]};
    const filaDia=[...sobra,...(agenda.get(data)?.ids.filter(id=>porId.has(id) && !reservados.has(id))??[])];
    let revisar:string[]=[];
    if(fase==="vespera") sobra=filaDia;
    else{
      // No dia dos erros, o dia abre pelos erros anteriores, sem o teto de revisões (mas dentro do tempo do dia).
      const erros=i===0 && !folga && op.diaErros===semana?errosAbertos.filter(id=>!reservados.has(id)):[];
      const ordem=[...new Set([...presa.rev,...erros,...filaDia])];
      const cabem=Math.max(presa.rev.length,Math.min(livres,Math.max(plano.limite??Infinity,presa.rev.length+erros.length)));
      revisar=ordem.slice(0,cabem);
      const dentro=new Set(revisar);
      sobra=filaDia.filter(id=>!dentro.has(id));
    }
    const vagas=final?0:Math.max(0,livres-revisar.length);
    return {data,folga,final,fase,tipo,mini,revisar,vagas,presas:presa.novas,credito:credito.n,creditoNovas:credito.novas,reservadas:presa.rev.length+presa.novas.length,
      novas:[] as string[],passada:null as Passada|null,temas:new Map<string,number>()};
  });

  // Quantas novas cada dia recebe com uma meta diária `meta`. O que foi feito a mais (hoje ou em dias anteriores) é um
  // crédito que sai dos próximos dias de estudo, começando pelo mais próximo. As questões presas a um dia ficam nele.
  const repartir=(meta:number)=>{
    let credito=saldo+novasHoje;
    return dias.map((d,i)=>{
      let ja=d.creditoNovas;
      if(!d.folga && !d.final && (i===0 || d.vagas>0)){
        const consumo=Math.min(credito,Math.max(0,meta-ja));
        credito-=consumo;ja+=consumo;
      }
      return Math.max(d.presas.length,Math.min(d.vagas,Math.max(0,meta-ja)));
    });
  };
  // Distribuir até a véspera, recuperando vagas em dias com poucas revisões.
  const tetoCota=aj.planejada && aj.planejada>0?Math.min(plano.novas,Math.ceil(aj.planejada*TETO_ATRASO)):plano.novas;
  const cabe=(meta:number)=>repartir(meta).reduce((s,n)=>s+n,0);
  let cota=plano.novas,tetoAtivo=false;
  if(ate!==null){
    let min=0,max=tetoCota;
    while(min<max){
      const meio=Math.floor((min+max)/2);
      if(cabe(meio)>=fila.length) max=meio;
      else min=meio+1;
    }
    cota=min;
    tetoAtivo=tetoCota<plano.novas && cabe(tetoCota)<fila.length && cabe(plano.novas)>cabe(tetoCota);
  }
  const partes=repartir(cota);
  const livre=fila.filter(id=>!reservados.has(id));
  let cursor=0;
  const inicioPassada:Partial<Record<Passada,string>>={};
  for(const [i,d] of dias.entries()){
    const n=partes[i]-d.presas.length;
    d.novas=[...d.presas,...livre.slice(cursor,cursor+n)];cursor+=Math.max(0,n);
    for(const id of d.novas){
      const p=passadaDe.get(id)!;
      d.passada??=p;
      if(!reservados.has(id)) inicioPassada[p]??=d.data;
    }
    for(const id of [...d.revisar,...d.novas]){
      const tema=porId.get(id)!;
      d.temas.set(tema,(d.temas.get(tema)??0)+1);
    }
  }
  const agendadas=dias.reduce((s,d)=>s+d.novas.length,0);
  const domingo=somarDias(segunda,6);
  const semana=dias.filter(d=>d.data<=domingo);
  const metaNovas=novasSemana+semana.reduce((s,d)=>s+d.novas.length,0);
  const metaRev=revSemana+semana.reduce((s,d)=>s+d.revisar.length,0);
  // A meta de hoje como fica registrada: novas (depois do desconto do crédito) e o total do dia.
  const dia0=dias[0];
  const desconto=dia0 && !dia0.folga && !dia0.final?Math.min(saldo,Math.max(0,cota-dia0.creditoNovas)):0;
  // As novas da meta não contam as feitas antes para hoje (essas entram no total, como já feitas).
  const novasMeta=dia0?Math.min(Math.max(0,cota-dia0.creditoNovas-desconto),novasHoje+dia0.novas.length):0;
  const excedenteHoje=Math.max(0,novasHoje-novasMeta);
  const feitasHoje=usadas+creditoHoje.n;
  const metaHoje={total:dia0?feitasHoje-excedenteHoje+dia0.revisar.length+dia0.novas.length:0,novas:novasMeta,desconto};
  return {dias,hoje,segunda,domingo,ate,metaNovas,metaRev,novasSemana,revSemana,novasHoje,usadas,feitasHoje,
    grupos,porId,total:banco.length,pendentes:fila.length,fora:fila.length-agendadas,cota,
    capacidade,minutosQuestao,saldo,metaHoje,excedenteHoje,tetoAtivo,tetoCota,reservados,passadaDe,inicioPassada,
    passadaAtual:fila.length?passadaDe.get(fila[0])!:null,opcoes:op};
}
