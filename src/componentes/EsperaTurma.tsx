import {useEffect,useState,type CSSProperties} from "react";
import {Animado} from "./Animado";
import {useTurma} from "./Turma";
import type {Quem} from "./Personagem";
import {comecarEspera,emSessao,fraseDaRota} from "./espera";
import "./esperaTurma.css";

/** Antes disso a página costuma chegar: mostrar a cena só faria piscar. */
const ATRASO=200;
const DEMORA=8000;

// Oito quadros de 320 por 320, lado a lado. Sem a tira, vale a pintura animada que já existe.
const tiras=import.meta.glob("../arte/carregar/*.webp",{eager:true,import:"default"}) as Record<string,string>;
const tira=(nome:string)=>tiras["../arte/carregar/"+nome+".webp"];
const daTurma:Record<Quem,string>={gigi:"gigi-livro",pepe:"pepe-ambulancia",tata:"tata-pistas"};

/**
 * O tempo da espera atravessa as etapas (o código da página, depois os dados): a cena não recomeça no meio
 * nem some e volta. `visivel` depois de 200 ms, `demorou` depois de 8 s.
 */
function usarEspera(){
  const [inicio]=useState(()=>comecarEspera.agora());
  const passou=()=>Date.now()-inicio;
  const [visivel,mostrar]=useState(()=>passou()>=ATRASO);
  const [demorou,avisar]=useState(()=>passou()>=DEMORA);
  useEffect(()=>{
    const parar=comecarEspera.entrar(inicio);
    const a=window.setTimeout(()=>mostrar(true),Math.max(0,ATRASO-passou()));
    const b=window.setTimeout(()=>avisar(true),Math.max(0,DEMORA-passou()));
    return ()=>{parar();window.clearTimeout(a);window.clearTimeout(b)};
  },[]);
  return {visivel,demorou};
}

function Demora({tentar}:{tentar?:()=>void}){
  return <div className="et-demora">
    <p>Está demorando mais do que o normal.</p>
    <button type="button" className="botao" onClick={tentar??(()=>location.reload())}>Tentar de novo</button>
  </div>;
}

function Cena({todos}:{todos?:boolean}){
  const {guia}=useTurma();
  const arquivo=(todos?tira("turma-lapis"):undefined)??tira(daTurma[guia]);
  return <div className="et-cena" data-todos={todos||undefined} aria-hidden="true">
    {arquivo?<span className="et-tira" style={{backgroundImage:"url("+arquivo+")"}}/>:
      <Animado compacto personagem={guia} acao={guia==="gigi"?"aceno":"pensa"} tamanho="100%"/>}
  </div>;
}

/**
 * A espera de uma página inteira: uma cena pequena da turma, o que está abrindo, uma frase útil e uma barra discreta.
 * Como em EsperaPixel do Orto, nunca segura a próxima página. A altura fica reservada para o rodapé não subir e descer.
 */
export function EsperaTurma({children,compacta=false,todos,frase,tentar}:{children:string;compacta?:boolean;todos?:boolean;frase?:string;tentar?:()=>void}){
  const {visivel,demorou}=usarEspera();
  return <div className={"et-espera"+(compacta?" et-espera--curta":"")} role="status" data-visivel={visivel}>
    {visivel&&<Cena todos={todos}/>}
    <p className="et-rotulo">{children}</p>
    {visivel&&!compacta&&frase&&!demorou&&<p className="et-frase">{frase}</p>}
    {visivel&&<span className="et-barra" aria-hidden="true"><i/></span>}
    {demorou&&<Demora tentar={tentar}/>}
  </div>;
}

export type Forma="texto"|"lista"|"grade"|"sessao"|"leitura";
const partes:Record<Forma,string[]>={
  texto:["titulo","linha","linha","meia"],
  lista:["titulo","item","item","item","item"],
  grade:["titulo","meia","cartoes"],
  sessao:["faixa","meia","linha","linha","linha","meia","opcao","opcao","opcao","opcao"],
  leitura:["titulo","meia","figura","linha","linha","linha","meia"],
};
/**
 * O contorno do que vai chegar, sem personagem. Para trechos da página e para tudo que é questão:
 * ali o esqueleto fica parado.
 */
export function Esqueleto({children,forma="texto",pagina=false,parado=forma==="sessao",altura,tentar}:{
  children:string; forma?:Forma;
  /** Ocupa a página inteira e reserva a altura dela. */
  pagina?:boolean; altura?:number; tentar?:()=>void;
  /** Sem o pulso de luz: numa questão ou num cartão aberto, nada se mexe. */
  parado?:boolean;
}){
  const {visivel,demorou}=usarEspera();
  return <div className={"et-esqueleto"+(pagina?" et-esqueleto--pagina":"")} role="status" data-forma={forma} data-visivel={visivel}
    data-parado={parado||undefined} style={altura?{minHeight:altura} as CSSProperties:undefined}>
    <span className="so-leitor">{children}</span>
    {demorou&&<Demora tentar={tentar}/>}
    {partes[forma].map((p,i)=>p==="cartoes"?<span key={i} className="et-cartoes" aria-hidden="true">{Array.from({length:6},(_,n)=><i key={n}/>)}</span>:
      <i key={i} className={"et-"+p} aria-hidden="true"/>)}
  </div>;
}

/** A espera certa para o endereço: cena da turma nas páginas, contorno parado quando o que vem é uma questão. */
export function EsperaDaRota({rota}:{rota:string[]}){
  if(emSessao(rota)) return <Esqueleto pagina forma="sessao">Abrindo a questão…</Esqueleto>;
  const {titulo,frase}=fraseDaRota(rota);
  return <EsperaTurma frase={frase} todos={["treinar","provas","simulado-nacional"].includes(rota[0])}>{titulo}</EsperaTurma>;
}
