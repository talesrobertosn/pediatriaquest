import { useMemo, useState, useLayoutEffect, type CSSProperties } from "react";
import mapas from "../arte/animada/pivos.json";
import { usePalco } from "../arte/animada/relogio";
import { useTurma } from "./Turma";
import type { Quem } from "./Personagem";
import "./Animado.css";

export type Acao = "parado" | "aceno" | "comemora" | "pensa" | "pagina" | "ambulancia" | "fareja"
  | "lupa" | "aponta" | "vitoria";
type Folha = { lado: number; altura: number; pecas: Record<string, number[]> };
const arquivos = import.meta.glob("../arte/animada/*.webp", { eager: true, import: "default" }) as Record<string,string>;
export const proprias = {gigi:"pagina",pepe:"ambulancia",tata:"fareja"} as const;
const poses = {lupa:"investiga-lupa",aponta:"investiga-aponta",vitoria:"investiga-comemora"};
const {sin, PI} = Math;
const pulso = (t:number, inicio:number, fim:number) =>
  t <= inicio || t >= fim ? 0 : sin(PI*(t-inicio)/(fim-inicio))**2;

function desenho(quem:Quem, acao:Acao) {
  if (quem==="gigi" && (acao==="lupa" || acao==="aponta" || acao==="vitoria")) return poses[acao];
  return ["aceno","comemora","pensa"].includes(acao) ? quem+"-"+acao : quem;
}

function estilo(nome:string, {lado,altura}:Folha, [l,t,w,h,px,py,x,y]:number[]):CSSProperties {
  return {
    left:100*l/lado+"%", top:100*t/lado+"%", width:100*w/lado+"%", height:100*h/lado+"%",
    transformOrigin:100*(px-l)/w+"% "+100*(py-t)/h+"%",
    backgroundImage:"url("+arquivos["../arte/animada/"+nome+".webp"]+")",
    backgroundSize:200*lado/w+"% "+100*altura/h+"%",
    backgroundPosition:100*x/(2*lado-w)+"% "+100*y/(altura-h)+"%"
  };
}

