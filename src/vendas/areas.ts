import type {Prova} from "../treino/tipos";

export type AreaCobrada={nome:string;pct:number};
/**
 * A fatia de cada área nas objetivas do TEP com gabarito. Conta a classificação publicada sem baixar
 * as provas; um teste confere com a contagem completa da página de temas.
 */
export function areasCobradas(catalogo:Prova[],temas:Record<string,{tema:string;subtema?:string}>):AreaCobrada[]{
  const provas=new Set(catalogo.filter(p=>p.tipo==="objetiva"&&p.id.startsWith("tep-")&&p.corrigidas>0).map(p=>p.id));
  const n=new Map<string,number>();
  let total=0;
  for(const [id,{tema,subtema}] of Object.entries(temas)){
    if(!provas.has(id.split(":")[0])||!tema||tema==="Sem classificação"||!subtema||subtema==="Sem subtema") continue;
    n.set(tema,(n.get(tema)??0)+1);total++;
  }
  return [...n].map(([nome,v])=>({nome,pct:100*v/total})).sort((a,b)=>b.pct-a.pct||a.nome.localeCompare(b.nome,"pt-BR"));
}
