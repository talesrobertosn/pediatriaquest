import type {FichaLivro} from "./modelo";
import {indiceDeResumos} from "../treino/temas/areas";

type Ficha=Pick<FichaLivro,"id"|"titulo"|"subtemas"|"questoes"|"ligacoes">&{aprofundamento?:Pick<FichaLivro,"id"|"questoes"|"ligacoes">};
type Questao={id:string;subtema:string};

/** O resumo de uma doença só é publicado com `subtemas: []`: ele não responde por nenhum assunto do acervo. */
export const ehDeDoenca=(l:Pick<FichaLivro,"subtemas">)=>l.subtemas?.length===0;

function montarIndice<T extends Ficha>(livros:T[]){
  const doenca=new Map<string,T>(),largo=new Map<string,T>(),longo=new Map<string,NonNullable<T["aprofundamento"]>>(),citado=new Map<string,T>(),assunto=new Map<string,T>();
  const guardar=<V,>(mapa:Map<string,V>,chaves:string[]|undefined,valor:V)=>{for(const c of chaves??[])if(!mapa.has(c))mapa.set(c,valor)};
  for(const l of livros){
    guardar(ehDeDoenca(l)?doenca:largo,l.ligacoes?.flatMap(x=>x.questoes),l);
    const a=l.aprofundamento;
    if(a)guardar(longo,[...(a.ligacoes??[]).flatMap(x=>x.questoes),...(a.questoes??[])],a as NonNullable<T["aprofundamento"]>);
    guardar(citado,l.questoes,l);
    guardar(assunto,l.subtemas,l);
  }
  const porId=new Map(livros.map(l=>[l.id,l])),porTitulo=indiceDeResumos(livros);
  return (q:Questao)=>{
    const daDoenca=doenca.get(q.id);
    const doAssunto=()=>assunto.get(q.subtema)??porId.get(porTitulo(q.subtema)?.id??"");
    // Sem resumo de doença, a ordem de sempre: o que explica, o longo, o que cita e o do assunto.
    if(!daDoenca)return {principal:largo.get(q.id)??longo.get(q.id)??citado.get(q.id)??doAssunto(),largo:undefined};
    const outro=largo.get(q.id)??doAssunto();
    return {principal:daDoenca,largo:outro===daDoenca?undefined:outro};
  };
}

const prontos=new WeakMap<object,unknown>();
/**
 * O resumo de cada questão, a mesma escolha na sessão, no resultado e na revisão. Como no Orto
 * (scripts/biblioteca/gerar.mjs e src/biblioteca/EstudarAssunto.tsx), quem decide é o dado publicado e o mais
 * específico vem primeiro: o da doença que explica a questão; `largo` é o do assunto, que continua à mão.
 */
export function resumosDaQuestao<T extends Ficha>(livros:T[],q:Questao){
  let achar=prontos.get(livros) as ReturnType<typeof montarIndice<T>>|undefined;
  if(!achar)prontos.set(livros,achar=montarIndice(livros));
  return achar(q);
}
export const resumoDaQuestao=<T extends Ficha>(livros:T[],q:Questao)=>resumosDaQuestao(livros,q).principal;
