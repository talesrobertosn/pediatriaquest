import {brincar} from "../arte/animada/brincadeiras";
import { useMemo, useRef, useState, useLayoutEffect, type CSSProperties } from "react";
import mapas from "../arte/animada/pivos.json";
import { expressao, pulso, type Gesto } from "../arte/animada/gestos";
import { usePalco } from "../arte/animada/relogio";
import { useTurma } from "./Turma";
import type { Quem } from "./Personagem";
import "./Animado.css";

export type Acao = "parado" | "aceno" | "comemora" | "pensa" | "pagina" | "ambulancia" | "fareja"
  | "lupa" | "aponta" | "vitoria" | Gesto;
type Folha = { lado: number; altura: number; pecas: Record<string, number[]> };
const compactas = import.meta.glob("../arte/resultado/*.webp", { eager: true, import: "default" }) as Record<string,string>;
const arquivos = import.meta.glob("../arte/animada/*.webp", { eager: true, import: "default" }) as Record<string,string>;
export const proprias = {gigi:"pagina",pepe:"ambulancia",tata:"fareja"} as const;
const poses = {lupa:"investiga-lupa",aponta:"investiga-aponta",vitoria:"investiga-comemora"};
const {sin, PI} = Math;
const articulado=(acao:Acao):acao is Gesto=>acao==="escuta"||acao==="concorda"||acao==="surpresa";

function desenho(quem:Quem, acao:Acao) {
  if (quem==="gigi" && (acao==="lupa" || acao==="aponta" || acao==="vitoria")) return poses[acao];
  if (articulado(acao)) return quem+"-pensa";
  return ["aceno","comemora","pensa"].includes(acao) ? quem+"-"+acao : quem;
}

const imagemDe=(nome:string,compacto:boolean)=>
  (compacto && compactas["../arte/resultado/"+nome+".webp"]) || arquivos["../arte/animada/"+nome+".webp"];

function estilo(nome:string, {lado,altura}:Folha, [l,t,w,h,px,py,x,y]:number[], compacto=false):CSSProperties {
  return {
    left:100*l/lado+"%", top:100*t/lado+"%", width:100*w/lado+"%", height:100*h/lado+"%",
    transformOrigin:100*(px-l)/w+"% "+100*(py-t)/h+"%",
    backgroundImage:"url("+imagemDe(nome,compacto)+")",
    backgroundSize:200*lado/w+"% "+100*altura/h+"%",
    backgroundPosition:100*x/(2*lado-w)+"% "+100*y/(altura-h)+"%"
  };
}

