import {useEffect,useId,useRef,useState,type FormEvent,type ReactNode} from "react";
import {nomesPlanos,reais,type IdPlano} from "../dados/dinheiro";
import {data} from "../dados/tempo";
import {usarAcoes} from "../dados/usarFonte";
import {Faixa,Pares} from "../ui/kit";

/** Janela de confirmação. O foco começa em Voltar e nada fecha enquanto o servidor responde. */
export function Janela({titulo,fechar,ocupada,children}:{titulo:string;fechar:()=>void;ocupada?:boolean;children:ReactNode}){
  const caixa=useRef<HTMLDialogElement>(null),id=useId();
  useEffect(()=>{const el=caixa.current!;if(!el.open)el.showModal();return ()=>el.close()},[]);
  return <dialog ref={caixa} className="gx-janela pn-janela" aria-labelledby={id} onCancel={e=>{e.preventDefault();e.stopPropagation();if(!ocupada)fechar()}}><h2 id={id}>{titulo}</h2>{children}</dialog>;
}
export const Motivo=({valor,mudar,rotulo="Motivo"}:{valor:string;mudar:(v:string)=>void;rotulo?:string})=>
  <label className="pn-campo">{rotulo}<input value={valor} maxLength={300} onChange={e=>mudar(e.target.value)} autoComplete="off"/></label>;

export type Devolver={conta:string;nome:string|null;pagamento:string;centavos:number;plano:IdPlano|null;meio:"cartao"|"pix"|null;pago:string|null};
/** Devolve o pagamento inteiro. O valor é conferido de novo no servidor, que recusa o que não bater. */
export function Reembolso({p,fechar,feito}:{p:Devolver;fechar:()=>void;feito?:()=>void}){
  const acoes=usarAcoes(),[motivo,escrever]=useState(""),[palavra,digitar]=useState(""),[ocupada,ocupar]=useState(false),[erro,avisar]=useState(""),[pronto,concluir]=useState(false);
  async function enviar(e:FormEvent){
    e.preventDefault();
    if(ocupada)return;
    ocupar(true);avisar("");
    const r=await acoes.servidor({acao:"reembolsar",conta:p.conta,pagamento:p.pagamento,centavos:p.centavos,motivo:motivo.trim(),confirma:palavra});
    ocupar(false);
    if(r.certo)concluir(true);else avisar(r.recado);
    feito?.();
  }
  return <Janela titulo={pronto?"Reembolso feito":"Reembolsar "+reais(p.centavos)} fechar={fechar} ocupada={ocupada}>
    {pronto?<><p role="status">O Mercado Pago confirmou a devolução de {reais(p.centavos)}. O acesso deste pagamento terminou e o registro ficou na ficha.</p><div className="pn-acoes"><button type="button" className="pn-botao" autoFocus onClick={fechar}>Fechar</button></div></>:
    <form onSubmit={enviar}>
      <Pares itens={[["Pessoa",p.nome||"Nome não informado"],["Plano",p.plano?nomesPlanos[p.plano]:"Não informado"],["Meio",p.meio==="pix"?"Pix":p.meio==="cartao"?"Cartão":"Não informado"],["Pago em",data(p.pago)],["Vai devolver",reais(p.centavos)]]}/>
      <p>O valor inteiro volta para quem pagou e o acesso deste pagamento termina. Se for cartão com renovação ligada, a renovação também acaba. Não dá para desfazer.</p>
      <Motivo valor={motivo} mudar={escrever}/>
      <label className="pn-campo">Para confirmar, digite REEMBOLSAR<input value={palavra} onChange={e=>digitar(e.target.value.toUpperCase())} autoComplete="off" autoCapitalize="characters" spellCheck={false}/></label>
      {erro&&<Faixa tom="erro">{erro}</Faixa>}
      <div className="pn-acoes"><button type="button" className="pn-botao contorno" disabled={ocupada} onClick={fechar}>Voltar</button>
        <button className="pn-botao gx-perigo" disabled={ocupada||motivo.trim().length<3||palavra!=="REEMBOLSAR"}>{ocupada?"Devolvendo…":"Reembolsar "+reais(p.centavos)}</button></div>
    </form>}
  </Janela>;
}
