import {useEffect,useMemo,useState} from "react";
import {acervo} from "../treino/acervo";
import {chaveDados,chaveSessoes,gravar,ler,lerDados,registros,rodadas,type Rodada} from "../treino/historico";
import {calcular} from "../treino/conquistas/motor";
import {roteiro} from "../treino/plano/roteiro";
import {chaveRitmo,lerPlano,type Plano} from "../treino/ritmo";
import {idsRevisaoHoje} from "../estado/planoRevisao";
import {dominada} from "../estado/revisao";
import {META_STREAK_DIARIA} from "../estado/streak";
import {escolherQuestaoDoDia} from "../estado/questaoDoDia";
import {chaveDoDia,diaDaSemana,inicioDaChave,msAteAmanha,somarDias} from "../util/dia";
import type {Estado} from "../treino/sessao/motor";
import type {Dados,Modo,Prova,Questao} from "../treino/tipos";

/*
 * Dados da página inicial. Tudo sai do acervo publicado e do que está guardado neste navegador:
 * nenhum número é digitado aqui.
 */

const base=import.meta.env.BASE_URL;
const SEM_TEMA="Sem classificação";

/** Já estudou neste navegador? Decide entre a vitrine do visitante e o painel do dia. */
export function temHistorico():boolean{
  const dados=lerDados();
  if(Array.isArray(dados.historico)&&dados.historico.length>0) return true;
  const salvas=rodadas();
  return Array.isArray(salvas)&&salvas.length>0;
}

/** O acervo inteiro (o mesmo pedido da área de estudo). Para o visitante, só depois que a página assenta. */
export function usarAcervo(agora:boolean){
  const [questoes,definir]=useState<Questao[]|null>(null);
  const [erro,falhar]=useState(false);
  useEffect(()=>{
    let ativo=true;
    const buscar=()=>acervo().then(q=>{if(ativo)definir(q)},()=>{if(ativo)falhar(true)});
    if(agora){buscar();return ()=>{ativo=false}}
    const espera=window.setTimeout(buscar,1400);
    return ()=>{ativo=false;clearTimeout(espera)};
  },[agora]);
  return {questoes,erro};
}

let pedidoCatalogo:Promise<Prova[]>|undefined;
function catalogo(){
  return pedidoCatalogo??=fetch(base+"provas/catalogo.json").then(r=>{if(!r.ok)throw Error();return r.json() as Promise<Prova[]>})
    .catch(e=>{pedidoCatalogo=undefined;throw e});
}
/** O catálogo de cadernos é pequeno: serve para os números e a lista de provas sem esperar o acervo. */
export function usarCatalogo(){
  const [provas,definir]=useState<Prova[]|null>(null);
  useEffect(()=>{let ativo=true;catalogo().then(p=>{if(ativo)definir(p)},()=>{});return ()=>{ativo=false}},[]);
  return provas;
}

export function numerosDoAcervo(provas:Prova[]){
  const objetivasTep=provas.filter(p=>p.tipo==="objetiva"&&p.id.startsWith("tep-"));
  const anos=objetivasTep.map(p=>p.ano);
  const grupos=new Map<string,number>();
  for(const p of provas){
    const nome=p.id.startsWith("tep-")||p.id.startsWith("discursiva-")?(p.tipo==="discursiva"?"TEP discursivas":"TEP objetivas"):p.nome.split(" · ")[0];
    grupos.set(nome,(grupos.get(nome)??0)+1);
  }
  return {
    questoes:provas.reduce((s,p)=>s+p.total,0),cadernos:provas.length,
    edicoesTep:objetivasTep.length,de:Math.min(...anos),ate:Math.max(...anos),
    grupos:[...grupos.entries()].map(([nome,cadernos])=>({nome,cadernos})),
  };
}

function semente(texto:string){
  let h=2166136261;
  for(let i=0;i<texto.length;i++){h^=texto.charCodeAt(i);h=Math.imul(h,16777619)}
  return h>>>0;
}

