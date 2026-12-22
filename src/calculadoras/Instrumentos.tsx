import { useEffect, useRef, useState } from "react";
import { livros } from "../../nucleo/livros";
import { fichas } from "../../nucleo/fontes";
import { numero } from "../../nucleo/tipos";
import { Objeto } from "../componentes/Objeto";
import { escalaVolume } from "./escalaVolume";

export function Selo({id, detalhe}:{id:string; detalhe?:string}) {
  const fontes=fichas[id]?.fontes;
  const pagina=detalhe?.match(/p\. (\d+)/)?.[1];
  const obra=detalhe?.startsWith("USP")?livros.usp:detalhe?.startsWith("SOPERJ")?livros.soperj:
    detalhe?.startsWith("Tratado SBP")?(detalhe.includes("v. 2")?livros.sbp2:livros.sbp1):undefined;
  const livro=obra&&pagina ? fontes?.find(f=>f.texto.startsWith(obra)&&f.texto.includes("p. "+pagina+" ")) : fontes?.[0];
  return <div className="calc-selo">
    <strong>Fonte</strong> {detalhe && <div>{detalhe}</div>}
    {livro?.texto ?? obra ?? "A confirmar"}
  </div>;
}

export function ReguaParede({valor,unidade}:{valor?:number;unidade:string}) {
  // A figura acompanha o indicador selecionado. Não estima estatura a partir do peso.
  const escala=valor ? 0.48+0.52*valor/(valor+(unidade==="cm"?65:12)) : .48;
  return <div className="ci-parede" aria-hidden>
    <div className="ci-marca" style={{transform:"scale("+escala+")"}}>
      <Objeto id="apgar"/>
    </div>
    <div className="ci-fita"/>
    <b>{valor ? numero(valor)+" "+unidade : "Medida"}</b>
  </div>;
}

export function Mostrador({indice,percentis,leitura,faixas}:{indice:number;percentis:string[];leitura:string;faixas:string[]}) {
  return <div className="ci-medidor" aria-hidden>
    <div className="ci-manguito" key={leitura}><span>PA</span></div>
    <div className="ci-relogio">
      {faixas.map((f,i)=><i key={f} data-acesa={i===indice} style={{transform:"rotate("+(i*60-90)+"deg)"}}/>)}
      <b style={{transform:"rotate("+(indice*60-90)+"deg)"}}/>
      <strong>{faixas[indice]}</strong>
    </div>
    <div className="ci-percentis">{percentis.map((v,i)=><div key={i}>{i?"Diastólica":"Sistólica"}<b>P{v}</b></div>)}</div>
  </div>;
}

export function Seringa({volume}:{volume:string}) {
  const escala=escalaVolume(volume);
  const cilindros=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!cilindros.current) return;
    const entrada=new IntersectionObserver(([item])=>{
      if(!item.isIntersecting) return;
      item.target.setAttribute("data-visivel","true");
      entrada.disconnect();
    });
    entrada.observe(cilindros.current);
    return ()=>entrada.disconnect();
  },[!!escala]);
  if(!escala) return null;
  return <div className="calc-seringas" ref={cilindros}>
    {escala.extremos.map((v,i)=><div key={i}>
      <div className="calc-cilindro" aria-hidden>
        <i style={{transform:"scaleX("+v/escala.teto+")"}}/>
        <span>0</span><span>{numero(escala.teto,3)} mL</span>
      </div>
      <strong>{escala.extremos.length===2?(i?"Máx. ":"Mín. "):""}{numero(v,3)} mL</strong>
    </div>)}
  </div>;
}

export function Viagem({idades,atual,selecionar}:{idades:string[];atual:number;selecionar:(n:number)=>void}) {
  const [tocando,tocar]=useState(false);
  const indice=Math.max(0,atual);
  const painel=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!tocando) return;
    const parar=()=>tocar(false);
    const visibilidade=new IntersectionObserver(([item])=>{if(!item.isIntersecting) parar()});
    visibilidade.observe(painel.current!);
    const timer=setTimeout(()=>{
      if(document.hidden||indice>=idades.length-1) parar();
      else selecionar(indice+1);
    },1400);
    document.addEventListener("visibilitychange",parar);
    return ()=>{visibilidade.disconnect();clearTimeout(timer);document.removeEventListener("visibilitychange",parar)};
  },[tocando,indice,idades.length,selecionar]);
  return <div className="ci-viagem" ref={painel}>
    <button onClick={()=>{
      if(!tocando&&(atual<0||indice===idades.length-1)) selecionar(0);
      tocar(!tocando);
    }}>{tocando?"Pausar":"Reproduzir"}</button>
    <input aria-label="Percorrer medidas" type="range" min={0} max={idades.length-1} value={indice}
      aria-valuetext={idades[indice]} onChange={e=>{tocar(false);selecionar(+e.target.value)}}/>
    <strong>{idades[indice]}</strong>
  </div>;
}

