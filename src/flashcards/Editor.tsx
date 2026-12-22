import {useState} from "react";
import {PortaoConta} from "../componentes/ConviteConta";
import {Janela} from "../treino/sessao/Leitura";
import {vigiarConta} from "../treino/historico";
import {usarSituacao,usarExigeConta} from "../treino/situacaoConta";
import {alterarPessoal,type Pessoal,type Texto} from "./pessoais";
import "./editor.css";

export function Editor({inicial,cartao,fechar}:{inicial:Texto;cartao?:Pessoal;fechar:()=>void}){
  const exige=usarExigeConta();
  const situacao=usarSituacao();
  const [vigente]=useState(()=>vigiarConta());
  const [texto,mudar]=useState(inicial);
  const excedeu=texto.assunto.length>200||texto.frente.length>20000||texto.verso.length>20000;
  const [erro,falhar]=useState(false);
  const [apagar,confirmar]=useState(false);
  if(exige)return <PortaoConta motivo="flashcards" fechar={fechar}/>;
  function salvar(){
    if(vigente() && alterarPessoal(cartao,apagar?null:texto))fechar();
    else falhar(true);
  }
  return <Janela titulo={apagar?"Apagar cartão?":cartao?"Editar cartão":"Criar cartão"} fechar={fechar}>
    <form className="fl-editor" onSubmit={e=>{e.preventDefault();salvar()}}>
      {apagar?<p>O cartão “{cartao?.frente}” vai sair da revisão. Você não poderá recuperá-lo.</p>:<>
        <label>Assunto<input required maxLength={200} value={texto.assunto} onChange={e=>mudar({...texto,assunto:e.target.value})}/></label>
        {(["frente","verso"] as const).map(lado=><label key={lado}>{lado==="frente"?"Frente":"Verso"}
          <textarea required rows={4} maxLength={20000} value={texto[lado]} onChange={e=>mudar({...texto,[lado]:e.target.value})}/>
        </label>)}
        <small>O texto fica neste navegador. Não inclua dados de pacientes.</small>
      </>}
      {excedeu&&!apagar&&<p role="alert">Encurte o texto. O assunto aceita até 200 caracteres e cada lado aceita até 20 mil.</p>}
      {erro&&<p role="alert">Não foi possível guardar. Confira a conta, o espaço disponível e se o cartão mudou em outra aba.</p>}
      <div className="ped-linha">
        <button className="ped-principal" type="submit" disabled={situacao==="conferindo" || (!apagar && (excedeu||!texto.assunto.trim()||!texto.frente.trim()||!texto.verso.trim()))}>{apagar?"Confirmar exclusão":"Guardar cartão"}</button>
        <button type="button" onClick={apagar?()=>confirmar(false):fechar}>Cancelar</button>
        {cartao&&!apagar&&<button type="button" onClick={()=>confirmar(true)}>Apagar</button>}
      </div>
    </form>
  </Janela>;
}

export function BotaoCartao({cartao,assunto="",frente=""}:{cartao?:Pessoal;assunto?:string;frente?:string}){
  const [aberto,abrir]=useState(false);
  return <>
    <button type="button" className={assunto?"ped-discreto":"fl-acao"} onClick={()=>abrir(true)}>{cartao?"Editar":assunto?"Criar cartão desta questão":"Criar cartão"}</button>
    {aberto&&<Editor inicial={cartao??{assunto,frente,verso:""}} cartao={cartao} fechar={()=>abrir(false)}/>}
  </>;
}
