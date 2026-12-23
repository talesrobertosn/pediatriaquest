import {useEffect,useState,type FormEvent} from "react";
import type {SupabaseClient,User} from "@supabase/supabase-js";
import {iniciar} from "./PainelConta";
import {contaPed} from "./imagens";
import {guardarVoltar} from "./passagem";
import {FormacaoConta} from "./FormacaoConta";
import {dadosFormacao,formacao} from "./formacao";
import {arrumarNome} from "./nome";
import {vigiarConta} from "./historico";
import {excluirConta,meusDados} from "./dadosConta";
import "../paginas/institucional.css";

const config=contaPed();
export default function MinhaConta(){
  const [usuario,identificar]=useState<User|null>();
  const [fim,concluir]=useState("");
  const [cliente]=useState(()=>config&&iniciar(config.url,config.chave));
  useEffect(()=>{
    if(!cliente)return;
    const {data}=cliente.auth.onAuthStateChange((_,sessao)=>identificar(sessao?.user??null));
    return ()=>data.subscription.unsubscribe();
  },[cliente]);
  return <article className="pagina estreita institucional">
    <h1>Minha conta</h1>
    {fim?<p role="status">{fim}</p>:!cliente?<p>Acesso à conta indisponível neste ambiente.</p>:
      usuario===undefined?<p role="status">Verificando acesso…</p>:usuario?
        <Ajustes key={usuario.id} usuario={usuario} cliente={cliente} concluir={concluir}/>:
        <section><p>Entre para alterar seu nome e sua senha, baixar seus dados ou excluir sua conta.</p>
          <a className="botao principal" href="#/conta" onClick={()=>guardarVoltar({rota:"/minha-conta"})}>Entrar</a></section>}
  </article>;
}

