import {CATEGORIAS,type Categoria} from "../../supabase/functions/_shared/cartas-categorias";
import {contaPed} from "./imagens";

export {CATEGORIAS,type Categoria};
export type Preferencias=Record<Categoria,boolean>;
const lista=Object.keys(CATEGORIAS) as Categoria[];
export const ehCategoria=(v:unknown):v is Categoria=>lista.includes(v as Categoria);
/** Qualquer coisa fora do combinado vira nulo, e a tela não mostra o bloco. */
export const lerPreferencias=(v:unknown):Preferencias|null=>
  v&&typeof v==="object"&&lista.every(c=>typeof (v as Preferencias)[c]==="boolean")?Object.fromEntries(lista.map(c=>[c,(v as Preferencias)[c]])) as Preferencias:null;

async function cliente(){
  const conta=contaPed();
  if(!conta)throw Error("sem_servidor");
  return (await import("./PainelConta")).iniciar(conta.url,conta.chave);
}
/** Sem argumento, lê. Com argumento, muda só o que veio. Nulo quando o servidor ainda não tem as cartas. */
export async function preferenciasEmail(novas?:Partial<Preferencias>):Promise<Preferencias|null>{
  try{
    const {data,error}=await (await cliente()).rpc("ped_preferencias_email",novas?{novas}:{});
    return error?null:lerPreferencias(data);
  }catch{return null}
}
export type PedidoSair={u:string;c:Categoria;t:string};
/** O link assinado do fim da carta: "#/emails?u=…&c=…&t=…". */
export function lerPedidoSair(q:URLSearchParams):PedidoSair|"invalido"|null{
  const u=q.get("u"),c=q.get("c"),t=q.get("t");
  if(!u&&!t)return null;
  return u&&/^[0-9a-f-]{36}$/.test(u)&&ehCategoria(c)&&t&&/^[0-9a-f]{64}$/.test(t)?{u,c,t}:"invalido";
}
export async function sairDosEmails(p:PedidoSair,tudo:boolean):Promise<"ok"|"invalido"|"falha">{
  try{
    const {data,error}=await (await cliente()).functions.invoke("cartas",{body:{acao:"descadastrar",...p,tudo}});
    if(!error)return (data as {ok?:unknown}|null)?.ok===true?"ok":"falha";
    const r=(error as {context?:unknown}).context;
    return r instanceof Response&&r.status===400?"invalido":"falha";
  }catch{return "falha"}
}
