import {useEffect,useId,useRef,useState,type ReactNode} from "react";

type Pedido={titulo:string;texto:ReactNode;sim:string;fazer:()=>Promise<unknown>|unknown};
/** Toda ação que muda o site ou apaga algo passa por aqui. O foco começa em "Voltar". */
export function usarConfirmacao():[(p:Pedido)=>void,ReactNode]{
  const [pedido,pedir]=useState<Pedido|null>(null);
  return [pedir,pedido&&<Pergunta key={pedido.titulo} {...pedido} fechar={()=>pedir(null)}/>];
}
function Pergunta({titulo,texto,sim,fazer,fechar}:Pedido&{fechar:()=>void}){
  const caixa=useRef<HTMLDialogElement>(null),id=useId(),[fazendo,marcar]=useState(false);
  useEffect(()=>{caixa.current?.showModal()},[]);
  return <dialog ref={caixa} className="pn-pergunta" aria-labelledby={id} onClose={fechar} onCancel={e=>{if(fazendo)e.preventDefault()}}>
    <h2 id={id}>{titulo}</h2><div>{texto}</div>
    <div className="pn-acoes"><button type="button" className="pn-botao contorno" autoFocus disabled={fazendo} onClick={()=>caixa.current?.close()}>Voltar</button>
      <button type="button" className="pn-botao" disabled={fazendo} onClick={async()=>{marcar(true);await fazer();caixa.current?.close()}}>{fazendo?"Gravando…":sim}</button></div>
  </dialog>;
}
