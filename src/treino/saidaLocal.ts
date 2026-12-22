import type {SupabaseClient} from "@supabase/supabase-js";
import {chaveDados,ler,pertenceAConta,versaoConta,vigiarConta} from "./historico";
import {reciboDe,unirHistorico} from "./sincronia";
import type {Dados} from "./tipos";

type Copia=Dados&{versao:number;aplicativo:string};
export function coberto(local:Dados,remoto:Copia){
  if(!remoto||remoto.versao!==1||remoto.aplicativo!=="Ped Questões")return false;
  if(Object.keys(local).some(k=>!["historico","notas","favoritas"].includes(k)))return false;
  for(const d of [local,remoto]){
    if(!Array.isArray(d.historico)||!Array.isArray(d.favoritas)||!d.notas||
      typeof d.notas!=="object"||Array.isArray(d.notas))return false;
  }
  if(local.historico.some(t=>Object.keys(t).some(k=>!["id","modo","data","resposta","certa","segundos","confianca"].includes(k))))return false;
  const favoritas=new Set(remoto.favoritas);
  if(!local.favoritas.every(id=>typeof id==="string"&&favoritas.has(id)))return false;
  if(!Object.entries(local.notas).every(([id,nota])=>typeof nota==="string"&&Object.hasOwn(remoto.notas,id)&&remoto.notas[id]===nota))return false;
  // A união valida as tentativas e rejeita colisões com respostas divergentes.
  const unidas=unirHistorico(remoto.historico,local.historico);
  return unidas.length===new Set(remoto.historico.map(t=>t.id+"/"+t.data)).size;
}

export async function conferirSaida(cliente:SupabaseClient,usuario:string,dados:Dados){
  const chave=chaveDados,versao=versaoConta,vigente=vigiarConta(usuario);
  const original=localStorage.getItem(chave);
  if(!vigente()||!pertenceAConta(chave,usuario)||!original||original!==JSON.stringify(dados))return;
  const {data,error}=await cliente.from("ped_progresso").select("dados").eq("usuario",usuario).maybeSingle();
  if(error||!data||!vigente()||localStorage.getItem(chave)!==original||!coberto(dados,data.dados))return;
  return ()=>{
    // Executar só após SIGNED_OUT e sem um novo login ou uma edição em outra aba.
    try{
      if(!vigiarConta(null)()||versaoConta!==versao+1||!pertenceAConta(chave,usuario)||
        chaveDados===chave||localStorage.getItem(chave)!==original)return false;
      localStorage.removeItem(chave);
      localStorage.removeItem(reciboDe(usuario));
      localStorage.removeItem(chave.replace("ped:estudo:v1","ped:certeza-vista:v1"));
      // As notas dos comentários saem junto, menos quando alguma ainda não chegou à conta.
      const notas=chave.replace("ped:estudo:v1","ped:avaliacoes:v1");
      const guardadas=Object.values(ler<Record<string,{enviada?:boolean}>>(notas,{}));
      if(guardadas.every(a=>a?.enviada)) localStorage.removeItem(notas);
      return true;
    }catch{return false}
  };
}