export type Amostra={prova:Prova;numero:number;enunciado:string;alternativas:string[];gabarito:string};
type Bruta={numero:number;enunciado?:string;alternativas?:string[];gabarito?:string|null;imagem?:string};
/**
 * A questão de amostra do visitante: uma objetiva real do TEP, com o gabarito da banca, curta e sem imagem.
 * Muda a cada dia. Baixa só o catálogo e um caderno, para aparecer logo.
 */
export async function amostraDoDia(dia=chaveDoDia()):Promise<Amostra>{
  const provas=(await catalogo()).filter(p=>p.tipo==="objetiva"&&p.id.startsWith("tep-")&&p.ano<=2019&&p.corrigidas===p.total);
  if(!provas.length) throw Error("sem cadernos");
  const s=semente("amostra:"+dia);
  for(let i=0;i<provas.length;i++){
    const prova=provas[(s+i)%provas.length];
    const itens:Bruta[]=await fetch(base+"provas/"+prova.id+".json").then(r=>{if(!r.ok)throw Error();return r.json()});
    const boas=itens.filter(q=>q.gabarito&&/^[A-E]$/.test(q.gabarito)&&!q.imagem&&q.enunciado&&q.alternativas&&q.alternativas.length>=4&&
      q.alternativas.every(a=>a.trim())&&q.enunciado.length>=120&&q.enunciado.length+q.alternativas.join("").length<=560);
    if(boas.length){
      const q=boas[s%boas.length];
      return {prova,numero:q.numero,enunciado:q.enunciado!,alternativas:q.alternativas!,gabarito:q.gabarito!};
    }
  }
  throw Error("sem amostra");
}

/** Abre uma sessão nova, como a área de estudo faz (src/paginas/Treinar.tsx). */
export function iniciarSessao(questoes:Questao[],ids:string[],modo:Modo="treino"):boolean{
  const mapa=new Map(questoes.map(q=>[q.id,q]));
  const unicos=[...new Set(ids)].filter(i=>mapa.has(i));
  if(!unicos.length) return false;
  const chave=crypto.randomUUID();
  const primeira=mapa.get(unicos[0])!;
  const titulo=unicos.every(i=>mapa.get(i)?.prova.id===primeira.prova.id)?primeira.prova.nome:"Provas variadas";
  const lista=[{chave,ids:unicos,modo,inicio:Date.now(),titulo},...rodadas()];
  if(!gravar(chaveSessoes,lista.slice(0,30))) return false;
  for(const antiga of lista.slice(30)) localStorage.removeItem("ped-sessao:"+antiga.chave);
  location.hash="#/sessao/"+chave;
  return true;
}

export const destinoDaRodada=(r:Rodada)=>r.chave.startsWith("prova-")?"#/treinar/"+r.chave.slice(6):"#/sessao/"+r.chave;

/** As sessões guardadas neste navegador e a que ficou pela metade (a mesma regra da Minha página). */
function sessoesLocais(questoes:Questao[]){
  const ids=new Set(questoes.map(q=>q.id));
  const provas=new Map<string,Rodada>();
  for(const {id,prova} of questoes){
    if(!provas.has(prova.id)) provas.set(prova.id,{chave:"prova-"+prova.id,inicio:0,modo:"treino",titulo:prova.nome,ids:[]});
    provas.get(prova.id)!.ids.push(id);
  }
  const salvas=rodadas();
  const sessoes=(Array.isArray(salvas)?salvas:[]).filter(r=>r&&Array.isArray(r.ids)&&r.ids.length&&r.ids.every(id=>ids.has(id)));
  const abrir=(rodada:Rodada)=>({rodada,estado:ler<Estado|null>("ped-sessao:"+rodada.chave,null)});
  const historico=sessoes.map(abrir);
  const valida=({estado:e,rodada:r}:{estado:Estado|null;rodada:Rodada})=>!!e&&!!e.itens&&e.assinatura===r.modo+":"+r.ids.join("|");
  const pendente=[...historico,...Array.from(provas.values(),abrir)]
    .filter(s=>valida(s)&&!s.estado!.fim&&s.rodada.ids[s.estado!.pos])
    .sort((a,b)=>b.estado!.inicio-a.estado!.inicio)[0];
  return {historico,pendente,valida};
}

