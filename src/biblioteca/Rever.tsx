import {useState} from "react";
import {RotateCcw, BookOpen} from "lucide-react";
import type {Marca} from "./leitor/texto";
import "./rever.css";

type Cartao={livro:string;titulo:string;area:string;marca:Marca};
export function Rever({itens,sair}:{itens:Cartao[];sair:()=>void}){
  const [fila,definir]=useState(itens);
  const [depois,adiar]=useState<Cartao[]>([]);
  const [pos,avancar]=useState(0);
  const [aberto,revelar]=useState(false);
  const atual=fila[pos];
  function proxima(repetir:boolean){
    if(repetir)adiar([...depois,atual]);
    revelar(false);avancar(pos+1);
  }
  function recomecar(cartoes:Cartao[]){
    definir(cartoes);adiar([]);avancar(0);revelar(false);
  }
  return <section className="rever">
    <div><button onClick={sair}>← Biblioteca</button><span>{Math.min(pos+1,fila.length)} de {fila.length}</span></div>
    <h1>Revisar grifos</h1>
    <progress aria-label="Grifos revisados" value={pos} max={fila.length||1}/>
    <article aria-live="polite">
      {atual ? <>
        <span className="etiqueta">{atual.area}</span>
        <h2>{atual.titulo}</h2>
        {atual.marca.nota.trim()?<p>Minha nota · {atual.marca.nota}</p>:<p>O que você lembra deste trecho?</p>}
        {!aberto?<button onClick={()=>revelar(true)}>Mostrar grifo</button>:<>
          <blockquote>{atual.marca.ancora.trechos.map(t=>t.exato).join(" ")}</blockquote>
          <a href={"#/resumos/"+encodeURIComponent(atual.livro)+"/"+encodeURIComponent(atual.marca.id)}><BookOpen size={16}/> Ler no resumo</a>
          <div><button onClick={()=>proxima(true)}>Repetir no fim</button><button onClick={()=>proxima(false)}>Lembrei</button></div>
        </>}
      </>:<>
        <h2>Rodada concluída</h2>
        <p>{fila.length-depois.length} de {fila.length} lembrados.</p>
        <div>{!!depois.length&&<button onClick={()=>recomecar(depois)}>Rever pendentes · {depois.length}</button>}
        <button onClick={()=>recomecar(itens)}><RotateCcw size={16}/> Recomeçar</button></div>
      </>}
    </article>
    <small>Revisão pessoal sem nota. Sair da rodada preserva os grifos e encerra esta seleção.</small>
  </section>
}