function montar(quem:Quem, acao:Acao, nome:string) {
  const mapa:Folha = mapas[nome as keyof typeof mapas];
  const partes:Record<string,HTMLElement|null> = {};
  const ligar = (id:string) => (el:HTMLElement|null) => { partes[id]=el; };
  const mover = (id:string, valor:string) => { if(partes[id]) partes[id].style.transform=valor; };
  const opacidade = (id:string, valor:number) => { if(partes[id]) partes[id].style.opacity=String(valor); };
  const girar = (id:string, angulo:number) => mover(id,`rotate(${angulo}deg)`);
  const deslocar = (x:number,y:number) => `translate(${x}%,${y}%)`;
  let t=0, piscar=1.6+Math.random()*2, anterior=-1;
  const festa=acao==="comemora" || acao==="vitoria";
  const ritmo={gigi:1.65,pepe:2.4,tata:1.42}[quem];

  function desenhar(dt:number) {
    t+=dt;
    const ar=sin(t*ritmo);
    const u=t%3.9;
    const gesto=-.18*pulso(u,0,.35)+pulso(u,.24,1.58)-.1*pulso(u,1.5,1.95);
    const alegria=festa ? gesto+.58*pulso(u,1.55,2.34) : 0;
    const olhar=acao==="pensa" ? 5*pulso(t%5,.3,3.8) : 0;
    const vira=acao==="pagina" ? pulso(t%5,.6,2.45) : 0;
    const empurra=acao==="ambulancia" ? pulso(t%4,.46,3.6)-.13*pulso(t%4,0,.52) : 0;
    const cheira=acao==="fareja" ? pulso(t%5,.36,3.6)*(1+.18*sin(t*14)) : 0;
    mover("tronco",`scaleY(${1+.012*ar+.035*alegria}) rotate(${.36*ar+olhar*.37}deg)`);
    mover("rosto",deslocar(0,-.7*cheira)+` rotate(${ar*.65+olhar*.45-2*vira+1.6*cheira-empurra}deg)`);
    girar("orelha",sin(t*15)*pulso(t%4.7,2,2.8)*4+ar);
    girar("cauda",(quem==="tata" ? 1 : 7)*sin(ritmo*t-.8)+cheira*1.1);
    if (t>piscar+.17) piscar=t+1.9+Math.random()*4;
    opacidade("olhos",t>=piscar && t<piscar+.13 ? 1 : 0);
    mover("boca",`scaleY(${1+.04*ar+.08*alegria})`);
    mover("nariz",`scale(${1+.09*cheira})`);
    if (acao==="aceno") {
      girar("braco",(quem==="gigi"?1:-1)*gesto*(4+sin(t*14)*4));
    } else if (acao==="vitoria") {
      girar("braco",4*alegria);
      girar("outro",-4*alegria);
    } else if (nome.startsWith("investiga")) girar("braco",(acao==="lupa"?-2:4)*gesto);
    else if (quem==="pepe" && nome==="pepe") mover("braco",`rotate(${10*empurra}deg)`);
    if (quem==="pepe") mover("objeto",deslocar(-8*empurra,0));
    mover("trofeu",`scaleY(${1+.017*alegria})`);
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

  function pintura(id:string, folha:Folha) {
    const {pecas,lado}=folha;
    const rosto=["cabeca","olhos","orelha","boca","nariz"];
    const parte=(chave:string) => {
      if(chave.startsWith("folha") && acao!=="pagina") return null;
      return <span key={chave} data-peca={chave} ref={ligar(chave)}
        style={estilo(id,folha,pecas[chave])}/>;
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
    {pintura(nome,mapa)}
  </span>;
  return {desenhar, camadas};
}

export function Animado({personagem,acao="parado",tamanho=160,quieto=false}:{
  personagem:Quem; acao?:Acao; tamanho?:number|string; quieto?:boolean
}) {
  const pausa=useTurma().pausa || quieto;
  const nome=desenho(personagem,acao);
  const {desenhar,camadas}=useMemo(()=>montar(personagem,acao,nome),[personagem,acao,nome]);
  const {ref,visivel}=usePalco(pausa,desenhar);
  return <span ref={ref} className="personagem animado" aria-hidden="true"
    data-ator={personagem} data-acao={acao} style={{aspectRatio:nome==="investiga-aponta" || nome==="investiga-comemora" ? "823/900" : undefined,"--largura":typeof tamanho==="number"?tamanho+"px":tamanho} as CSSProperties}>
    {visivel && <span key={nome+acao+pausa} className="plano-turma" style={{bottom:"auto",aspectRatio:1}}>{camadas}</span>}
  </span>;
}

const cenas = {
  quarto:{proporcao:1168/657, topo:.6, estrelas:[[31,13],[34,16],[40,21],[37,11],[28,17]], foco:[48,49]},
  celular:{proporcao:9/16, topo:.5, estrelas:[[40,15],[46,18],[37,20],[39,23]], foco:[51,40]},
  quintal:{proporcao:3, topo:.9, estrelas:[[49,20],[54,10],[61,22],[73,9],[81,18]], foco:[32,59]}
};
type Lugar=keyof typeof cenas;

function montarAmbiente(lugar:Lugar, noite:boolean) {
  const chave=`${lugar}-${noite?"noite":"dia"}` as const;
  const mapa:Folha=mapas[chave];
  const {estrelas,foco,proporcao}=cenas[lugar];
  const objetos:Record<string,HTMLElement|null>={};
  const registrar=(id:string)=>(el:HTMLElement|null)=>{objetos[id]=el;};
  const motas=Array.from({length:12},(_,i)=>[
    foco[0]+(i*13%29-14)*(lugar==="celular"?1.8:1),
    foco[1]+(i*17%35-17)
  ]);
  let t=0;
  function desenhar(dt:number){
    t+=dt;
    const vento=sin(t*1.5)+.4*sin(t*3.2);
    for(const [id,el] of Object.entries(objetos)){
      if(!el) continue;
      const s=el.style;
      if(id==="luz") s.opacity=String(.52+.18*sin(t*4.3)+.07*sin(t*10));
      else if(id==="sombra") s.transform=`translateX(${vento*1.3}%) skewX(${vento}deg)`;
      else if(id==="cortina") s.transform=`skewX(${sin(t*1.54)*2}deg)`;
      else if(id==="folhas" || id==="ramo") s.transform=`rotate(${vento*(id==="ramo"?4:2.1)}deg)`;
      else if(id==="pipa" || id==="outra") s.transform=`translate(${sin(t)*4}%,${sin(t*1.4+id.length)*10}%) rotate(${vento*4}deg)`;
      else if(id.startsWith("estrela")) s.opacity=String(.42+.38*sin(t*1.7+Number(id.slice(7))*2));
      else {
        const i=Number(id);
        const f=(t*(.12+i*.004)+i*.347)%1;
        s.transform=`translate(${sin(5*f+i)*9}px,${-34*f}px)`;
        s.opacity=String(sin(PI*f)**2*.73);
      }
    }
  }
  const conteudo=<span className="plano-turma" style={{height:"auto",bottom:"auto",aspectRatio:1}}>
    {Object.entries(mapa.pecas).map(([id,dados])=><span key={id} ref={registrar(id)} data-peca={id}
      style={estilo(chave,mapa,dados)}/>)}
    {(noite?estrelas:motas).map(([x,y],i)=><span key={i} className={noite?"cintila":"poeira"}
      ref={registrar((noite?"estrela":"")+i)} style={{left:x+"%",top:y/proporcao+"%"}}/>)}
  </span>;
  return {conteudo,desenhar};
}

export function Ambiente({quintal=false}:{quintal?:boolean}) {
  const {pausa,escuro}=useTurma();
  const [lugar,definir]=useState<Lugar>(quintal?"quintal":"quarto");
  const {desenhar,conteudo}=useMemo(()=>montarAmbiente(lugar,escuro),[lugar,escuro]);
  const {ref,visivel}=usePalco(pausa,desenhar);
  useLayoutEffect(()=>{
    const el=ref.current!;
    const media=matchMedia("(max-width:600px)");
    const ajustar=()=>{
      const cena=quintal?"quintal":media.matches?"celular":"quarto";
      definir(cena);
      const {proporcao,topo}=cenas[cena];
      const {clientWidth:w,clientHeight:h}=el.parentElement!;
      const largura=Math.max(w,h*proporcao);
      el.style.width=largura+"px";
      el.style.height=largura/proporcao+"px";
      el.style.left=(w-largura)/2+"px";
      el.style.top=(h-largura/proporcao)*topo+"px";
    };
    const tamanho=new ResizeObserver(ajustar);
    tamanho.observe(el.parentElement!);
    media.addEventListener("change",ajustar);
    ajustar();
    return ()=>{tamanho.disconnect();media.removeEventListener("change",ajustar)};
  },[quintal,ref]);
  return <span aria-hidden="true" className="ambiente animado" ref={ref}>{visivel&&!pausa&&conteudo}</span>;
}