export type EstadoDia="feito"|"hoje-feito"|"hoje"|"parcial"|"perdido"|"futuro";
export const LEGENDA_DIA:Record<EstadoDia,string>={
  feito:"meta da sequência feita","hoje-feito":"hoje, meta feita",hoje:"hoje, em andamento",
  parcial:"estudou, mas abaixo da meta",perdido:"sem estudo",futuro:"ainda vai chegar",
};

/** Tudo o que o painel do dia mostra, calculado de uma vez. */
export function resumoDoAluno(questoes:Questao[],dados:Dados,agora:number){
  const plano:Plano=lerPlano();
  const planoPersonalizado=Array.isArray(ler<Plano|null>(chaveRitmo,null)?.folgas);
  const {historico,pendente,valida}=sessoesLocais(questoes);
  const r=registros(dados);
  const rot=roteiro(questoes,dados,plano,agora);
  const album=calcular(dados,questoes,historico,agora,planoPersonalizado);
  const porId=new Map(questoes.map(q=>[q.id,q]));
  const revisarHoje=[...idsRevisaoHoje(r,plano,agora)].filter(id=>porId.has(id));
  const hoje=chaveDoDia(agora);

  // Sete dias corridos: quantas respostas e quantos acertos em cada um.
  const semana=Array.from({length:7},(_,i)=>({chave:somarDias(hoje,i-6),hoje:i===6,total:0,corrigidas:0,acertos:0}));
  const porChave=new Map(semana.map(d=>[d.chave,d]));
  const inicioJanela=inicioDaChave(semana[0].chave);
  const respostasPorDia=new Map<string,number>();
  for(const t of dados.historico){
    if(t.data>agora||!t.resposta?.trim()) continue;
    const chave=chaveDoDia(t.data);
    respostasPorDia.set(chave,(respostasPorDia.get(chave)??0)+1);
    if(t.data<inicioJanela) continue;
    const dia=porChave.get(chave);
    if(!dia) continue;
    dia.total++;
    if(t.certa!==null){dia.corrigidas++;if(t.certa)dia.acertos++}
  }
  const totalSemana=semana.reduce((s,d)=>s+d.total,0);
  const corrigidasSemana=semana.reduce((s,d)=>s+d.corrigidas,0);
  const acertosSemana=semana.reduce((s,d)=>s+d.acertos,0);

  // A semana do calendário, de segunda a domingo, para a trilha da sequência.
  const segunda=somarDias(hoje,-((diaDaSemana(hoje)+6)%7));
  const trilha=Array.from({length:7},(_,i)=>{
    const chave=somarDias(segunda,i);
    const total=respostasPorDia.get(chave)??0;
    const estado:EstadoDia=chave===hoje?(total>=META_STREAK_DIARIA?"hoje-feito":"hoje"):chave>hoje?"futuro":
      total>=META_STREAK_DIARIA?"feito":total>0?"parcial":"perdido";
    return {chave,total,estado,inicial:["S","T","Q","Q","S","S","D"][i]};
  });

  // Por tema: quanto do acervo classificado já foi visto e como foi o acerto.
  const temas=new Map<string,{nome:string;total:number;vistas:number;acertos:number;tentativas:number;fila:string[];todas:string[]}>();
  for(const q of questoes){
    if(!q.tema||q.tema===SEM_TEMA||q.prova.tipo!=="objetiva"||!q.gabarito) continue;
    const t=temas.get(q.tema)??{nome:q.tema,total:0,vistas:0,acertos:0,tentativas:0,fila:[],todas:[]};
    t.total++;t.todas.push(q.id);
    const reg=r[q.id];
    if(reg){t.vistas++;t.acertos+=reg.acertos??0;t.tentativas+=(reg.acertos??0)+(reg.erros??0)}
    else t.fila.push(q.id);
    temas.set(q.tema,t);
  }
  const listaTemas=[...temas.values()].sort((a,b)=>b.total-a.total);
  const fragil=listaTemas.filter(t=>t.tentativas>=2).sort((a,b)=>a.acertos/a.tentativas-b.acertos/b.tentativas)[0]??null;

  const dia=rot.dias[0];
  const lote=dia?[...dia.revisar,...dia.novas]:[];
  const novas=rot.dias.flatMap(d=>d.novas).slice(0,10);
  const quaseLa=album.emblemas.filter(e=>!e.ganhou&&e.valor>0).sort((a,b)=>b.valor/b.meta-a.valor/a.meta).slice(0,3);
  const sessoes=historico.filter(valida).slice(0,3).map(({rodada,estado})=>({rodada,fim:!!estado!.fim,
    respondidas:rodada.ids.filter(id=>estado!.itens[id]?.valor?.trim()).length}));
  const respondidas=Object.keys(r).length;
  return {
    plano,planoPersonalizado,rot,dia,lote,novas,pendente,revisarHoje,
    sequencia:album.sequencia,marco:album.marco,emblemas:album.emblemas,quaseLa,
    semana,totalSemana,acertoSemana:corrigidasSemana?Math.round(acertosSemana/corrigidasSemana*100):null,
    diasAtivos:semana.filter(d=>d.total>0).length,maximo:Math.max(1,...semana.map(d=>d.total)),
    trilha,listaTemas,fragil,sessoes,respondidas,
    dominadas:Object.values(r).filter(x=>dominada(x)).length,
    primeira:dados.historico.find(t=>t.data>0)?.data??null,
    diaria:escolherQuestaoDoDia(questoes,hoje),
  };
}
export type Resumo=ReturnType<typeof resumoDoAluno>;

