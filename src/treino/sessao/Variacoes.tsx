import type {Questao} from "../tipos";

type Vinculo=Pick<Questao,"id"|"numero"|"baseadaEm">&{prova:Pick<Questao["prova"],"tipo"|"nome">};
const indices=new WeakMap<Vinculo[],Map<string,Vinculo[]>>();

// Cada simulada pode citar várias originais. Nunca inferir parentesco pelo assunto.
export function variacoes(acervo:Vinculo[],id:string){
  let indice=indices.get(acervo);
  if(!indice){
    indice=new Map();
    for(const q of acervo){
      if(q.prova.tipo!=="simulado")continue;
      for(const origem of new Set(q.baseadaEm)){
        const lista=indice.get(origem)??[];
        lista.push(q);
        indice.set(origem,lista);
      }
    }
    indices.set(acervo,indice);
  }
  return indice.get(id)??[];
}

export function Variacoes({acervo,id}:{acervo:Vinculo[];id:string}){
  const lista=variacoes(acervo,id);
  if(!lista.length)return null;
  return <details className="ped-apoio__referencias">
    <summary>Treinar variações desta questão · {lista.length}</summary>
    <ol>{lista.map(q=><li key={q.id}>
      <a href={"#/questao/"+encodeURIComponent(q.id)}>{q.prova.nome} · Questão {q.numero}</a>
    </li>)}</ol>
  </details>;
}
