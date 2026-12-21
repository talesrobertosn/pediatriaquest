import {refletirConta} from "../componentes/AcessoConta";
import {useEffect, useState} from "react";
import {createClient, type SupabaseClient} from "@supabase/supabase-js";

let cliente: SupabaseClient | undefined;
let entrada: Promise<boolean> | undefined;

export function iniciar(url:string, chave:string) {
  const novo=!cliente;
  cliente ??= createClient(url, chave, {auth:{
    flowType:"pkce", detectSessionInUrl:false, storageKey:"ped-auth-"+new URL(url).hostname
  }});
  if(novo) cliente.auth.onAuthStateChange((_,sessao)=>{
    refletirConta(Boolean(sessao?.user));
  });
  const params = new URLSearchParams(location.search);
  if (params.get("ped_login")==="1") {
    const code = params.get("code");
    history.replaceState(null, "", location.pathname+"#/minha-pagina/dados");
    entrada = code ? cliente.auth.exchangeCodeForSession(code).then(r=>!r.error,()=>false) : Promise.resolve(false);
    // Depois de entrar, a pessoa cai no início do site, na caderneta, não na seção de backup.
    void entrada.then(()=>{ if(location.hash==="#/minha-pagina/dados") location.replace("#/minha-pagina"); });
  }
  return cliente;
}

import type {User} from "@supabase/supabase-js";
import type {ContaProps} from "./Conta";

import {Nuvem} from "./Nuvem";

export default function PainelConta({url,chave,...props}:ContaProps & {url:string;chave:string}) {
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
      <Nuvem key={conta.id} cliente={cliente} usuario={conta.id} {...props}/>
    </> : <a className="botao principal" href="#/conta">Entrar ou criar conta</a>}
  </section>;
}
