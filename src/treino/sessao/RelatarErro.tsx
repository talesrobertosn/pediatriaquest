import {useEffect,useId,useRef,useState,type FormEvent} from "react";
import {Check,TriangleAlert} from "lucide-react";
import {contaPed} from "../imagens";
import {usarSituacao} from "../situacaoConta";

const TIPOS=[["gabarito","Gabarito"],["enunciado","Enunciado"],["imagem","Imagem"],["comentario","Comentário"],["outro","Outro"]] as const;
const FALHAS:Record<string,string>={
  PGRST202:"O envio de relatos ainda não está ativo no servidor. Copie o que escreveu e tente em outro dia.",
  "54000":"Você já enviou 30 relatos hoje. Amanhã dá para enviar mais.",
  "42501":"Sua sessão terminou. Entre de novo para enviar o relato.",
};
const PEDIDO="ped:relatar";
/** Abre o relato desta questão a partir de outro lugar da página (a nota baixa do comentário). */
export const pedirRelato=(id:string,tipo:string)=>window.dispatchEvent(new CustomEvent(PEDIDO,{detail:{id,tipo}}));
/** "Relatar erro nesta questão" (do Orto, src/componentes/RelatarErro.tsx). Vai para o administrador (migração relatos_ped). */
export function RelatarErro({id}:{id:string}){
  const ativa=usarSituacao()==="ativa";
  const campo=useId();
  const [aberto,abrir]=useState(false);
  const [tipo,escolher]=useState<string>("gabarito");
  const [texto,escrever]=useState("");
  const [estado,mudar]=useState<"livre"|"enviando"|"enviado">("livre");
  const [erro,falhar]=useState("");
  const area=useRef<HTMLTextAreaElement>(null);
  useEffect(()=>{
    function atender(e:Event){
      const pedido=(e as CustomEvent<{id:string;tipo:string}>).detail;
      if(pedido.id!==id) return;
      abrir(true);mudar("livre");escolher(pedido.tipo);
      requestAnimationFrame(()=>{area.current?.focus({preventScroll:true});area.current?.scrollIntoView({block:"center"})});
    }
    window.addEventListener(PEDIDO,atender);
    return ()=>window.removeEventListener(PEDIDO,atender);
  },[id]);
  const conta=contaPed();
  if(!ativa||!conta) return null;
  async function enviar(e:FormEvent){
    e.preventDefault();
    if(texto.trim().length<3||estado==="enviando") return;
    mudar("enviando");falhar("");
    try{
      const {error}=await (await import("../PainelConta")).iniciar(conta!.url,conta!.chave).rpc("ped_relatar_erro",{item:id,tipo,texto:texto.trim()});
      if(error) throw error;
      mudar("enviado");escrever("");
    }catch(x){
      mudar("livre");
      falhar(FALHAS[(x as {code?:string}).code??""]??"Não deu para enviar agora. Tente de novo em instantes.");
    }
  }
  if(!aberto) return <button type="button" className="ped-relatar" onClick={()=>{abrir(true);mudar("livre")}}><TriangleAlert aria-hidden="true"/>Relatar erro</button>;
  if(estado==="enviado") return <div className="ped-relato" role="status"><p><Check aria-hidden="true"/> Recebido. Obrigado por avisar: a questão vai ser revisada.</p>
    <button type="button" onClick={()=>abrir(false)}>Fechar</button></div>;
  return <form className="ped-relato" onSubmit={e=>void enviar(e)}>
    <strong>O que parece errado nesta questão?</strong>
    <p>Use para erros de fato: gabarito, enunciado, imagem ou informação errada no comentário. Não escreva dados de paciente.</p>
    <div className="ped-linha" role="group" aria-label="Tipo de erro">{TIPOS.map(([v,nome])=>
      <button key={v} type="button" aria-pressed={tipo===v} onClick={()=>escolher(v)}>{nome}</button>)}</div>
    <label htmlFor={campo}>Conte o que encontrou</label>
    <textarea ref={area} id={campo} rows={3} maxLength={1500} value={texto} onChange={e=>escrever(e.target.value)}/>
    {erro&&<p role="alert">{erro}</p>}
    <div className="ped-linha"><button className="ped-principal" type="submit" disabled={texto.trim().length<3||estado==="enviando"}>{estado==="enviando"?"Enviando…":"Enviar relato"}</button>
      <button type="button" onClick={()=>abrir(false)}>Cancelar</button></div>
  </form>;
}
