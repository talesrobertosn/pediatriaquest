import type {Questao} from "../tipos";
import type {RegistroQuestao} from "../../estado/revisao";
import {chaveDoDia,inicioDaChave} from "../../util/dia";

/** Erros de outros dias para refazer ao fim da sessão (do Orto, src/dados/errosPosSessao.ts). */
export const INTENSIDADES_ERROS=[
  {id:"leve",nome:"Leve",proporcao:.10,teto:5},
  {id:"moderada",nome:"Moderada",proporcao:.25,teto:12},
  {id:"agressiva",nome:"Agressiva",proporcao:.50,teto:25}
] as const;
export type ErroParaRefazer={id:string;area:string;assunto:string;dia:string;peso:number};

/** Quanto o assunto aparece nas objetivas do TEP do acervo: 0, 1 (quatro ou mais) ou 2 (dez ou mais). */
function focos(questoes:Questao[]){
  const n=new Map<string,number>();
  for(const q of questoes) if(q.prova.tipo==="objetiva") n.set(q.tema+"/"+q.subtema,1+(n.get(q.tema+"/"+q.subtema)??0));
  return (q:Questao)=>{const v=n.get(q.tema+"/"+q.subtema)??0;return v>=10?2:v>=4?1:0};
}
export function errosAnteriores(questoes:Questao[],registros:Record<string,RegistroQuestao>,excluir:ReadonlySet<string>,agora=Date.now()):ErroParaRefazer[]{
  const hoje=inicioDaChave(chaveDoDia(agora)),foco=focos(questoes);
  return questoes.flatMap(q=>{
    const r=registros[q.id];
    if(excluir.has(q.id)||r?.c!==false||!Number.isFinite(r.q)||r.q>=hoje) return [];
    const peso=1+foco(q)+Math.max(0,Math.min(3,(r.erros??1)-1))+Number((r.confianca??"seguro")==="seguro");
    return [{id:q.id,area:q.tema,assunto:q.subtema||q.tema,dia:chaveDoDia(r.q),peso}];
  });
}
export const tamanhosRevisao=(total:number)=>INTENSIDADES_ERROS.map(n=>({...n,quantidade:Math.min(total,n.teto,Math.ceil(total*n.proporcao))}));

/** Cada sorteio favorece os erros prioritários e alterna assunto, área e data quando há variedade. */
export function sortearErrosAnteriores(erros:readonly ErroParaRefazer[],quantidade:number,aleatorio=Math.random):string[]{
  let restantes=[...new Map(erros.map(e=>[e.id,e])).values()];
  const ids:string[]=[];
  let anterior:ErroParaRefazer|undefined;
  while(ids.length<quantidade&&restantes.length){
    const outros=restantes.filter(e=>e.assunto!==anterior?.assunto);
    const opcoes=outros.length?outros:restantes;
    const pesos=opcoes.map(e=>e.peso*(e.area!==anterior?.area?2:1)*(e.dia!==anterior?.dia?1.5:1));
    let sorte=aleatorio()*pesos.reduce((a,b)=>a+b,0);
    const i=pesos.findIndex(p=>(sorte-=p)<0);
    const escolhida=opcoes[i<0?opcoes.length-1:i];
    restantes=restantes.filter(e=>e.id!==escolhida.id);
    anterior=escolhida;
    ids.push(escolhida.id);
  }
  return ids;
}
