import {tabularDialogo} from "./usarFocoModal";
import {useRef,useState} from "react";
import {ZoomIn,X} from "lucide-react";
import {caminhoFigura} from "../../scripts/resumos/blocos.mjs";
import "./figura-editorial.css";

type Props={numero:string;arquivo:string;legenda:string;largura?:number;altura?:number};
export function FiguraEditorial({numero,arquivo,legenda,largura,altura}:Props){
  const caixa=useRef<HTMLDialogElement>(null);
  const [falha,erro]=useState(false);
  const url=import.meta.env.BASE_URL+"figuras/"+arquivo;
  const titulo="Figura "+numero;
  const alt=titulo+". "+legenda.replace(/^Fonte:\s*/,"");
  return <figure className="fig-editorial">
    {falha||!caminhoFigura(arquivo)?<p role="alert">{titulo} indisponível.</p>:
      <button type="button" aria-label={"Ampliar "+titulo} onClick={()=>caixa.current?.showModal()}>
        <img src={url} alt={alt} width={largura??800} height={altura??600} data-dimensoes={largura&&altura?undefined:"reserva"} onError={()=>erro(true)} decoding="async" loading="lazy"/>
        <span><ZoomIn size={17}/> Ampliar</span>
      </button>}
    <figcaption><b>{titulo}.</b> {legenda}</figcaption>
    <dialog onKeyDown={tabularDialogo} ref={caixa} aria-label={titulo} onClick={e=>{if(e.target===caixa.current)caixa.current.close()}}>
      <button type="button" onClick={()=>caixa.current?.close()}><X size={18}/> Fechar</button>
      <div><img src={url} alt={alt} data-dimensoes="reserva" width={largura??800} height={altura??600} decoding="async" loading="lazy"/></div>
    </dialog>
  </figure>;
}