function montar(quem:Quem, acao:Acao, nome:string, compacto:boolean) {
  const mapa:Folha = mapas[nome as keyof typeof mapas];
  const partes:Record<string,HTMLElement|null> = {};
  const ligar = (id:string) => (el:HTMLElement|null) => { partes[id]=el; };
  // Escrever um estilo refaz a camada. Diferença menor que um vigésimo de grau não se vê e não é escrita.
  const feito=new WeakMap<HTMLElement,string>();
  const mover = (id:string, valor:string) => {
    const el=partes[id];
    if(!el || feito.get(el)===valor) return;
    feito.set(el,valor);
    el.style.transform=valor;
  };
  const visiveis=new WeakMap<HTMLElement,number>();
  const opacidade = (id:string, valor:number) => {
    const el=partes[id];
    if(!el || visiveis.get(el)===valor) return;
    visiveis.set(el,valor);
    el.style.opacity=String(valor);
  };
  const grau=(n:number)=>Math.round(n*20)/20, parte1000=(n:number)=>Math.round(n*1000)/1000;
  const girar = (id:string, angulo:number) => mover(id,`rotate(${grau(angulo)}deg)`);
  const deslocar = (x:number,y:number) => `translate(${grau(x)}%,${grau(y)}%)`;
  let t=0, piscar=1.6+Math.random()*2, anterior=-1;
  const festa=acao==="comemora" || acao==="vitoria";
  const ritmo={gigi:1.65,pepe:2.4,tata:1.42}[quem];

  function desenhar(dt:number) {
    t+=dt;
    const ar=sin(t*ritmo);
    const jogo=nome===quem ? brincar(quem,t) : null;
    const reacao=articulado(acao)?expressao(quem,acao,t):null;
    const u=t%3.9;
    const gesto=-.18*pulso(u,0,.35)+pulso(u,.24,1.58)-.1*pulso(u,1.5,1.95);
    const alegria=festa ? gesto+.58*pulso(u,1.55,2.34) : 0;
    const olhar=acao==="pensa" ? 5*pulso(t%5,.3,3.8) : 0;
    const vira=acao==="pagina" ? pulso(t%5,.6,2.45) : 0;
    // Pepê recua o braço e dá mais um impulso curto. Tatá levanta a cauda depois do focinho.
    const impulso=acao==="ambulancia" ? pulso(t%6,.46,3.6)-.13*pulso(t%6,0,.52)+.38*pulso(t%6,3.54,4.88) : 0;
    const empurra=impulso+(jogo?.braco??0)*(1-Math.abs(impulso));
    const cheira=acao==="fareja" ? pulso(t%5,.36,3.6)*(1+.18*sin(t*14)) : 0;
    const cauda=acao==="fareja" ? 2.2*pulso(t%5,.7,3.84)-.7*pulso(t%5,3.54,4.58) : 0;
    const procura=acao==="pagina" ? -1.9*pulso(t%5,2.72,4.31)+.65*pulso(t%5,4.19,4.88) : 0;
    mover("tronco",`scaleY(${parte1000(1+.012*ar+.035*alegria)}) rotate(${grau(.36*ar+olhar*.37+(jogo?.corpo??0)+(reacao?.corpo??0))}deg)`);
    mover("rosto",deslocar(0,-.7*cheira+(jogo?.altura??0)+(reacao?.altura??0))+` rotate(${grau(ar*.65+olhar*.45-2*vira+1.6*cheira-empurra+procura+(jogo?.cabeca??0)+(reacao?.cabeca??0))}deg)`);
    girar("orelha",sin(t*15)*pulso(t%4.7,2,2.8)*4+ar-procura+(jogo?.orelha??0));
    girar("cauda",(quem==="tata" ? 1 : 7)*sin(ritmo*t-.8)+cheira*1.1+cauda+(jogo?.cauda??0));
    if (t>piscar+.17) piscar=t+1.9+Math.random()*4;
    opacidade("olhos",t>=piscar && t<piscar+.13 ? 1 : 0);
    mover("boca",`scaleY(${parte1000(1+.04*ar+.08*alegria+(jogo?.boca??0))})`);
    mover("nariz",`scale(${parte1000(1+.09*cheira+(jogo?.nariz??0))})`);
    if (acao==="aceno") {
      girar("braco",(quem==="gigi"?1:-1)*gesto*(4+sin(t*14)*4));
    } else if (acao==="vitoria") {
      girar("braco",4*alegria);
      girar("outro",-4*alegria);
    } else if (nome.startsWith("investiga")) girar("braco",(acao==="lupa"?-2:4)*gesto);
    else if (quem==="pepe" && nome==="pepe") mover("braco",`rotate(${grau(10*empurra)}deg)`);
    if (quem==="pepe") mover("objeto",deslocar(-8*empurra,0));
    mover("trofeu",`scaleY(${parte1000(1+.017*alegria)})`);
    if (acao==="pagina") {
      const f=(t%5-.86)*12;
      const atual=f>=0 && f<10 ? Math.floor(f) : -1;
      if(anterior!==atual) {
        opacidade("folha"+anterior,0);
        anterior=atual;
      }
      if(atual>=0) {
        opacidade("folha"+atual,1);
        girar("folha"+atual,-5*(f-atual));
      }
    }
  }

  function pintura(folha:Folha) {
    const {pecas,lado}=folha;
    const rosto=["cabeca","olhos","orelha","boca","nariz"];
    const parte=(chave:string) => {
      if(chave.startsWith("folha") && acao!=="pagina") return null;
      return <span key={chave} data-peca={chave} ref={ligar(chave)}
        style={estilo(nome,folha,pecas[chave],compacto)}/>;
    };
    const [,,,,x,y]=pecas.cabeca || pecas.corpo;
    return Object.keys(pecas).map(chave => {
      if(chave==="cabeca") return <span key="rosto" ref={ligar("rosto")} className="plano-turma"
        style={{transformOrigin:100*x/lado+"% "+100*y/lado+"%"}}>
        {rosto.filter(k=>pecas[k]).map(parte)}</span>;
      return pecas.cabeca && rosto.includes(chave) ? null : parte(chave);
    });
  }

  const camadas=<span ref={ligar("tronco")} className="plano-turma">
    {pintura(mapa)}
  </span>;
  return {desenhar, camadas};
}

