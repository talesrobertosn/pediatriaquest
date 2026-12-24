/**
 * A conta da prévia do cronograma: ritmo vezes os dias de estudo. A última semana fica só para rever quando há três
 * semanas ou mais. As passadas dividem as semanas de questões novas em partes iguais, porque a divisão real depende do
 * histórico de cada pessoa.
 */
export type PassadaPrevia={n:1|2|3;de:number;ate:number};
export function contar(dias:number,ritmo:number,folgas:number){
  const ultima=Math.max(1,Math.ceil(dias/7)),reta=ultima>=3;
  const estudo=reta?ultima-1:ultima,diasNovas=reta?dias-7:dias;
  const total=Math.round(diasNovas*(7-folgas)/7)*ritmo;
  const partes=Math.min(3,estudo);
  const passadas=Array.from({length:partes},(_,i):PassadaPrevia=>({n:(i+1) as 1|2|3,de:Math.round(estudo*i/partes)+1,ate:Math.round(estudo*(i+1)/partes)}));
  return {total,passadas,reta,ultima};
}
/** Os nomes das passadas do cronograma (treino/plano/painel). O teste confere que continuam iguais. */
export const ROTULOS:Record<1|2|3,string>={1:"O que mais cai",2:"Aprofundar",3:"Fechar o banco"};
