import {refletirConta} from "../componentes/AcessoConta";
import {conferirSaida} from "./saidaLocal";
import {TreinoVisitante} from "./TreinoVisitante";
import {selecionarEstudo} from "./historico";
import {acompanharDesempenho,saldoHistorico} from "./sincronia";
import {useEffect, useMemo, useState, useSyncExternalStore} from "react";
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
  const [versao, atualizar] = useState(0);
  useEffect(()=>{
    const conferir=()=>atualizar(n=>n+1);
    window.addEventListener("ped:confirmacao",conferir);
    window.addEventListener("storage",conferir);
    return ()=>{
      window.removeEventListener("ped:confirmacao",conferir);
      window.removeEventListener("storage",conferir);
    };
  },[]);
  const saldo=useMemo(()=>conta && saldoHistorico(conta.id,props.dados.historico),
    [conta,props.dados.historico,versao,sincronizacao]);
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

  const [autorizada,autorizar]=useState<string>();
  async function sair(remover=false){
    if (ocupado || !cliente || !conta || (remover&&autorizada!==conta.id)) return;
    aguardar(true);autorizar(undefined);
    try {
      let limpar:(()=>boolean)|undefined;
      if(remover){
        avisar("Conferindo respostas, notas e favoritas na nuvem…");
        limpar=await conferirSaida(cliente,conta.id,props.dados).catch(()=>undefined);
        if(!limpar){
          avisar("Não foi possível confirmar todos os dados na nuvem. Você continua na conta. Confira Progresso na nuvem ou saia mantendo a cópia local.");
          return;
        }
      }
      const {error} = await cliente.auth.signOut({scope:"local"});
      if (error) throw error;
      avisar(!limpar?"Você saiu neste dispositivo.":limpar()
        ?"Você saiu. A cópia local das respostas, notas e favoritas desta conta foi removida."
        :"Você saiu, mas não foi possível confirmar a remoção local. Confira os dados neste aparelho.");
    } catch {
      avisar("Não foi possível sair. Tente novamente.");
    } finally { aguardar(false) }
  }

  return <section className="mp-avanco mp-conta" id="ped-login" tabIndex={-1}>
    <h2>Conta Ped Questões</h2>
    <p>{google?"Use o Google para entrar ou criar sua conta. ":""}Por enquanto, o envio de e-mails de confirmação e links de acesso está limitado à equipe.</p>
    <p>A saída comum mantém a cópia local neste navegador. Prefira um dispositivo pessoal.</p>
    <p role="status">{aviso}</p>
    {conta===undefined || !cliente ? <p>Verificando acesso…</p> : conta ? <>
      <div><strong>{conta.email}</strong><button className="botao" disabled={ocupado} onClick={()=>void sair()}>Sair neste dispositivo</button></div>
      {!!(props.dados.historico.length||props.dados.favoritas.length||Object.keys(props.dados.notas).length)&&
        <details key={conta.id} className="pa-visitante" onToggle={e=>{if(!e.currentTarget.open)autorizar(undefined)}}>
          <summary>Sair e remover a cópia de treino deste aparelho</summary>
          <p>Vamos conferir na nuvem todas as respostas, notas e favoritas desta conta antes de remover a cópia local. Ao voltar, use Progresso na nuvem para recuperar notas e favoritas.</p>
          <p>O treino sem login, as sessões, o perfil, as leituras e outros dados deste navegador permanecem aqui.</p>
          <label><input type="checkbox" disabled={ocupado} checked={autorizada===conta.id}
            onChange={e=>autorizar(e.target.checked?conta.id:undefined)}/> Quero remover apenas a cópia local confirmada na nuvem.</label>
          <button type="button" className="botao" disabled={ocupado||autorizada!==conta.id}
            onClick={()=>void sair(true)}>Conferir, sair e remover</button>
        </details>}
      {!copiaCompletaAtiva() && <p role="status">{sincronizacao}</p>}
      {saldo && <div className="ped-saldo">
        <strong>{saldo.pendentes===0?"Nenhuma resposta aguardando confirmação":
          saldo.pendentes===1?"1 resposta aguardando confirmação":saldo.pendentes+" respostas aguardando confirmação"}</strong>
        <p>{saldo.em ? "Última confirmação da conta neste aparelho em "+new Date(saldo.em).toLocaleString("pt-BR")+"."
          : "Ainda sem confirmação do histórico neste aparelho."}</p>
        {saldo.pendentes>0 && !copiaCompletaAtiva() && <button type="button" className="botao"
          onClick={()=>window.dispatchEvent(new Event("ped:conferir-conta"))}>Tentar sincronizar agora</button>}
      </div>}
      <TreinoVisitante key={conta.id+"-visitante"} usuario={conta.id} {...props}/>
      <Nuvem key={conta.id} cliente={cliente} usuario={conta.id} {...props}/>
    </> : <a className="botao principal" href="#/conta">Entrar ou criar conta</a>}
  </section>;
}