// A folha navega pelos controles originais, sem duplicar campos, resultados ou regiões vivas.
export function Etapas({itens}:{itens:[string,string][]}) {
  const folha=useRef<HTMLDialogElement>(null);
  const nav=useRef<HTMLElement>(null);
  const [ativa,ir]=useState(0);
  const toque=useRef<[number,number]>();
  const inicio=useRef(0);
  useEffect(()=>{
    const tela=window.visualViewport;
    if(!tela) return;
    const barra=nav.current!;
    const atualizar=()=>{
      const teclado=Math.max(0,window.innerHeight-tela.height-tela.offsetTop);
      barra.style.setProperty("--teclado",teclado>100&&tela.scale===1?teclado+"px":"0px");
    };
    atualizar();
    tela.addEventListener("resize",atualizar);
    tela.addEventListener("scroll",atualizar);
    return ()=>{tela.removeEventListener("resize",atualizar);tela.removeEventListener("scroll",atualizar)};
  },[]);
  function abrir(i:number) {
    if(!itens[i]) return;
    const raiz=nav.current?.parentElement;
    if(itens[i][1]===".ci-barra") raiz?.querySelector<HTMLButtonElement>('.ci-recolher[aria-expanded="false"]')?.click();
    const alvo=raiz?.querySelector<HTMLElement>(itens[i][1]===".ci-barra"?".ci-topo":itens[i][1]);
    if(!alvo) return;
    folha.current?.close();
    ir(i);
    if(alvo.tabIndex<0) alvo.tabIndex=-1;
    alvo.focus({preventScroll:true});
    alvo.scrollIntoView({block:"start"});
  }
  useEffect(()=>{
    const raiz=nav.current!.parentElement!;
    const foco=(e:FocusEvent)=>{
      const alvo=e.target as HTMLElement;
      if(nav.current?.contains(alvo)) return;
      let n=-1;
      itens.forEach(([,seletor],i)=>{if(alvo.closest(seletor)) n=i});
      if(n>=0) ir(n);
    };
    const comecar=(e:TouchEvent)=>{
      toque.current=e.touches.length===1 && !(e.target as Element).closest("input,svg,select,dialog,.ci-rolar") ?
        [e.touches[0].clientX,e.touches[0].clientY] : undefined;
    };
    const terminar=(e:TouchEvent)=>{
      if(!toque.current) return;
      const dx=e.changedTouches[0].clientX-toque.current[0],dy=e.changedTouches[0].clientY-toque.current[1];
      toque.current=undefined;
      if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*2) abrir(ativa-Math.sign(dx));
    };
    const tecla=(e:KeyboardEvent)=>{
      if(e.altKey && !e.ctrlKey && !e.metaKey && /^[1-9]$/.test(e.key)&&+e.key<=itens.length){
        e.preventDefault(); abrir(+e.key-1);
      }
    };
    raiz.addEventListener("focusin",foco);
    raiz.addEventListener("touchstart",comecar,{passive:true});
    raiz.addEventListener("touchend",terminar);
    raiz.addEventListener("keydown",tecla);
    return ()=>{
      raiz.removeEventListener("focusin",foco);
      raiz.removeEventListener("touchstart",comecar);
      raiz.removeEventListener("touchend",terminar);
      raiz.removeEventListener("keydown",tecla);
    };
  });
  const botoes=itens.map(([nome],i)=><button key={nome} type="button" data-percorrida={i<ativa} aria-current={i===ativa?"step":undefined}
    aria-keyshortcuts={"Alt+"+(i+1)} title={"Alt + "+(i+1)} onClick={()=>abrir(i)}><b>{i+1}</b>{nome}</button>);
  return <nav className="calc-etapas" aria-label="Etapas da calculadora" ref={nav}>
    <div>{botoes}</div>
    <button type="button" onClick={()=>folha.current?.showModal()}>Etapas</button>
    <button type="button" onClick={()=>abrir(itens.findIndex(([nome])=>nome==="Resultado"))}>Resultado</button>
    <dialog ref={folha} aria-label="Ir para etapa">
      <button type="button" className="calc-alca" aria-label="Fechar etapas" onClick={()=>folha.current?.close()}
        onPointerDown={e=>{inicio.current=e.clientY;e.currentTarget.setPointerCapture(e.pointerId)}}
        onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)&&e.clientY-inicio.current>32) folha.current?.close()}}/>
      {botoes}
    </dialog>
  </nav>;
}
