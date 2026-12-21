import { useEffect, useRef, useState, type ReactNode } from "react";
import { Highlighter, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";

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

export function Figura({url, indice}: {url:string; indice:number}) {
  const [aberta, abrir] = useState(false);
  const [zoom, ampliar] = useState(1);
  const [erro, avisar] = useState(false);
  const titulo = "Figura " + indice;
  if (erro) return <p role="alert">{titulo} indisponível. Confira a conexão e tente novamente.
    <button onClick={() => avisar(false)}>Recarregar figura</button></p>;
  return <>
    <button className="ped-figura" aria-label={"Ampliar " + titulo} onClick={() => {ampliar(1); abrir(true);}}>
      <img src={url} alt={titulo + " do enunciado"} onError={() => avisar(true)}/>
      <span><ZoomIn/>Ampliar</span>
    </button>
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
