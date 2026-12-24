import {useEffect,useId,useRef,useState} from "react";
import type {SupabaseClient} from "@supabase/supabase-js";
import {X} from "lucide-react";
import {caixaDeEntrada,retornoDoEmail} from "./confirmarEmail";
import gigi from "../arte/turma/aceno-gigi.webp";

type Props={cliente:SupabaseClient;nome:string;email:string;fechar:(acao:"entrar"|"corrigir"|"fechar")=>void};

export function ConfirmacaoGigi({cliente,nome,email,fechar}:Props){
  const id=useId(),caixa=useRef<HTMLDialogElement>(null);
  const [espera,contar]=useState(60);
  const [enviando,enviar]=useState(false);
  const [aviso,avisar]=useState("");
  const atalho=caixaDeEntrada(email);
  useEffect(()=>{
    const modal=caixa.current!;
    const anterior=document.body.style.overflow;
    modal.showModal();
    document.body.style.overflow="hidden";
    modal.querySelector<HTMLElement>(".principal")?.focus({preventScroll:true});
    return ()=>{modal.close();document.body.style.overflow=anterior};
  },[]);
  useEffect(()=>{
    if(!espera)return;
    const t=window.setTimeout(()=>contar(n=>n-1),1000);
    return ()=>window.clearTimeout(t);
  },[espera]);
  async function reenviar(){
    if(espera||enviando)return;
    enviar(true);avisar("");
    try{
      const {error}=await cliente.auth.resend({type:"signup",email,options:{emailRedirectTo:retornoDoEmail()}});
      if(error)throw error;
      avisar("Confira sua caixa de entrada e use o link mais recente.");
    }catch{
      avisar("Não consegui reenviar agora. Aguarde um minuto e tente de novo.");
    }finally{contar(60);enviar(false)}
  }
  return <dialog className="pa-carta" ref={caixa} aria-labelledby={id} aria-describedby={id+"-passo"}
    onCancel={e=>{e.preventDefault();fechar("fechar")}}>
    <button type="button" className="pa-fechar" aria-label="Fechar" onClick={()=>fechar("fechar")}><X aria-hidden="true"/></button>
    <div className="pa-recado">
      <img src={gigi} width="560" height="560" alt="" decoding="async" {...{fetchpriority:"high"}}/>
      <div><strong>Recado da Gigi</strong><h2 id={id}>{nome?nome+", falta":"Falta"} confirmar seu e-mail!</h2></div>
    </div>
    <p id={id+"-passo"}>Procure a mensagem do <strong>Ped Questões</strong> em <strong className="pa-destino">{email}</strong> e abra o link neste mesmo navegador para liberar sua conta.</p>
    {atalho&&<a className="botao principal" href={atalho.url} target="_blank" rel="noopener noreferrer">Abrir o {atalho.nome}</a>}
    <p className="pa-dica">Não encontrou? Confira também as pastas de spam, promoções e lixo eletrônico.</p>
    {aviso&&<p role="status">{aviso}</p>}
    <div className="pa-opcoes">
      <button type="button" className={"botao"+(atalho?"":" principal")} onClick={()=>fechar("entrar")}>Já confirmei</button>
      <button type="button" className="botao" disabled={enviando||espera>0} onClick={()=>void reenviar()}>
        {enviando?"Enviando…":espera?"Reenviar ("+espera+"s)":"Reenviar e-mail"}
      </button>
    </div>
    <button type="button" className="pa-corrigir" onClick={()=>fechar("corrigir")}>Digitei o e-mail errado</button>
  </dialog>;
}
