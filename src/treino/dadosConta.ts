import type {SupabaseClient} from "@supabase/supabase-js";
import {chaveDados,pertenceAConta,vigiarConta} from "./historico";
import {exportarRitmo} from "./backupRitmo";
import {validarMeta} from "./desempenho/semana";
import type {Dados} from "./tipos";

function estudo(dados:Dados & {ritmo?:unknown}){
  return {respostas:dados.historico,anotacoes:dados.notas,favoritas:dados.favoritas,metas:{cronograma:dados.ritmo??null}};
}

export async function meusDados(cliente:SupabaseClient,usuario:string){
  const vigente=vigiarConta(usuario);
  if(!vigente()||!pertenceAConta(chaveDados,usuario))throw Error();
  const {data,error}=await cliente.from("ped_progresso").select("dados").eq("usuario",usuario).maybeSingle();
  if(error||!vigente())throw Error();
  const local=JSON.parse(localStorage.getItem(chaveDados)??'{"historico":[],"notas":{},"favoritas":[]}');
  const semanal=validarMeta(JSON.parse(localStorage.getItem("ped:ritmo:semana:"+chaveDados)??"null"));
  return {
    exportadoEm:new Date().toISOString(),
    navegador:{...estudo(local),metas:{semanal,cronograma:exportarRitmo()??null}},
    conta:data?estudo(data.dados):null
  };
}

export async function excluirConta(cliente:SupabaseClient,usuario:string,confirmacao:string){
  if(confirmacao!=="EXCLUIR"||!vigiarConta(usuario)())throw Error();
  const {data,error}=await cliente.rpc("ped_excluir_minha_conta",{conta_exibida:usuario,confirmacao});
  if(error?.code==="PGRST202"||error?.code==="42883")return "indisponivel";
  if(error||data!==true)throw Error();
  return "excluida";
}
