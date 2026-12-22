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

export type Publicado=Aviso&{id:string;fim:string|null};
export type Registro=Publicado&{criado:string;retirado:string|null};
const data=(v:unknown)=>typeof v==="string"&&Number.isFinite(Date.parse(v));
export function publicado(v:unknown):v is Publicado{
  const a=v as Publicado;
  return !!a&&typeof a.id==="string"&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(a.id)
    &&typeof a.tom==="string"&&(a.destino===null||typeof a.destino==="string")&&valido(a)&&(a.fim===null||data(a.fim));
}
export function historico(v:unknown):v is Registro[]{
  return Array.isArray(v)&&v.length<=50&&v.every(a=>publicado(a)&&"criado" in a&&data(a.criado)
    &&"retirado" in a&&(a.retirado===null||data(a.retirado)));
}
export function situacao(a:Registro,agora=Date.now()){
  if(a.fim&&Date.parse(a.fim)<=agora&&(!a.retirado||Date.parse(a.retirado)>=Date.parse(a.fim)))return "Expirado";
  return a.retirado?"Retirado":"No ar";
}
