import {useState,type FormEvent} from "react";
import {contaDoEstudo} from "../treino/historico";
import {arrumarNome,gravarNome,nomePendente,pularNome} from "../treino/nome";
import {usarMeta,usarSituacao} from "../treino/situacaoConta";
import "./convite.css";

/**
 * Para quem já tem conta e nunca disse o nome (do Orto, src/componentes/CompletarPerfil.tsx, passo "nome"). Aparece na
 * inicial e na Minha página, nunca durante uma questão. Pular vale para sempre e em qualquer aparelho.
 */
export function PedirNome(){
  const ativa=usarSituacao()==="ativa";
  const meta=usarMeta();
  const usuario=contaDoEstudo();
  if(!ativa||!usuario)return null;
  return <Pedido key={usuario} usuario={usuario} meta={meta}/>;
}

const adiados=new Set<string>();

function Pedido({usuario,meta}:{usuario:string;meta:Record<string,unknown>}){
  const [nome,chamar]=useState("");
  const [sobrenome,completar]=useState("");
  const [estado,mudar]=useState<"livre"|"salvando"|"erro"|"fechado">("livre");
  if(estado==="fechado")return null;
  if(!nomePendente(usuario,meta)){
    if(meta.ped_formacao!=null||adiados.has(usuario))return null;
    return <section className="pedir-nome">
      <div><h2>Qual é seu objetivo de estudo?</h2>
        <p>Você pode informar sua etapa e a prova que está preparando.</p></div>
      <a className="botao" href="#/minha-pagina/perfil">Informar formação</a>
      <button className="botao" type="button" onClick={()=>{adiados.add(usuario);mudar("fechado")}}>Agora não</button>
    </section>;
  }
  async function salvar(e:FormEvent){
    e.preventDefault();
    if(estado==="salvando"||arrumarNome(nome).length<2) return;
    mudar("salvando");
    mudar(await gravarNome(nome,sobrenome)?"fechado":"erro");
  }
  return <section className="pedir-nome" aria-labelledby="pedir-nome-titulo">
    <div><h2 id="pedir-nome-titulo">Como podemos chamar você?</h2>
      <p>Seu nome aparece nas respostas do treino e identifica a sua conta para a equipe. Opcional: dá para pular.</p></div>
    <form onSubmit={e=>void salvar(e)}>
      <label>Nome<input name="given-name" autoComplete="given-name" required minLength={2} maxLength={40} value={nome} onChange={e=>chamar(e.target.value)}/></label>
      <label>Sobrenome<input name="family-name" autoComplete="family-name" maxLength={60} value={sobrenome} onChange={e=>completar(e.target.value)}/></label>
      <button className="botao principal" type="submit" disabled={estado==="salvando"||arrumarNome(nome).length<2}>{estado==="salvando"?"Salvando…":"Salvar"}</button>
      <button className="botao" type="button" disabled={estado==="salvando"} onClick={()=>{pularNome(usuario);mudar("fechado")}}>Pular</button>
    </form>
    {estado==="erro"&&<p role="alert">Não deu para salvar agora. Confira a conexão e tente de novo.</p>}
  </section>;
}
