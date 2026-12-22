import { useEffect, useRef, useState, type ReactNode } from "react";
import { Highlighter, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";
import { enderecoDaFigura } from "../imagens";
import type { Questao } from "../tipos";

export function Janela({titulo, fechar, children}: {titulo:string; fechar:()=>void; children:ReactNode}) {
  const caixa = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = caixa.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog className="ped-janela" ref={caixa} aria-label={titulo} onCancel={fechar}
    onClick={e => { if (e.target === e.currentTarget) fechar(); }}>
    <div>
      <header><h2>{titulo}</h2><button type="button" onClick={fechar} aria-label="Fechar"><X/></button></header>
      {children}
    </div>
  </dialog>;
}

export function Figura({url, indice, tamanho}: {url:string; indice:number; tamanho?:[number,number]}) {
  const [aberta, abrir] = useState(false);
  const [zoom, ampliar] = useState(1);
  const [fase,alterar]=useState<"carregando"|"pronta"|"erro">("carregando");
  const [tentativa,tentar]=useState(0);
  const titulo = "Figura " + indice;
  const pronta=fase==="pronta";
  function recarregar(){
    alterar("carregando");tentar(n=>n+1);
  }
  useEffect(()=>{
    if(fase!=="erro")return;
    window.addEventListener("online",recarregar);
    return ()=>window.removeEventListener("online",recarregar);
  },[fase]);
  const estilo=tamanho?{width:"min("+tamanho[0]+"px, "+(48*tamanho[0]/tamanho[1])+"vh)",aspectRatio:tamanho.join("/")}:undefined;
  return <>
    <div className="ped-figura" style={estilo}>
      {fase==="erro"?<div className="ped-figura-falha">
        <span role="alert">{titulo} indisponível. Confira a conexão.</span>
        <button type="button" onClick={recarregar}>Recarregar figura</button>
      </div>:<>
        <button type="button" className="ped-figura-abrir" disabled={!pronta} aria-label={"Ampliar " + titulo}
          onClick={()=>{ampliar(1);abrir(true)}}>
          <img key={tentativa} src={url} width={tamanho?.[0]} height={tamanho?.[1]} alt={titulo+" do enunciado"}
            decoding="async" onLoad={()=>alterar("pronta")} onError={()=>alterar("erro")}/>
          {pronta&&<span><ZoomIn/>Ampliar</span>}
        </button>
        {!pronta&&<span role="status">Carregando figura…</span>}
      </>}
    </div>
    {aberta && <Janela titulo={titulo} fechar={() => abrir(false)}>
      <div className="ped-linha">
        <button disabled={zoom <= 1} aria-label="Diminuir" onClick={() => ampliar(zoom - .5)}><ZoomOut/></button>
        <button aria-label="Tamanho inicial" onClick={() => ampliar(1)}>{zoom*100}%</button>
        <button disabled={zoom >= 4} aria-label="Aumentar" onClick={() => ampliar(zoom + .5)}><ZoomIn/></button>
      </div>
      <div className="ped-lupa" tabIndex={0}><img src={url} alt={titulo} style={{width: zoom*100+"%"}}/></div>
    </Janela>}
  </>;
}

/** As figuras que o administrador pôs na questão, cada uma com a legenda de fonte. */
export function FigurasDaQuestao({q}:{q:Questao}) {
  return <>{q.figuras?.map(f=>{
    const url=enderecoDaFigura(f.arquivo);
    return url && <figure className="ped-figura-extra" key={f.arquivo}>
      <Figura url={url} tamanho={f.tamanho} indice={q.numero}/>
      <figcaption>{f.legenda}</figcaption>
    </figure>;
  })}</>;
}

export type Grifo = [number,number];
export function Enunciado({texto, grifos, salvar}: {texto:string; grifos:Grifo[]; salvar:(v:Grifo[])=>void}) {
  const corpo = useRef<HTMLDivElement>(null);
  const [trecho, selecionar] = useState<Grifo>();
  useEffect(() => {
    function ler() {
      const sel = window.getSelection();
      if (!sel?.rangeCount || sel.isCollapsed || !corpo.current?.contains(sel.anchorNode) || !corpo.current.contains(sel.focusNode)) {
        selecionar(undefined);
        return;
      }
      const parte = sel.getRangeAt(0);
      const antes = document.createRange();
      antes.selectNodeContents(corpo.current);
      antes.setEnd(parte.startContainer, parte.startOffset);
      const ini = antes.toString().length;
      selecionar([ini, ini + parte.toString().length]);
    }
    document.addEventListener("selectionchange", ler);
    return () => document.removeEventListener("selectionchange", ler);
  }, []);
  const intervalos = [...grifos].sort((a,b) => a[0]-b[0]);
  const segmentos:ReactNode[] = [];
  let pos = 0;
  for (const [de,ate] of intervalos) {
    segmentos.push(texto.slice(pos,de), <mark key={de}>{texto.slice(de,ate)}</mark>);
    pos = ate;
  }
  segmentos.push(texto.slice(pos));
  return <>
    <div className="ped-enunciado" ref={corpo}>{segmentos}</div>
    <div className="ped-linha ped-grifo">
      {trecho ? <button onMouseDown={e=>e.preventDefault()} onClick={()=>{
        const [ini,fim] = trecho;
        salvar([...grifos.filter(([a,b])=> b<=ini || a>=fim),trecho]);
        window.getSelection()?.removeAllRanges();
        selecionar(undefined);
      }}><Highlighter/>Grifar trecho</button> : <small>Selecione um trecho para grifar.</small>}
      {!!grifos.length && <button onClick={() => salvar(grifos.slice(0,-1))}><RotateCcw/>Desfazer grifo</button>}
    </div>
  </>;
}
