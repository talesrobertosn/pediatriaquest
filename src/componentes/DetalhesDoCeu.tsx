import {useLayoutEffect,useState,type RefObject} from "react";
import {encaixe,recortes} from "./vento";

type Plano=ReturnType<typeof encaixe>&{src:string};
// Reutiliza os pixels da pintura já carregada. Só os pequenos recortes têm movimento.
export function DetalhesDoCeu({alvo}:{alvo:RefObject<HTMLSpanElement>}){
  const [plano,definir]=useState<Plano>();
  useLayoutEffect(()=>{
    const caixa=alvo.current;
    const pai=caixa?.parentElement;
    if(!pai||!caixa)return;
    const foto=pai.querySelector<HTMLImageElement>(":scope > picture > img, :scope > img:first-child, :scope > .paisagem, :scope > .pn-cena, :scope > .vd-flash__capa");
    const cartao=pai.matches(".ini-cartao,.vd-flash");
    const fundo=pai.matches(".ep-cena");
    if(!foto&&!fundo)return;
    let ativo=true;
    const img=foto??new Image();
    function atualizar(){
      if(!ativo||!caixa||!pai)return;
      const src=img.currentSrc||img.src;
      if(!img.naturalWidth||!recortes(src).length){definir(undefined);return}
      const css=getComputedStyle(foto??pai);
      const pos=foto?css.objectPosition:css.backgroundPosition;
      const escala=foto?css.objectFit:css.backgroundSize;
      if(cartao&&foto){
        Object.assign(caixa.style,{inset:"auto",left:foto.offsetLeft+"px",top:foto.offsetTop+"px",
          width:foto.offsetWidth+"px",height:foto.offsetHeight+"px",borderRadius:css.borderRadius});
      }
      const area=encaixe(caixa.clientWidth,caixa.clientHeight,img.naturalWidth,img.naturalHeight,pos,escala==="cover");
      definir({src,...area});
    }
    img.addEventListener("load",atualizar);
    if(!foto)img.src=getComputedStyle(pai).backgroundImage.split('"')[1]||"";
    atualizar();
    const obs=new ResizeObserver(atualizar);
    obs.observe(cartao?pai:caixa);
    if(foto)obs.observe(foto);
    return ()=>{ativo=false;obs.disconnect();img.removeEventListener("load",atualizar)};
  },[alvo]);
  if(!plano)return null;
  const {src,...area}=plano;
  return <span className="vento-plano" style={area}>
    {recortes(src).map(([tipo,x,y,w,h],i)=>
      <span key={i} className={"vento-"+tipo} style={{
        left:x-w/2+"%",top:y-h/2+"%",width:w+"%",height:h+"%",
        backgroundImage:'url("'+src+'")',backgroundSize:10000/w+"% "+10000/h+"%",
        backgroundPosition:(x-w/2)*100/(100-w)+"% "+(y-h/2)*100/(100-h)+"%",
        animationDelay:-i*2.73+"s"
      }}/>)}
  </span>;
}
