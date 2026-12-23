import {usarFocoModal} from "../componentes/usarFocoModal";
import {useEffect,useLayoutEffect,useState,type CSSProperties} from "react";
import {createPortal} from "react-dom";
import {ChevronLeft,ChevronRight,X} from "lucide-react";
import {gravar,ler} from "../treino/historico";
import {usarMeta,usarSituacao} from "../treino/situacaoConta";
import {avisoVistoNaConta,marcarAvisoNaConta} from "../treino/avisosVistos";

/** Tour de ajuda (o "Como usar" da Biblioteca e a ajuda do leitor), no molde do Orto Questões. */
export type PassoGuia={alvo?:string;titulo:string;texto:string};
const chave=(id:string)=>"ped:livros:guia:"+id;
/** Já viu neste navegador ou, com a conta aberta, em qualquer outro. */
export const guiaVisto=(id:string)=>ler<boolean>(chave(id),false)||avisoVistoNaConta("guia-"+id);

function marcarGuia(id:string){
  gravar(chave(id),true);
  marcarAvisoNaConta("guia-"+id);
}

export function ConviteGuia({id,abrir}:{id:string;abrir:()=>void}){
  const situacao=usarSituacao();
  usarMeta();
  const [dispensado,dispensar]=useState(false);
  useEffect(()=>{if(situacao==="ativa"&&ler<boolean>(chave(id),false)) marcarAvisoNaConta("guia-"+id)},[id,situacao]);
  if(dispensado||guiaVisto(id))return null;
  return <div className="bb-convite">
    <button type="button" onClick={abrir} aria-haspopup="dialog">Conhecer a Biblioteca <ChevronRight size={16}/></button>
    <button type="button" aria-label="Dispensar convite" onClick={()=>{marcarGuia(id);dispensar(true)}}><X size={17}/></button>
  </div>;
}

export function Guia({id,titulo,passos,aoFechar}:{id:string;titulo:string;passos:PassoGuia[];aoFechar:()=>void}){
  // Só os passos cujo alvo existe na tela (no celular, alguns botões somem).
  const [validos]=useState(()=>passos.filter(p=>!p.alvo||document.querySelector(p.alvo)));
  const [n,ir]=useState(0);
  const [caixa,medir]=useState<DOMRect|null>(null);
  const cartao=usarFocoModal();
  const passo=validos[n];
  const fechar=aoFechar;
  // "Já vi" vale desde que o tour abre: quem sai da página sem fechar não encontra o tour de novo.
  useEffect(()=>marcarGuia(id),[id]);
  useLayoutEffect(()=>{
    const el=passo?.alvo?document.querySelector<HTMLElement>(passo.alvo):null;
    if(!el){medir(null);return}
    el.scrollIntoView({block:"nearest",inline:"nearest"});
    const ler=()=>medir(el.getBoundingClientRect());
    ler();
    window.addEventListener("resize",ler);window.addEventListener("scroll",ler,true);
    return ()=>{window.removeEventListener("resize",ler);window.removeEventListener("scroll",ler,true)};
  },[passo]);
  useEffect(()=>{cartao.current?.focus()},[n]);
  useEffect(()=>{
    const tecla=(e:KeyboardEvent)=>{
      if(e.key==="Escape"){e.stopPropagation();fechar()}
      else if(e.key==="ArrowRight")ir(i=>Math.min(validos.length-1,i+1));
      else if(e.key==="ArrowLeft")ir(i=>Math.max(0,i-1));
    };
    window.addEventListener("keydown",tecla,true);
    return ()=>window.removeEventListener("keydown",tecla,true);
  });
  if(!passo)return null;
  const larg=Math.min(360,window.innerWidth-24);
  let estilo:CSSProperties={width:larg};
  if(caixa){
    const left=Math.max(12,Math.min(window.innerWidth-12-larg,caixa.left+caixa.width/2-larg/2));
    estilo=caixa.bottom+230<window.innerHeight?{...estilo,left,top:caixa.bottom+14}
      :caixa.top>240?{...estilo,left,bottom:window.innerHeight-caixa.top+14}:{...estilo,left,bottom:12};
  }
  return createPortal(<div className={"gt"+(caixa?"":" gt--meio")} role="dialog" aria-modal="true" aria-label={titulo}>
    <div className="gt__veu" onClick={fechar}/>
    {caixa&&<span className="gt__luz" style={{left:caixa.left-6,top:caixa.top-6,width:caixa.width+12,height:caixa.height+12}}/>}
    <div className="gt__cartao" style={estilo} ref={cartao} tabIndex={-1}>
      <p className="gt__selo">{titulo} · {n+1} de {validos.length}</p>
      <h2>{passo.titulo}</h2>
      <p className="gt__texto">{passo.texto}</p>
      <button type="button" className="gt__fechar" onClick={fechar} aria-label="Fechar a ajuda"><X size={18}/></button>
      <div className="gt__pontos" aria-hidden="true">{validos.map((_,i)=><span key={i} className={"gt__ponto"+(i===n?" gt__ponto--atual":"")}/>)}</div>
      <div className="gt__acoes">
        {n>0?<button type="button" className="gt__voltar" onClick={()=>ir(n-1)}><ChevronLeft size={16}/> Voltar</button>
          :<button type="button" className="gt__pular" onClick={fechar}>Pular</button>}
        {n<validos.length-1?<button type="button" className="gt__proximo" onClick={()=>ir(n+1)}>Próximo <ChevronRight size={16}/></button>
          :<button type="button" className="gt__proximo" onClick={fechar}>Entendi</button>}
      </div>
    </div>
  </div>,document.body);
}
