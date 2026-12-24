import {prepararGoogle} from "./ranking/cadastro";
import {Animado} from "../componentes/Animado";
import {useEffect,useId,useRef,useState,type FormEvent} from "react";
import type {SupabaseClient} from "@supabase/supabase-js";
import {Eye,EyeOff,Mail,ArrowRight} from "lucide-react";
import {FormacaoConta} from "./FormacaoConta";
import {dadosFormacao} from "./formacao";
import {arrumarNome,primeiroNome} from "./nome";
import {ConfirmacaoGigi} from "./ConfirmacaoGigi";
import {aguardaConfirmacao,retornoDoEmail} from "./confirmarEmail";
import {contagemVisitante,treinoVisitante} from "./historico";
import {versaoTermos} from "../vendas/termos";
import "./acesso.css";

const modos={entrar:"Entrar",criar:"Criar conta",link:"Link mágico"};
type Modo=keyof typeof modos;
const mensagens:Record<string,string>={
  invalid_credentials:"Confira seu e-mail e sua senha ou solicite um link mágico.",
  email_not_confirmed:"Confirme o cadastro pelo e-mail ou solicite um link mágico.",
  weak_password:"Escolha uma senha mais longa, com letras, números e símbolos.",
  email_address_invalid:"Confira o endereço de e-mail.",
  user_already_exists:"Tente entrar com sua senha ou solicite um link mágico.",
  signup_disabled:"O cadastro não está disponível agora. Se já tiver uma conta, entre com sua senha.",
  email_provider_disabled:"O acesso por e-mail não está disponível agora.",
  provider_disabled:"O acesso pelo Google não está disponível agora.",
  over_email_send_rate_limit:"Aguarde um pouco antes de solicitar outro e-mail.",
  over_request_rate_limit:"Muitas tentativas. Aguarde alguns minutos e tente de novo."
};