export function Animado({personagem,acao:pedido="parado",tamanho=160,quieto=false,compacto=false}:{
  personagem:Quem; acao?:Acao; tamanho?:number|string; quieto?:boolean; compacto?:boolean
}) {
  const pausa=useTurma().pausa || quieto;
  // Na troca por toque, conserva a pose atual até a nova pintura estar pronta.
  const [pronta,exibir]=useState(pedido);
  const acao=desenho(personagem,pronta)===desenho(personagem,pedido)?pedido:pronta;
  const nome=desenho(personagem,acao);
  const {desenhar,camadas}=useMemo(()=>montar(personagem,acao,nome,compacto),[personagem,acao,nome,compacto]);
  const {ref,visivel}=usePalco(pausa,desenhar);
  useLayoutEffect(()=>{
    if(!visivel||acao===pedido)return;
    let ativo=true;
    const imagem=new Image();
    imagem.src=imagemDe(desenho(personagem,pedido),compacto);
    imagem.decode().then(()=>{if(ativo)exibir(pedido)}).catch(()=>{ /* Mantém a pose anterior. */ });
    return ()=>{ativo=false};
  },[visivel,personagem,pedido,acao,compacto]);
  return <span ref={ref} className="personagem animado" aria-hidden="true"
    data-ator={personagem} data-acao={acao} style={{aspectRatio:nome==="investiga-aponta" || nome==="investiga-comemora" ? "823/900" : undefined,"--largura":typeof tamanho==="number"?tamanho+"px":tamanho} as CSSProperties}>
    {visivel && <span key={nome+acao+pausa} className="plano-turma" style={{bottom:"auto",aspectRatio:1}}>{camadas}</span>}
  </span>;
}

const fundos = import.meta.glob("../arte/cenarios/*.webp", { eager:true, import:"default" }) as Record<string,string>;
const minis = import.meta.glob("../arte/cenarios/mini/*.webp", { eager:true, import:"default" }) as Record<string,string>;
const proporcoes = { quarto:16/9, celular:9/16, quintal:3, patio:3 };
type Lugar = keyof typeof proporcoes;
type Cena = `${Lugar}-${"dia"|"noite"}`;
const fundo = (nome:Cena) => fundos["../arte/cenarios/"+nome+".webp"];

/** A pintura e, por baixo, a miniatura que já vem no código, para a cena não abrir vazia. */
const camadasDoFundo = (nome:Cena) => [fundo(nome),minis["../arte/cenarios/mini/"+nome+".webp"]].filter(Boolean).map(u=>`url("${u}")`).join(", ");

function montarAmbiente(nome:Cena) {
  const mapa:Folha = mapas[nome];
  const objetos:Record<string,HTMLElement|null> = {};
  const registrar = (id:string) => (el:HTMLElement|null) => { objetos[id]=el; };
  const vertical = nome.startsWith("celular");
  const partes = Object.entries(mapa.pecas).map(([id,dados]) => {
    if (id!=="po") return <span key={id} ref={registrar(id)} data-peca={id}
      style={{...estilo(nome,mapa,dados),opacity:id==="luz" || id==="cordao" || id.startsWith("estrela") ? 0 : 1}}/>;
    return Array.from({length:12},(_,i)=>{
      const x=(i*17%29)/29;
      const y=(i*11%23)/23;
      const esquerda=vertical ? 26+x*35+y*17 : 46+x*9+y*10;
      const topo=vertical ? 47+y*19 : 26+y*47;
      return <span key={i} data-peca="po" ref={registrar(String(i))}
        style={{...estilo(nome,mapa,dados),left:esquerda+"%",top:topo/proporcoes[vertical?"celular":"quarto"]+"%",opacity:0}}/>;
    });
  });
  function desenhar(t:number) {
    const vento=sin(t*1.48)+.32*sin(t*3.1);
    for (const id in objetos) {
      const el=objetos[id];
      if (!el) continue;
      const s=el.style;
      if (id==="luz") s.opacity=String(.39+.21*sin(t*2.2)+.09*sin(t*5.7));
      else if (id==="cordao") s.opacity=String(.41+.32*sin(t*1.84+.9));
      else if (id==="sombra") s.transform=`translateX(${vento*.74}%) skewX(${vento*.9}deg)`;
      else if (id==="cortina") s.transform=`skewX(${sin(t*1.48-.35)*.82+.18*sin(t*3)}deg)`;
      else if (id==="varal") s.transform=`skewX(${vento*1.1}deg) scaleY(${1+.009*sin(t*1.48-.6)})`;
      else if (id==="nuvem") s.transform=`translateX(${sin(t*.27)*9}%)`;
      else if (id==="folhas" || id==="ramo") s.transform=`rotate(${vento*(id==="ramo"?2.4:1.45)}deg)`;
      else if (id.startsWith("estrela")) {
        const i=Number(id.slice(7));
        s.opacity=String(.42+.38*sin(t*(1.6+i*.17)+i*2));
      } else {
        const i=Number(id);
        const f=(t*(.12+i*.004)+i*.347)%1;
        s.transform=`translate(${sin(5*f+i)*140}%,${-480*f}%) scale(${.62+.13*(i%3)})`;
        s.opacity=String(sin(PI*f)**2*.88);
      }
    }
  }
  return {nome,desenhar,partes};
}

