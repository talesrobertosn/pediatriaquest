import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {Medalha} from "../conquistas/Medalha";
import {calcular} from "../conquistas/motor";

const catalogo=calcular({historico:[],favoritas:[],notas:{}},[],[],Date.now()).emblemas;
export function Insignia({id,tamanho}:{id:number;tamanho:number}){
  const botao=useRef<HTMLButtonElement>(null);
  const [pos,mostrar]=useState<{left:number;top:number}>();
  const e=catalogo.find(item=>item.id===id);
  function abrir(){
    const r=botao.current?.getBoundingClientRect();
    if(!r)return;
    mostrar({left:Math.max(12,Math.min(innerWidth-280,r.left+r.width/2-134)),top:r.top>232?r.top-12:r.bottom+12});
  }
  useEffect(()=>{
    if(!pos)return;
    const fechar=()=>mostrar(undefined);
    const fora=(ev:PointerEvent)=>{if(!botao.current?.contains(ev.target as Node))fechar()};
    const tecla=(ev:KeyboardEvent)=>{if(ev.key==="Escape")fechar()};
    window.addEventListener("pointerdown",fora);
    window.addEventListener("keydown",tecla);
    window.addEventListener("scroll",fechar,true);
    window.addEventListener("resize",fechar);
    return ()=>{
      window.removeEventListener("pointerdown",fora);
      window.removeEventListener("keydown",tecla);
      window.removeEventListener("scroll",fechar,true);
      window.removeEventListener("resize",fechar);
    };
  },[pos]);
  if(!e)return null;
  return <button type="button" className="rk-insignia" ref={botao} aria-label={e.nome+". "+e.descricao}
    onMouseEnter={abrir} onFocus={abrir} onClick={abrir} onBlur={()=>mostrar(undefined)} onMouseLeave={()=>mostrar(undefined)}>
    <Medalha id={id} tamanho={tamanho}/>
    {pos&&createPortal(<span role="tooltip" className="rk-detalhe" style={{...pos,transform:pos.top<(botao.current?.getBoundingClientRect().top??0)?"translateY(-100%)":undefined}}>
      <Medalha id={id} tamanho={98}/><strong>{e.nome}</strong><span>{e.descricao}</span>
    </span>,document.body)}
  </button>;
}