type Acao="formacao"|"nome"|"senha"|"dados"|"excluir";
function Ajustes({usuario,cliente,concluir}:{usuario:User;cliente:SupabaseClient;concluir:(texto:string)=>void}){
  const [ocupado,aguardar]=useState<Acao>();
  const [aviso,avisar]=useState<{acao:Acao;texto:string;erro?:boolean}>();
  const [confirmacao,confirmar]=useState("");
  const status=(acao:Acao)=>ocupado===acao?<p role="status">Aguarde…</p>:aviso?.acao===acao?
    <p role={aviso.erro?"alert":"status"}>{aviso.texto} {aviso.erro&&<a href="#/contato">Contato</a>}</p>:null;
  const enviar=(acao:Acao)=>async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();
    if(ocupado)return;
    const form=e.currentTarget;
    const dados=new FormData(form);
    const campo=(nome:string)=>String(dados.get(nome)??"");
    const vigente=vigiarConta(usuario.id);
    const falha=(texto:string)=>avisar({acao,texto,erro:true});
    aguardar(acao);
    try{
      if(!vigente())throw Error();
      if(acao==="nome"){
        const nome=arrumarNome(campo("nome")),sobrenome=arrumarNome(campo("sobrenome"));
        if(nome.length<2)return falha("Digite seu nome com pelo menos duas letras.");
        const {error}=await cliente.auth.updateUser({data:{nome,sobrenome}});
        if(error)throw error;
        avisar({acao,texto:"Nome atualizado."});
      }else if(acao==="formacao"){
        const {error}=await cliente.auth.updateUser({data:{ped_formacao:dadosFormacao(dados)}});
        if(error||!vigente())throw Error();
        avisar({acao,texto:"Perfil de estudo salvo na conta."});
      }else if(acao==="senha"){
        const senha=campo("senha");
        if(senha!==campo("repetir"))return falha("As senhas são diferentes.");
        const {error}=await cliente.auth.updateUser({password:senha});
        if(error)return falha("Não foi possível trocar a senha. Entre novamente e escolha uma senha nova e forte.");
        form.reset();
        avisar({acao,texto:"Senha atualizada."});
      }else if(acao==="dados"){
        const copia=await meusDados(cliente,usuario.id,dados.has("compartilhados"));
        if(!vigente())throw Error();
        const link=document.createElement("a");
        link.href=URL.createObjectURL(new Blob([JSON.stringify({...copia,formacao:formacao(usuario.user_metadata.ped_formacao)},null,2)],{type:"application/json"}));
        link.download="ped-meus-dados-"+copia.exportadoEm.slice(0,10)+".json";
        link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),2000);
        avisar({acao,texto:"Arquivo preparado. Guarde a cópia em um local seguro."});
      }else{
        const resultado=await excluirConta(cliente,usuario.id,confirmacao);
        if(resultado==="indisponivel")return falha("A exclusão automática ainda não está disponível. Peça a exclusão pelo canal de contato.");
        if(!vigente())return;
        const saiu=await cliente.auth.signOut({scope:"local"}).then(r=>!r.error,()=>false);
        concluir("Conta excluída. "+(saiu?"Os dados locais podem permanecer neste navegador.":"Não foi possível encerrar a sessão local. Limpe os dados do site neste navegador."));
      }
    }catch{
      falha(acao==="excluir"?"Não foi possível confirmar a exclusão. Confira sua conta ou fale conosco.":"Não foi possível concluir. Confira a conexão e entre novamente.");
    }finally{aguardar(undefined)}
  };
  const meta=usuario.user_metadata;
  return <>
    <p className="lide">{usuario.email}</p>
    <p><a href="#/minha-pagina">Minha página</a> · <a href="#/minha-pagina/dados">Backup e saída da conta</a></p>
    <form className="institucional-bloco" onSubmit={enviar("nome")}>
      <h2>Nome na conta</h2>
      <div className="institucional-par">
        <label>Nome<input name="nome" defaultValue={meta.nome??meta.given_name} autoComplete="given-name" required minLength={2} maxLength={40}/></label>
        <label>Sobrenome<input name="sobrenome" defaultValue={meta.sobrenome??meta.family_name} autoComplete="family-name" maxLength={60}/></label>
      </div>
      <button className="botao principal" disabled={!!ocupado}>Salvar nome</button>{status("nome")}
    </form>
    <form className="institucional-bloco" onSubmit={enviar("formacao")}>
      <h2>Formação e objetivo</h2>
      <p>Essas informações ficam na sua conta. Deixe em branco o que preferir retirar.</p>
      <FormacaoConta valor={meta.ped_formacao} ocupado={!!ocupado}/>
      <button className="botao principal" disabled={!!ocupado}>Salvar perfil de estudo</button>{status("formacao")}
    </form>
    <form className="institucional-bloco" onSubmit={enviar("senha")}>
      <h2>Trocar senha</h2>
      <p>Use pelo menos 8 caracteres.</p>
      <div className="institucional-par">
        <label>Nova senha<input type="password" autoComplete="new-password" name="senha" required minLength={8}/></label>
        <label>Repita a senha<input type="password" autoComplete="new-password" name="repetir" required minLength={8}/></label>
      </div>
      <button className="botao principal" disabled={!!ocupado}>Salvar senha</button>{status("senha")}
    </form>
    <form className="institucional-bloco" onSubmit={enviar("dados")}>
      <h2>Meus dados</h2>
      <p>O arquivo JSON separa os dados deste navegador dos salvos na conta. Inclui respostas, anotações, favoritas, metas, formação, progresso dos flashcards e cartões pessoais deste aparelho.</p>
      <p>O perfil e as conquistas já enviados à conta entram automaticamente.</p>
      <label><input type="checkbox" name="compartilhados" disabled={!!ocupado} style={{display:"inline-block",verticalAlign:"middle",width:20,height:20,minHeight:0,margin:"0 6px 0 0"}}/> Incluir também a ficha, as conquistas e o cronograma locais. Marque apenas se esses dados compartilhados no navegador forem seus.</label>
      <button className="botao principal" disabled={!!ocupado}>Baixar meus dados</button>{status("dados")}
    </form>
    <form className="institucional-bloco" onSubmit={enviar("excluir")}>
      <h2>Excluir conta</h2>
      <p>A exclusão apaga a conta e o progresso na nuvem de forma definitiva. Baixe seus dados antes. Cópias locais podem permanecer nos seus aparelhos.</p>
      <label>Digite EXCLUIR para confirmar<input autoComplete="off" required value={confirmacao} onChange={e=>confirmar(e.target.value)}/></label>
      <button className="botao excluir" disabled={!!ocupado||confirmacao!=="EXCLUIR"}>Excluir minha conta</button>{status("excluir")}
    </form>
  </>;
}
