import {priorizar,type Estado} from "../desempenho/metricas";
import {edicoesTep} from "../desempenho/frequencia";

/**
 * Temas que mais caem no TEP: tudo aqui é contagem das objetivas do TEP que já têm
 * tema e subtema no acervo. Nada é previsão. O ranking muda sozinho quando a
 * classificação cresce.
 */
export type Edicao = ReturnType<typeof edicoesTep>[number];
/** Prioridade pela contagem, em quartos dentro da área: 4 = máxima, 1 = baixa. */
export type Nivel = 1|2|3|4;
export type Tendencia = "alta"|"queda"|null;
export type Assunto = {
  chave:string; nome:string; area:string; itens:Estado[]; n:number;
  /** Parte do assunto nas questões contadas, em %. */
  pct:number;
  /** Em quantas edições do recorte o assunto apareceu, e a mais recente. */
  presenca:number; ultimoAno:number;
  nivel:Nivel; tendencia:Tendencia;
  /** Lugar dentro da área (1 = o que mais cai). */
  lugar:number;
};
export type PontoEdicao = {ano:number; n:number; total:number; pct:number};
export type Area = {nome:string; itens:Estado[]; n:number; pct:number; assuntos:Assunto[]; porEdicao:PontoEdicao[]};
export type Ranking = {
  /** Questões que entram na conta e objetivas das mesmas edições que ficaram de fora. */
  base:number; objetivas:number; semClassificacao:number;
  /** Edições contadas, da mais antiga para a mais recente. */
  edicoes:Edicao[];
  areas:Area[]; assuntos:Assunto[];
};

export const PERIODOS = [["todas","Todas as edições"],["10","Últimas 10 edições"],["5","Últimas 5 edições"]] as const;
/** Edições do recorte: as N mais recentes que já têm temas, ou uma edição só. */
export function recortar(edicoes:Edicao[],periodo:string):Edicao[] {
  const comTemas=edicoes.filter(e=>e.contadas.length);
  if(periodo==="10"||periodo==="5") return comTemas.slice(0,Number(periodo));
  if(periodo==="todas") return comTemas;
  return comTemas.filter(e=>e.id===periodo);
}

const umaCasa=(n:number)=>Math.round(n*10)/10;
const RECENTES=5, MINIMO_ANTERIORES=3, MINIMO_QUESTOES=5;

/**
 * Em alta ou em queda: só com pelo menos cinco questões do assunto e oito edições no recorte.
 * Compara a fatia do assunto nas cinco edições mais recentes com a fatia nas anteriores.
 */
function tendencia(itens:Estado[],recentes:Set<number>,totalRecentes:number,totalAnteriores:number):Tendencia {
  if(itens.length<MINIMO_QUESTOES||!totalRecentes||!totalAnteriores) return null;
  const nR=itens.filter(e=>recentes.has(e.q.prova.ano)).length, nA=itens.length-nR;
  const r=nR/totalRecentes, a=nA/totalAnteriores;
  if(nR>=3&&r>=1.5*a) return "alta";
  if(nA>=6&&r<=0.5*a) return "queda";
  return null;
}

export function montarRanking(recorte:Edicao[]):Ranking {
  const edicoes=[...recorte].filter(e=>e.contadas.length).sort((a,b)=>a.ano-b.ano);
  const contadas=edicoes.flatMap(e=>e.contadas);
  const base=contadas.length;
  const objetivas=edicoes.reduce((s,e)=>s+e.itens.length,0);
  const anosRecentes=edicoes.slice(-RECENTES);
  const comparar=edicoes.length>=RECENTES+MINIMO_ANTERIORES;
  const recentes=new Set(anosRecentes.map(e=>e.ano));
  const totalRecentes=comparar?anosRecentes.reduce((s,e)=>s+e.contadas.length,0):0;
  const totalAnteriores=comparar?base-totalRecentes:0;

  const porArea=new Map<string,Map<string,Estado[]>>();
  for(const e of contadas){
    const area=porArea.get(e.q.tema)??new Map<string,Estado[]>();
    porArea.set(e.q.tema,area);
    area.set(e.q.subtema,[...(area.get(e.q.subtema)??[]),e]);
  }
  const areas:Area[]=[...porArea].map(([nome,subtemas])=>{
    const itens=[...subtemas.values()].flat();
    const ordenados=[...subtemas].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],"pt-BR"));
    let nivelAnterior:Nivel=4;
    const assuntos=ordenados.map(([sub,lista],i):Assunto=>{
      const anos=new Set(lista.map(e=>e.q.prova.ano));
      // Empate em questões fica no mesmo quarto do assunto de cima.
      const empate=i>0&&ordenados[i-1][1].length===lista.length;
      const nivel=empate?nivelAnterior:(4-Math.min(3,Math.floor(i*4/ordenados.length))) as Nivel;
      nivelAnterior=nivel;
      return {chave:nome+"\n"+sub,nome:sub,area:nome,itens:lista,n:lista.length,pct:umaCasa(100*lista.length/base),
        presenca:anos.size,ultimoAno:Math.max(...anos),nivel,lugar:i+1,
        tendencia:tendencia(lista,recentes,totalRecentes,totalAnteriores)};
    });
    const porEdicao=edicoes.map(ed=>{
      const n=ed.contadas.filter(e=>e.q.tema===nome).length;
      return {ano:ed.ano,n,total:ed.contadas.length,pct:umaCasa(100*n/ed.contadas.length)};
    });
    return {nome,itens,n:itens.length,pct:umaCasa(100*itens.length/base),assuntos,porEdicao};
  }).sort((a,b)=>b.n-a.n||a.nome.localeCompare(b.nome,"pt-BR"));
  const assuntos=areas.flatMap(a=>a.assuntos).sort((a,b)=>b.n-a.n||b.presenca-a.presenca||a.nome.localeCompare(b.nome,"pt-BR"));
  return {base,objetivas,semClassificacao:objetivas-base,edicoes,areas,assuntos};
}

export type Marca = {total:number; comentadas:number; feitas:number; corrigidas:number; certas:number; acerto:number|null};
/** O que a pessoa já fez num conjunto de questões. Acerto só com cinco ou mais corrigidas, pela última resposta. */
export function marca(itens:Estado[]):Marca {
  const feitas=itens.filter(e=>e.ultima).length;
  const corrigidas=itens.filter(e=>e.ultimaCorrigida);
  const certas=corrigidas.filter(e=>e.ultimaCorrigida?.certa).length;
  return {total:itens.length,comentadas:itens.filter(e=>e.q.comentada).length,feitas,corrigidas:corrigidas.length,certas,
    acerto:corrigidas.length>=5?Math.round(100*certas/corrigidas.length):null};
}

/**
 * Ordem de estudo: quanto o assunto cai, vezes o quanto a pessoa erra, vezes o quanto falta fazer.
 * Quem nunca fez conta como 50% de acerto.
 */
export function prioridade(a:Pick<Assunto,"pct"|"itens">,m:Marca):number {
  const erro=m.acerto===null?0.5:1-m.acerto/100;
  const falta=1-Math.min(1,m.feitas/Math.max(1,a.itens.length));
  return a.pct*(1+erro)*(1+falta);
}

export const QUESTOES_POR_TREINO=20;
/** Inéditas primeiro, depois os erros, depois o resto. */
export const paraTreinar=(itens:Estado[],soComentadas=false)=>
  priorizar(soComentadas?itens.filter(e=>e.q.comentada):itens).slice(0,QUESTOES_POR_TREINO);
