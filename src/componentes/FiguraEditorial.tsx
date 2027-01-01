import {tabularDialogo} from "./usarFocoModal";
import {ImagemRecuperavel} from "./ImagemRecuperavel";
import {useRef,type CSSProperties} from "react";
import {ZoomIn,X} from "lucide-react";
import {caminhoFigura} from "../../scripts/resumos/blocos.mjs";
import "./figura-editorial.css";

type Props={numero:string;arquivo:string;legenda:string;largura?:number;altura?:number};
export function FiguraEditorial({numero,arquivo,legenda,largura,altura}:Props){
  const caixa=useRef<HTMLDialogElement>(null);
  const url=import.meta.env.BASE_URL+"figuras/"+arquivo;
  const titulo="Figura "+numero;
  const alt=titulo+". "+legenda.replace(/^Fonte:\s*/,"");
  const medidas=largura&&altura?{"--fig-largura":largura+"px","--fig-proporcao":largura+"/"+altura} as CSSProperties:undefined;
  return <figure className="fig-editorial" style={medidas} data-panoramica={largura&&altura&&largura>2*altura?true:undefined}>
    {!caminhoFigura(arquivo)?<p role="alert">{titulo} indisponível.</p>:
      <ImagemRecuperavel key={url} titulo={titulo}>{falhar=><button type="button" aria-label={"Ampliar "+titulo} onClick={()=>caixa.current?.showModal()}>
        <img src={url} alt={alt} width={largura??800} height={altura??600} data-dimensoes={largura&&altura?undefined:"reserva"} onError={falhar} decoding="async" loading="lazy"/>
        <span><ZoomIn size={17}/> Ampliar</span>
      </button>}</ImagemRecuperavel>}
    <figcaption><b>{titulo}.</b> {legenda}</figcaption>
    {caminhoFigura(arquivo)&&<dialog onClose={e=>{
      // Se a carga falhou, o botão que abriu a janela já saiu da página.
      if(!e.currentTarget.open&&(document.activeElement===document.body||e.currentTarget.contains(document.activeElement)))
        e.currentTarget.parentElement?.querySelector<HTMLButtonElement>(".imagem-repetir button")?.focus({preventScroll:true});
    }} onKeyDown={tabularDialogo} ref={caixa} aria-label={titulo} onClick={e=>{if(e.target===caixa.current)caixa.current.close()}}>
      <button type="button" onClick={()=>caixa.current?.close()}><X size={18}/> Fechar</button>
      <div><img src={url} alt={alt} data-dimensoes="reserva" width={largura??800} height={altura??600} decoding="async" loading="lazy"/></div>
    </dialog>}
  </figure>;
}