export function Ambiente({quintal=false}:{quintal?:boolean}) {
  const {pausa,escuro}=useTurma();
  const media=useMemo(()=>matchMedia("(max-width:600px)"),[]);
  const [pequeno,ajustar]=useState(media.matches);
  const lugar:Lugar=quintal ? pequeno?"patio":"quintal" : pequeno?"celular":"quarto";
  const destino:Cena=`${lugar}-${escuro?"noite":"dia"}`;
  const [base,definir]=useState(destino);
  const [entrada,receber]=useState<Cena>();
  const anterior=useMemo(()=>montarAmbiente(base),[base]);
  const nova=useMemo(()=>entrada && montarAmbiente(entrada),[entrada]);
  const tempo=useRef(0);
  const mistura=useRef(0);
  const frente=useRef<HTMLSpanElement>(null);
  const desenhar=useMemo(()=> (dt:number)=>{
    tempo.current+=dt;
    anterior.desenhar(tempo.current);
    if (!nova || !frente.current) return;
    nova.desenhar(tempo.current);
    // Inverter a troca no meio do gesto conserva a luz daquele instante.
    const sentido=destino===nova.nome?1:-1;
    const f=mistura.current=Math.max(0,Math.min(1,mistura.current+sentido*dt/.6));
    frente.current.style.opacity=String(f*f*(3-2*f));
    if (f===1 || (f===0 && sentido<0)) {
      if (f===1) definir(nova.nome);
      receber(undefined);
      mistura.current=0;
    }
  },[anterior,nova,destino]);
  const {ref,visivel}=usePalco(pausa,desenhar);

  useLayoutEffect(()=>{
    const atualizar=()=>ajustar(media.matches);
    media.addEventListener("change",atualizar);
    return ()=>media.removeEventListener("change",atualizar);
  },[media]);

  useLayoutEffect(()=>{
    const el=ref.current!;
    const proporcao=proporcoes[lugar];
    const dimensionar=()=>{
      const {clientWidth:w,clientHeight:h}=el.parentElement!;
      const largura=Math.max(w,h*proporcao);
      el.style.width=largura+"px";
      el.style.height=largura/proporcao+"px";
      el.style.left=(w-largura)/2+"px";
      el.style.top=(h-largura/proporcao)*(quintal ? .9 : pequeno ? .5 : .6)+"px";
    };
    const tamanho=new ResizeObserver(dimensionar);
    tamanho.observe(el.parentElement!);
    dimensionar();
    return ()=>tamanho.disconnect();
  },[lugar,pequeno,quintal,ref]);

  useLayoutEffect(()=>{
    if (!visivel || pausa || !base.startsWith(lugar)) {
      definir(destino);
      receber(undefined);
      mistura.current=0;
      return;
    }
    if (base===destino || entrada) return;
    let cancelado=false;
    const imagem=new Image();
    imagem.src=fundo(destino);
    imagem.decode().then(()=>{ if (!cancelado) receber(destino); }).catch(()=>{ /* Mantém a pintura anterior. */ });
    return ()=>{ cancelado=true; };
  },[base,destino,entrada,lugar,pausa,visivel]);

  function plano(cena:ReturnType<typeof montarAmbiente>,sobrepor=false) {
    return <span className="plano-turma" key={cena.nome} ref={sobrepor?frente:undefined}
      style={{backgroundImage:camadasDoFundo(cena.nome),backgroundSize:"100% 100%",opacity:sobrepor?0:1}}>
      {visivel && !pausa && <span className="plano-turma" style={{bottom:"auto",aspectRatio:1}}>{cena.partes}</span>}
    </span>;
  }
  return <span aria-hidden="true" className="ambiente animado" ref={ref}>
    {plano(anterior)}{nova && plano(nova,true)}
  </span>;
}
