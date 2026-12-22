import type {RegistroQuestao} from "../../estado/revisao";
import type {Questao} from "../tipos";

export type Erro={q:Questao;registro:RegistroQuestao;erros:number;aberto:boolean;
  /** Errou marcando "tenho certeza": o conceito está errado, não só esquecido. */
  comCerteza:boolean};

/** Tudo o que a pessoa já errou, na ordem do acervo (do Orto, src/paginas/CadernoErros.tsx). */
export function levantarErros(questoes:Questao[],registros:Record<string,RegistroQuestao>):Erro[]{
  const lista:Erro[]=[];
  for(const q of questoes){
    const r=registros[q.id];
    if(!r) continue;
    const erros=r.erros??(r.c===false?1:0);
    if(!erros&&r.c!==false) continue;
    const ultimo=[...(r.historico??[])].reverse().find(h=>h.correta===false);
    lista.push({q,registro:r,erros:Math.max(erros,1),aberto:r.c===false,comCerteza:(r.c===false?r.confianca:ultimo?.confianca)==="seguro"});
  }
  return lista;
}
/** Os assuntos que se repetem nos erros em aberto: dois ou mais, até cinco. */
export function focosDosErros(abertos:Erro[]){
  const mapa=new Map<string,{tema:string;subtema:string;n:number}>();
  for(const {q} of abertos){
    if(!q.subtema||/^sem /i.test(q.subtema)) continue;
    const chave=q.tema+"/"+q.subtema, f=mapa.get(chave)??{tema:q.tema,subtema:q.subtema,n:0};
    f.n++; mapa.set(chave,f);
  }
  return [...mapa].map(([caminho,f])=>({caminho,...f})).filter(f=>f.n>=2).sort((a,b)=>b.n-a.n||a.subtema.localeCompare(b.subtema,"pt-BR")).slice(0,5);
}
export type SituacaoFavorita="nova"|"acertou"|"errou";
export const situacaoDe=(r?:RegistroQuestao):SituacaoFavorita=>r?.c==null?"nova":r.c?"acertou":"errou";
