import {useEffect, useState} from "react";
import {createClient, type SupabaseClient} from "@supabase/supabase-js";

let cliente: SupabaseClient | undefined;
let entrada: Promise<boolean> | undefined;

function iniciar(url:string, chave:string) {
  cliente ??= createClient(url, chave, {auth:{
    flowType:"pkce", detectSessionInUrl:false, storageKey:"ped-auth-"+new URL(url).hostname
  }});
  const params = new URLSearchParams(location.search);
  if (params.get("ped_login")==="1") {
    const code = params.get("code");
    history.replaceState(null, "", location.pathname+"?equipe=1#/minha-pagina");
    entrada = code ? cliente.auth.exchangeCodeForSession(code).then(r=>!r.error,()=>false) : Promise.resolve(false);
  }
  return cliente;
}

export default function PainelConta({url,chave}:{url:string;chave:string}) {
  const [email, editar] = useState("");
  const [conta, identificar] = useState<string>();
  const [aviso, avisar] = useState("");
  const [ocupado, aguardar] = useState(false);
  useEffect(()=>{
    const {auth} = iniciar(url,chave);
    let ativo = true;
    const {data} = auth.onAuthStateChange((_,sessao)=>identificar(sessao?.user.email ?? ""));
    entrada?.then(ok=>{
      if (!ativo) return;
      entrada=undefined;
      avisar(ok?"Acesso confirmado.":"Link inválido ou expirado. Solicite outro neste navegador.");
    });
    return ()=>{ativo=false; data.subscription.unsubscribe()};
  },[url,chave]);

  async function acessar(){
    if (ocupado || !cliente) return;
    aguardar(true);
    avisar("");
    try {
      const {error} = conta
        ? await cliente.auth.signOut({scope:"local"})
        : await cliente.auth.signInWithOtp({email:email.trim(), options:{
          emailRedirectTo:location.origin+location.pathname+"?ped_login=1"
        }});
      if (error) throw error;
      editar("");
      avisar(conta?"Você saiu neste dispositivo.":"Se o e-mail pertencer à equipe, abra o link recebido neste navegador.");
    } catch {
      avisar(conta?"Não foi possível sair. Tente novamente.":"Não foi possível enviar o link. Confira o e-mail e tente novamente em alguns minutos.");
    } finally { aguardar(false) }
  }
  return <section className="mp-avanco mp-conta">
    <h2>Conta Ped Questões</h2>
    <p><strong>Teste exclusivo da equipe.</strong> O login para alunos ainda não está disponível. Você pode continuar estudando sem entrar.</p>
    <p>O histórico e as anotações continuam salvos apenas neste navegador, mesmo depois de sair.</p>
    {conta===undefined ? <p>Verificando acesso…</p> :
      <form onSubmit={e=>{e.preventDefault();void acessar()}}>
        {conta ? <strong>{conta}</strong> : <label>E-mail da equipe
          <input required type="email" autoComplete="email" value={email} onChange={e=>editar(e.target.value)}/>
        </label>}
        <button className="botao" disabled={ocupado}>{ocupado?"Aguarde…":conta?"Sair neste dispositivo":"Receber link de acesso"}</button>
      </form>}
    <p role="status">{aviso}</p>
  </section>;
}
