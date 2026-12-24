import type {SupabaseClient,User} from "@supabase/supabase-js";
import {limparRanking} from "./api";
import {escolherNome} from "../nome";

const chave="ped:ranking:google:inicio";
export function prepararGoogle(aceita:boolean){
  try{
    if(aceita)sessionStorage.setItem(chave,String(Date.now()));
    else sessionStorage.removeItem(chave);
  }catch{ /* Sem armazenamento, a escolha fica disponível na Minha página. */ }
}

export function novaPeloGoogle(u:User,quando:number){
  const criada=Date.parse(u.created_at);
  return u.app_metadata?.provider==="google"&&quando>0&&Date.now()-quando<1800000&&
    criada>=quando&&criada<=Date.now()+60000;
}

const tarefas=new Set<string>();
export async function iniciarRanking(c:SupabaseClient,u:User,ativa:()=>boolean){
  if(tarefas.has(u.id)||!ativa())return;
  let google=0;
  try{google=Number(sessionStorage.getItem(chave));sessionStorage.removeItem(chave)}catch{ /* opcional */ }
  const escolha=u.user_metadata?.ped_ranking_inicio;
  if(escolha!=="pendente"&&!(escolha===undefined&&novaPeloGoogle(u,google)))return;
  const nome=escolherNome(u.user_metadata??{},"").replaceAll("’","'");
  if(!nome)return;
  tarefas.add(u.id);
  try{
    const {data,error}=await c.rpc("ped_ranking",{periodo:"geral"});
    if(error||!ativa()||!data?.voce)return;
    // Consumir a escolha uma única vez. Sair pelo perfil nunca dispara nova inscrição.
    const salvo=await c.auth.updateUser({data:{ped_ranking_inicio:"processado"}});
    if(salvo.error||data.voce.apelido!==null||!ativa())return;
    for(let n=0;n<4&&ativa();n++){
      const apelido=n?nome+" "+(100+Math.floor(Math.random()*900)):nome;
      const r=await c.rpc("ped_ranking_participar",{participa:true,apelido});
      if(!r.error){limparRanking();window.dispatchEvent(new Event("ped:ranking"));return}
      if(r.error.code!=="23505")return;
    }
  }finally{tarefas.delete(u.id)}
}
