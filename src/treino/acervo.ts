import type {Prova,Questao} from "./tipos";
type Classificacao = Pick<Questao,"area"|"tema"|"subtema">;
type Banco = {provas:Prova[]; temas:Record<string,Classificacao>; itens:Questao[][]};
let carregando:Promise<Questao[]>|undefined;
export function acervo(){
  return carregando ??= fetch(import.meta.env.BASE_URL+"treino.json",{cache:"no-cache"})
    .then(async r=>{
      if(!r.ok) throw Error();
      const {provas,temas,itens}:Banco=await r.json();
      return provas.flatMap((prova,n)=>itens[n].map(item=>{
        const id=prova.id+":"+item.numero;
        const categoria=temas[id] ?? {area:"Pediatria",tema:"Sem classificação",subtema:"Sem subtema"};
        return {...item,...categoria,id,prova};
      }));
    }).catch(e=>{carregando=undefined;throw e});
}