export function Acesso({cliente,google,tentarGoogle,inicial="entrar"}:{cliente:SupabaseClient;google:boolean;tentarGoogle?:()=>void;inicial?:"entrar"|"criar"}){
  const id=useId();
  const [visitante]=useState(treinoVisitante);
  const [modo,mudar]=useState<Modo>(inicial);
  const [email,editar]=useState("");
  const [nome,chamar]=useState("");
  const [sobrenome,completar]=useState("");
  const [senha,definir]=useState("");
  const [repetida,repetir]=useState("");
  const [visivel,mostrar]=useState(false);
  const [ocupado,aguardar]=useState(false);
  const [erro,falhar]=useState("");
  const [aviso,avisar]=useState("");
  const [digitando,focar]=useState(false);
  const [pendente,confirmar]=useState(false);
  const campoEmail=useRef<HTMLInputElement>(null);
  const campoSenha=useRef<HTMLInputElement>(null);
  function fechar(acao:"corrigir"|"entrar"|"fechar"){
    confirmar(false);
    if(acao==="corrigir"){
      trocar("criar");location.replace("#/conta/criar");
      requestAnimationFrame(()=>campoEmail.current?.select());
    }else{
      avisar(acao==="entrar"?"":"Confira sua caixa de entrada e confirme o e-mail antes de entrar.");
      requestAnimationFrame(()=>campoSenha.current?.focus());
    }
  }
  const confirmacao=useRef<HTMLInputElement>(null);
  const [ranking,escolherRanking]=useState(true);
  const criar=modo==="criar";
  const link=modo==="link";
  function limpar(){
    definir("");repetir("");mostrar(false);
  }
  useEffect(()=>{
    mudar(inicial);limpar();falhar("");avisar("");
    if(inicial==="criar")confirmar(false);
  },[inicial]);
  function trocar(proximo:Modo){
    if(ocupado||modo===proximo)return;
    mudar(proximo);limpar();falhar("");avisar("");
  }
  async function enviar(peloGoogle=false,campos?:FormData){
    if(ocupado)return;
    falhar("");avisar("");
    if(!peloGoogle&&criar&&senha!==repetida){
      falhar("As senhas são diferentes. Digite a mesma senha nos dois campos.");
      confirmacao.current?.focus();
      return;
    }
    aguardar(true);
    const redirectTo=retornoDoEmail();
    const endereco=email.trim();
    try{
      const {auth}=cliente;
      if(peloGoogle)prepararGoogle(ranking);
      const resultado=peloGoogle
        ?await auth.signInWithOAuth({provider:"google",options:{redirectTo}})
        :link
          ?await auth.signInWithOtp({email:endereco,options:{emailRedirectTo:redirectTo,shouldCreateUser:false}})
          :criar
            ?await auth.signUp({email:endereco,password:senha,options:{emailRedirectTo:redirectTo,data:{ped_ranking_inicio:ranking?"pendente":"fora",termos_versao:versaoTermos,...(campos?{ped_formacao:dadosFormacao(campos)}:{}),nome:arrumarNome(nome),...(arrumarNome(sobrenome)?{sobrenome:arrumarNome(sobrenome)}:{})}}})
            :await auth.signInWithPassword({email:endereco,password:senha});
      if(resultado.error){
        const {code,status}=resultado.error;
        if(link&&["signup_disabled","user_not_found","otp_disabled"].includes(code??"")){
          avisar("Se esse e-mail estiver cadastrado, abra o link recebido neste mesmo navegador.");
        }else{
          falhar(mensagens[code??""]??(status===429?mensagens.over_request_rate_limit:"Não foi possível concluir o acesso. Tente novamente em instantes."));
        }
        return;
      }
      limpar();
      if(peloGoogle)avisar("Abrindo o Google…");
      else if(link)avisar("Se esse e-mail estiver cadastrado, abra o link recebido neste mesmo navegador. Confira também o spam.");
      else if(aguardaConfirmacao(criar,peloGoogle,resultado.data)){
        editar(endereco);mudar("entrar");confirmar(true);
        location.replace("#/conta");
      }
      else avisar("Acesso confirmado.");
    }catch{
      falhar("Não foi possível conectar. Confira sua conexão e tente novamente.");
    }finally{aguardar(false)}
  }
  function submeter(e:FormEvent<HTMLFormElement>){e.preventDefault();void enviar(false,criar?new FormData(e.currentTarget):undefined)}
  return <section className="ped-acesso" aria-labelledby={id+"-titulo"}>
    <div className="pa-boas-vindas">
      <h2 id={id+"-titulo"}>{criar?"Crie sua conta":link?"Receba um link de acesso":"Entre na sua conta"}</h2>
      <Animado compacto personagem={criar?"pepe":"tata"} acao={ocupado?"escuta":digitando?"pensa":"aceno"} quieto={pendente} tamanho="clamp(60px,9vw,82px)"/>
    </div>
    {visitante&&<p className="pa-visitante"><strong>Treino sem login neste navegador</strong><br/>
      {contagemVisitante(visitante)}<br/>Ao entrar, você decide se quer copiar esse treino em Minha página, na seção Dados e backup.</p>}
    <div className="pa-modos" role="group" aria-label="Como acessar">
      {(["entrar","criar"] as Modo[]).map(m=><button key={m} type="button" disabled={ocupado}
        aria-pressed={modo===m} onClick={()=>trocar(m)}>{modos[m]}</button>)}
    </div>
    {tentarGoogle&&<div>
      <p role="status">Não foi possível verificar o acesso pelo Google. Você ainda pode entrar com e-mail e senha.</p>
      <button type="button" className="botao" disabled={ocupado} onClick={tentarGoogle}>Verificar Google novamente</button>
    </div>}
    {(criar||google)&&<div className="pa-ranking">
      <label><input type="checkbox" checked={ranking} disabled={ocupado} onChange={e=>escolherRanking(e.target.checked)}/> Incluir minha nova conta no ranking</label>
      <p>Após 5 questões diferentes, a turma vê seu primeiro nome e o total. Se o nome já existir, acrescentamos um número. Visitantes veem iniciais e total. Você pode sair em Minha página.</p>
    </div>}
    {google&&<button className="botao pa-google" type="button" disabled={ocupado} onClick={()=>void enviar(true)}>Continuar com Google</button>}
    {google&&!link&&<p className="pa-ou">ou use seu e-mail</p>}
    {link&&<p>Entre sem senha com o e-mail da sua conta. Abra o link neste mesmo navegador.</p>}
    {criar&&<p>Para confirmar seu cadastro, abra o e-mail neste mesmo navegador.</p>}
    <form onFocus={e=>focar(e.target instanceof HTMLInputElement)} onBlur={()=>focar(false)} onSubmit={submeter} aria-busy={ocupado}>
      {criar&&<><label htmlFor={id+"-nome"}>Nome</label>
        <input id={id+"-nome"} name="given-name" type="text" required minLength={2} maxLength={40} pattern=".*\S.*\S.*" title="Escreva pelo menos duas letras"
          placeholder="Como podemos chamar você?" autoComplete="given-name" disabled={ocupado} value={nome} onChange={e=>chamar(e.target.value)}/>
        <label htmlFor={id+"-sobrenome"}>Sobrenome · opcional</label>
        <input id={id+"-sobrenome"} name="family-name" type="text" maxLength={60}
          autoComplete="family-name" disabled={ocupado} value={sobrenome} onChange={e=>completar(e.target.value)}/>
      </>}
      <details hidden={!criar}><summary>Formação e objetivo de estudo · opcional</summary>
        <FormacaoConta ocupado={!criar||ocupado}/>
      </details>
      <label htmlFor={id+"-email"}>E-mail</label>
      <input ref={campoEmail} id={id+"-email"} name="email" type="email" required autoComplete="username" autoCapitalize="none"
        spellCheck={false} disabled={ocupado} value={email} onChange={e=>editar(e.target.value)}/>
      {!link&&<>
        <label htmlFor={id+"-senha"}>Senha{criar?" · mínimo de 8 caracteres":""}</label>
        <div className="pa-senha">
          <input ref={campoSenha} key={modo} id={id+"-senha"} name="password" type={visivel?"text":"password"} required
            minLength={criar?8:undefined} autoComplete={criar?"new-password":"current-password"}
            disabled={ocupado} value={senha} onChange={e=>definir(e.target.value)}/>
          <button type="button" aria-label={visivel?"Ocultar senha":"Mostrar senha"} disabled={ocupado} onClick={()=>mostrar(!visivel)}>
            {visivel?<EyeOff size={19}/>:<Eye size={19}/>}
          </button>
        </div>
        {criar?<><label htmlFor={id+"-confirmar"}>Confirmar senha</label>
          <input ref={confirmacao} id={id+"-confirmar"} name="confirm-password" type={visivel?"text":"password"}
            required autoComplete="new-password" disabled={ocupado} value={repetida} onChange={e=>repetir(e.target.value)}/></>:
          <button type="button" className="pa-ajuda" disabled={ocupado} onClick={()=>trocar("link")}>Entrar sem senha</button>}
      </>}
      <button className="botao principal" type="submit" disabled={ocupado}>
        {ocupado?"Aguarde…":link?"Enviar link mágico":criar&&ranking?"Criar conta e participar do ranking":modos[modo]}{link?<Mail size={17}/>:<ArrowRight size={17}/>}
      </button>
    </form>
    {modo!=="entrar"&&<p>O envio de e-mails ainda está em teste com a equipe. {google&&"Para criar sua conta agora, use o Google."}</p>}
    {(criar||google)&&<p className="pa-termos">Ao criar a conta{google?", também pelo Google":""}, você concorda com os <a href="#/termos">Termos de uso</a> e a <a href="#/privacidade">Privacidade</a>.</p>}
    <p role="alert">{erro}</p><p role="status">{aviso}</p>
    {pendente&&<ConfirmacaoGigi cliente={cliente} nome={primeiroNome(nome)} email={email} fechar={fechar}/>}
  </section>;
}
