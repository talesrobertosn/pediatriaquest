import {refletirConta} from "../componentes/AcessoConta";
import {selecionarEstudo} from "./historico";
import {acompanharDesempenho} from "./sincronia";
import {useEffect, useState, useSyncExternalStore} from "react";
import {createClient, type SupabaseClient} from "@supabase/supabase-js";

let cliente: SupabaseClient | undefined;
let entrada: Promise<boolean> | undefined;

let avisoSync="";
const sinais=new EventTarget();
function avisarSync(texto:string){
  avisoSync=texto;
  sinais.dispatchEvent(new Event("change"));
}
function observar(cb:()=>void){
  sinais.addEventListener("change",cb);
  return ()=>sinais.removeEventListener("change",cb);
}

export function iniciar(url:string, chave:string) {
  const novo=!cliente;
  cliente ??= createClient(url, chave, {auth:{
    flowType:"pkce", detectSessionInUrl:false, storageKey:"ped-auth-"+new URL(url).hostname
  }});
  if(novo){
    const atual=cliente;
    let encerrar:(()=>void)|undefined;
    let token:string|undefined;
    let legado=false;
    try{legado=Boolean(localStorage.getItem("ped-auth-"+new URL(url).hostname))}catch{ /* sem histórico persistente */ }
    let primeira=true;
    atual.auth.onAuthStateChange((evento,sessao)=>{
      if(evento==="TOKEN_REFRESHED" && encerrar){token=sessao?.access_token;return}
      if(encerrar && token===sessao?.access_token)return;
      encerrar?.();
      encerrar=undefined;
      token=sessao?.access_token;
      const usuario=sessao?.user.id;
      const migrar=primeira && legado;
      primeira=false;
      selecionarEstudo(usuario??null,migrar);
      refletirConta(Boolean(usuario));
      if(!usuario){avisarSync("");return}
      avisarSync("Conferindo desempenho na conta…");
      encerrar=acompanharDesempenho(atual,usuario,copiaCompletaAtiva,avisarSync,()=>{
        encerrar?.();
        encerrar=undefined;
        selecionarEstudo(null);
        refletirConta(false);
        void atual.auth.signOut({scope:"local"}).finally(()=>{
          if(!encerrar){
            location.replace("#/conta/sessao-encerrada");
          }
        });
      });
    });
  }
  const params = new URLSearchParams(location.search);
  if (params.get("ped_login")==="1") {
    const code = params.get("code");
    history.replaceState(null, "", location.pathname+"#/minha-pagina");
    entrada = code ? cliente.auth.exchangeCodeForSession(code).then(r=>!r.error,()=>false) : Promise.resolve(false);
    void entrada.then(ok=>{if(!ok)location.replace("#/conta")});
  }
  return cliente;
}

import type {User} from "@supabase/supabase-js";
import type {ContaProps} from "./Conta";

import {Nuvem,copiaCompletaAtiva} from "./Nuvem";

export default function PainelConta({url,chave,...props}:ContaProps & {url:string;chave:string}) {
  const sincronizacao=useSyncExternalStore(observar,()=>avisoSync);
  const [conta, identificar] = useState<User|null>();
  const [aviso, avisar] = useState("");
  const [ocupado, aguardar] = useState(false);
  const [google, ativar] = useState(false);
  useEffect(()=>{
    const {auth} = iniciar(url,chave);

    let ativo = true;
    const abort = new AbortController();
    fetch(url+"/auth/v1/settings",{headers:{apikey:chave},signal:abort.signal})
      .then(r=>r.ok?r.json():null).then(s=>{if(ativo) ativar(s?.external?.google===true)}).catch(()=>{});
    const {data} = auth.onAuthStateChange((_,sessao)=>identificar(sessao?.user ?? null));
    entrada?.then(ok=>{
      if (!ativo) return;
      entrada=undefined;
      avisar(ok?"Acesso confirmado.":"Link inválido ou expirado. Solicite outro neste navegador.");
    });
    return ()=>{ativo=false;abort.abort();data.subscription.unsubscribe()};
  },[url,chave]);

  async function sair(){
    if (ocupado || !cliente) return;
    aguardar(true);
    try {
      const {error} = await cliente.auth.signOut({scope:"local"});
      if (error) throw error;
      avisar("Você saiu neste dispositivo.");
    } catch {
      avisar("Não foi possível sair. Tente novamente.");
    } finally { aguardar(false) }
  }

  return <section className="mp-avanco mp-conta" id="ped-login" tabIndex={-1}>
    <h2>Conta Ped Questões</h2>
    <p>{google?"Use o Google para entrar ou criar sua conta. ":""}Por enquanto, o envio de e-mails de confirmação e links de acesso está limitado à equipe.</p>
    <p>As cópias locais permanecem neste navegador mesmo depois de sair. Use um dispositivo pessoal.</p>
    <p role="status">{aviso}</p>
    {conta===undefined || !cliente ? <p>Verificando acesso…</p> : conta ? <>
      <div><strong>{conta.email}</strong><button className="botao" disabled={ocupado} onClick={sair}>Sair neste dispositivo</button></div>
      <p role="status">{sincronizacao}</p>
      <Nuvem key={conta.id} cliente={cliente} usuario={conta.id} {...props}/>
    </> : <a className="botao principal" href="#/conta">Entrar ou criar conta</a>}
  </section>;
}
