import {agrupar,priorizar,type Estado} from "./metricas";

export const ehTep=({q}:Estado)=>q.prova.tipo==="objetiva" && q.prova.id.startsWith("tep-");
export const rotulada=({q}:Estado)=>!!q.tema && q.tema!=="Sem classificação" && !!q.subtema && q.subtema!=="Sem subtema";
export function edicoesTep(itens:Estado[]) {
  return agrupar(itens.filter(ehTep),q=>q.prova.id).map(({nome,itens})=>({
    id:nome,ano:itens[0].q.prova.ano,itens,contadas:itens.filter(e=>rotulada(e)&&e.q.gabarito)
  })).sort((a,b)=>b.ano-a.ano);
}
type Edicoes=ReturnType<typeof edicoesTep>;
export function selecionarEdicoes(edicoes:Edicoes,filtro:string) {
  if(filtro==="tep") return edicoes;
  if(filtro==="5"||filtro==="10")return edicoes.filter(x=>x.contadas.length).slice(0,Number(filtro));
  return edicoes.filter(e=>e.id===filtro);
}

export function frequencia(edicoes:Edicoes,area:string,porArea:boolean) {
  const total=edicoes.flatMap(e=>e.contadas);
  const base=total.filter(e=>!area||e.q.tema===area);
  const grupos=agrupar(base,q=>porArea?q.tema:q.tema+"\n"+q.subtema).map(({nome:chave,itens})=>{
    const {tema,subtema}=itens[0].q;
    const anos=agrupar(itens,q=>String(q.prova.ano)).sort((a,b)=>Number(b.nome)-Number(a.nome));
    const respondidas=itens.filter(e=>e.ultimaCorrigida);
    const erros=respondidas.filter(e=>e.ultimaCorrigida?.certa===false);
    const novas=itens.filter(e=>!e.ultima);
    return {chave,nome:porArea?tema:subtema,tema,itens,anos,respondidas,erros,novas};
  });
  return {base,total,grupos};
}
export function paraTreino(g:ReturnType<typeof frequencia>["grupos"][number],modo:string) {
  return priorizar(modo==="erros"?g.erros:modo==="novas"?g.novas:g.itens).slice(0,10);
}
