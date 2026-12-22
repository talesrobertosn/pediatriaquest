import {tabularDialogo} from "../../componentes/usarFocoModal";
import {useLayoutEffect, useRef, useState, type ReactNode} from "react";
import {X} from "lucide-react";

/**
 * Folha que sobe no celular e janela no computador. Usa o <dialog> do navegador: o foco fica preso,
 * Esc fecha e o foco volta a quem abriu.
 */
export function Gaveta({titulo,aberto,aoFechar,children,rodape,estreita=false}:{
  titulo:string; aberto:boolean; aoFechar:()=>void; children:ReactNode; rodape?:ReactNode; estreita?:boolean;
}){
  const ref=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const d=ref.current;
    if(!d) return;
    d.showModal();
    // Fechar antes de desmontar devolve o foco ao controle que abriu a gaveta.
    return ()=>d.close();
  },[aberto]);
  if(!aberto) return null;
  return <dialog onKeyDown={tabularDialogo} ref={ref} className={"tn-gaveta"+(estreita?" tn-gaveta--estreita":"")} aria-label={titulo}
    onCancel={e=>{e.preventDefault();aoFechar()}}
    onClick={e=>{if(e.target===e.currentTarget) aoFechar()}}>
    <div className="tn-gaveta__folha">
      <div className="tn-gaveta__topo">
        <h2>{titulo}</h2>
        <button type="button" className="tn-gaveta__fechar" onClick={aoFechar} aria-label="Fechar"><X size={20}/></button>
      </div>
      <div className="tn-gaveta__corpo">{children}</div>
      {rodape && <div className="tn-gaveta__rodape">{rodape}</div>}
    </div>
  </dialog>;
}

/** Pede um nome curto (salvar ou renomear um filtro). */
export function PedirNome({titulo,texto,inicial,acao,aoConfirmar,aoFechar}:{
  titulo:string; texto?:string; inicial:string; acao:string; aoConfirmar:(nome:string)=>void; aoFechar:()=>void;
}){
  const [nome,nomear]=useState(inicial);
  return <Gaveta titulo={titulo} aberto aoFechar={aoFechar} estreita>
    <form className="tn-nome" onSubmit={e=>{e.preventDefault();if(nome.trim()) aoConfirmar(nome.trim())}}>
      {texto && <p className="tn-nota">{texto}</p>}
      <label htmlFor="tn-nome-campo">Nome do filtro</label>
      <input id="tn-nome-campo" className="tn-entrada" value={nome} maxLength={40} autoFocus autoComplete="off" onChange={e=>nomear(e.target.value)} onFocus={e=>e.currentTarget.select()}/>
      <div className="tn-nome__acoes">
        <button type="button" className="tn-fantasma" onClick={aoFechar}>Cancelar</button>
        <button type="submit" className="tn-botao" disabled={!nome.trim()}>{acao}</button>
      </div>
    </form>
  </Gaveta>;
}
