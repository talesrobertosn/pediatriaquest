export const destinos={
  "#/treinar":"Treinar","#/resumos":"Resumos","#/cronograma":"Cronograma",
  "#/desempenho":"Desempenho","#/minha-pagina":"Minha página","#/temas":"Temas que mais caem"
};
export const tons={info:"Informação",destaque:"Novidade",alerta:"Atenção"};
export const prazos={"1":"1 dia","3":"3 dias","7":"7 dias","30":"30 dias","sem":"Até retirar"};
export type Aviso={texto:string;tom:keyof typeof tons;destino:keyof typeof destinos|null;rotulo:string|null};
export type Rascunho=Aviso&{duracao:keyof typeof prazos};
export const vazio:Rascunho={texto:"",tom:"destaque",destino:null,rotulo:null,duracao:"7"};
const simples=(s:unknown,max:number,min=1)=>typeof s==="string"&&s.trim().length>=min&&s.length<=max&&!/[\u0000-\u001f\u007f]/.test(s);
export function valido(a:Aviso){
  return simples(a.texto,240,3)&&Object.hasOwn(tons,a.tom)&&
    (a.destino===null?a.rotulo===null:Object.hasOwn(destinos,a.destino)&&simples(a.rotulo,40));
}
export function preparar(a:Rascunho){
  if(!valido(a)||!Object.hasOwn(prazos,a.duracao))throw Error("Confira os campos do aviso.");
  return {mensagem:a.texto.trim(),cor:a.tom,link:a.destino,legenda:a.rotulo?.trim()??null,
    dias:a.duracao==="sem"?null:Number(a.duracao)};
}