/** O relógio da página: vira à meia-noite de São Paulo e relê o armazenamento quando a aba volta. */
export function usarEstudo(){
  const [agora,atualizar]=useState(Date.now);
  const [dados,reler]=useState(lerDados);
  useEffect(()=>{
    const recarregar=()=>{atualizar(Date.now());reler(lerDados())};
    const virada=window.setTimeout(recarregar,msAteAmanha(agora)+100);
    const guardado=(e:StorageEvent)=>{if(!e.key||e.key===chaveDados||e.key===chaveSessoes||e.key===chaveRitmo)recarregar()};
    window.addEventListener("storage",guardado);
    window.addEventListener("focus",recarregar);
    return ()=>{clearTimeout(virada);window.removeEventListener("storage",guardado);window.removeEventListener("focus",recarregar)};
  },[agora]);
  return {agora,dados};
}

export function usarResumo(questoes:Questao[]|null,dados:Dados,agora:number){
  return useMemo(()=>questoes?resumoDoAluno(questoes,dados,agora):null,[questoes,dados,agora]);
}

/** O que o TEP mais cobra: temas das objetivas classificadas, com quantas questões e em quantas edições. */
export function temasMaisCobrados(questoes:Questao[]){
  const grupos=new Map<string,{nome:string;questoes:number;edicoes:Set<string>}>();
  let classificadas=0;
  const edicoes=new Set<string>();
  for(const q of questoes){
    if(q.prova.tipo!=="objetiva"||!q.prova.id.startsWith("tep-")||!q.tema||q.tema===SEM_TEMA||q.tema==="Outros temas") continue;
    classificadas++;edicoes.add(q.prova.id);
    const g=grupos.get(q.tema)??{nome:q.tema,questoes:0,edicoes:new Set<string>()};
    g.questoes++;g.edicoes.add(q.prova.id);
    grupos.set(q.tema,g);
  }
  const lista=[...grupos.values()].sort((a,b)=>b.questoes-a.questoes).map(g=>({nome:g.nome,questoes:g.questoes,edicoes:g.edicoes.size}));
  return {lista,classificadas,edicoes:edicoes.size};
}

export type ResumoBiblioteca={id:string;titulo:string;area:string;minutos:number};
let pedidoBiblioteca:Promise<ResumoBiblioteca[]>|undefined;
/** Os resumos publicados (título, área e tempo de leitura). O texto não fica na memória da página inicial. */
export function biblioteca(){
  return pedidoBiblioteca??=fetch(base+"biblioteca-tep.json").then(r=>{if(!r.ok)throw Error();return r.json()})
    .then((lista:{id:string;titulo:string;area:string;texto:string}[])=>lista.map(l=>({id:l.id,titulo:l.titulo,area:l.area,
      minutos:Math.ceil(l.texto.split(/\s+/).length/200)})))
    .catch(e=>{pedidoBiblioteca=undefined;throw e});
}
