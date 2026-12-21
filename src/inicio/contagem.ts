export function temasMaisCobrados(questoes:{prova:{id:string;tipo:string};tema:string;gabarito?:string|null}[]){
  const grupos=new Map<string,{nome:string;questoes:number;edicoes:Set<string>}>();
  let classificadas=0;
  const edicoes=new Set<string>();
  for(const q of questoes){
    if(!q.gabarito||q.prova.tipo!=="objetiva"||!q.prova.id.startsWith("tep-")||!q.tema||q.tema==="Sem classificação"||q.tema==="Outros temas") continue;
    classificadas++;edicoes.add(q.prova.id);
    const g=grupos.get(q.tema)??{nome:q.tema,questoes:0,edicoes:new Set<string>()};
    g.questoes++;g.edicoes.add(q.prova.id);
    grupos.set(q.tema,g);
  }
  const lista=[...grupos.values()].sort((a,b)=>b.questoes-a.questoes).map(g=>({nome:g.nome,questoes:g.questoes,edicoes:g.edicoes.size}));
  return {lista,classificadas,edicoes:edicoes.size};
}
