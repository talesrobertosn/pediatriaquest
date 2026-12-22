import type {SupabaseClient} from "@supabase/supabase-js";
import {chaveDados,gravar,lerDados} from "./historico";
import type {Dados,Tentativa} from "./tipos";

const tabela="ped_progresso";
const vazio:Dados={historico:[],notas:{},favoritas:[]};

function conferir(t:Tentativa){
  if(!t || typeof t.id!=="string" || !t.id || !Number.isSafeInteger(t.data) || t.data<1 ||
    !["treino","simulado"].includes(t.modo) || typeof t.resposta!=="string" || !t.resposta.trim() ||
    !(t.certa===null||typeof t.certa==="boolean") || !Number.isFinite(t.segundos) || t.segundos<0 ||
    (t.confianca!==undefined && !["seguro","duvida","chute"].includes(t.confianca)))throw Error("Resposta inválida");
  const {id,data,modo,resposta,certa,segundos,confianca}=t;
  return {id,data,modo,resposta,certa,segundos,confianca};
}

export function unirHistorico(conta:Tentativa[],local:Tentativa[]){
  const unicas=new Map<string,Tentativa>();
  for(const item of [...conta,...local]){
    const t=conferir(item);
    const chave=t.id+"/"+t.data;
    const anterior=unicas.get(chave);
    if(anterior && JSON.stringify(anterior)!==JSON.stringify(t))throw Error("Respostas divergentes");
    unicas.set(chave,t);
  }
  return [...unicas.values()].sort((a,b)=>a.data-b.data || a.id.localeCompare(b.id));
}

// A versão impede sobrescrever uma cópia manual ou uma atualização de outra aba.
export async function sincronizar(cliente:SupabaseClient,usuario:string,ativa:()=>boolean){
  const chave=chaveDados;
  for(let tentativa=0;tentativa<3 && ativa() && chaveDados===chave;tentativa++){
    const {data,error}=await cliente.from(tabela).select("versao,dados").eq("usuario",usuario).maybeSingle();
    if(error)throw error;
    if(!ativa() || chaveDados!==chave)return;
    const remoto=data?.dados ?? {...vazio,aplicativo:"Ped Questões",versao:1};
    if(remoto.aplicativo!=="Ped Questões" || remoto.versao!==1 || !Array.isArray(remoto.historico))
      throw Error("Versão incompatível");
    const local=lerDados();
    const historico=unirHistorico(remoto.historico,local.historico);
    if(historico.length!==local.historico.length){
      if(!gravar(chave,{...local,historico}))throw Error("Sem espaço");
      window.dispatchEvent(new StorageEvent("storage",{key:chave}));
    }
    if(historico.length===remoto.historico.length)return;
    const valores={versao:crypto.randomUUID(),dados:{...remoto,historico,exportadoEm:new Date().toISOString()}};
    const operacao=data
      ?cliente.from(tabela).update(valores).eq("usuario",usuario).eq("versao",data.versao)
      :cliente.from(tabela).insert({usuario,...valores});
    const retorno=await operacao.select("versao").maybeSingle();
    if(retorno.error && retorno.error.code!=="23505")throw retorno.error;
    if(retorno.data?.versao===valores.versao)return;
  }
  if(ativa())throw Error("O histórico mudou");
}

export function acompanharDesempenho(cliente:SupabaseClient, usuario:string, completa:()=>boolean,
  status:(texto:string)=>void, expirar:()=>void){
  let ativo=true, ocupado=false, pendente=true, registrar=true;
  let temporizador=0, alterouDurante=false;
  const ativa=()=>ativo && !completa();
  async function verificar(){
    if(!ativo || ocupado)return;
    ocupado=true;
    alterouDurante=false;
    try {
      const {data,error}=await cliente.rpc("ped_sessao_atual",{registrar});
      if(!ativo)return;
      if(error || typeof data!=="boolean")throw Error();
      if(!data){expirar();return}
      registrar=false;
      if(pendente && ativa()){
        pendente=false;
        await sincronizar(cliente,usuario,ativa);
        if(ativo && !pendente)status("Desempenho sincronizado com a conta.");
      }
    }catch{
      pendente=true;
      if(ativo)status("Sincronização pendente. Mantenha o histórico neste aparelho até reconectar.");
    }finally{
      ocupado=false;
      if(ativo){
        window.clearTimeout(temporizador);
        temporizador=window.setTimeout(verificar,alterouDurante?100:pendente&&!registrar&&!completa()?5000:20000);
      }
    }
  }
  function alteracao(e:Event){
    const {antes,dados}=(e as CustomEvent<{antes:Dados;dados:Dados}>).detail;
    if(antes.historico===dados.historico)return;
    pendente=true;
    alterouDurante=ocupado;
    if(!completa())status("Salvando desempenho…");
    void verificar();
  }
  function retomar(){if(!document.hidden){pendente=true;void verificar()}}
  window.addEventListener("ped:alteracao",alteracao);
  window.addEventListener("online",retomar);
  window.addEventListener("focus",retomar);
  document.addEventListener("visibilitychange",retomar);
  temporizador=window.setTimeout(verificar,0);
  return ()=>{
    ativo=false;
    window.clearTimeout(temporizador);
    window.removeEventListener("ped:alteracao",alteracao);
    window.removeEventListener("online",retomar);
    window.removeEventListener("focus",retomar);
    document.removeEventListener("visibilitychange",retomar);
  };
}
