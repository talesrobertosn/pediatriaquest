import {useState} from "react";
import {Ambiente, Animado, proprias} from "../componentes/Animado";
import {useTurma,nomes} from "../componentes/Turma";
import {Quarto} from "../componentes/Quarto";
import dia from "../arte/casa/quintal-dia.webp";
import noite from "../arte/casa/quintal-noite.webp";
import "./Animacoes.css";

const gestos={propria:"Ação própria",parado:"Parado",aceno:"Aceno",comemora:"Comemora",pensa:"Pensa"};
const legendas={gigi:"Vira a página",pepe:"Empurra a ambulância",tata:"Fareja"};

export default function Animacoes(){
  const {pausa,parar,escuro,trocar}=useTurma();
  const [acao,mudar]=useState<keyof typeof gestos>("propria");
  return <section className="estudio">
    <h1>A turma em movimento</h1>
    <div className="estudio-controles">
      {Object.entries(gestos).map(([id,texto])=><button key={id} aria-pressed={id===acao}
        onClick={()=>mudar(id as keyof typeof gestos)}>{texto}</button>)}
      <button onClick={()=>parar(!pausa)}>{pausa?"Retomar":"Pausar"}</button>
      <button onClick={trocar}>{escuro?"Ver de dia":"Ver à noite"}</button>
    </div>
    <div className="estudio-grade">
      {(["gigi","pepe","tata"] as const).map(p=><figure key={p}>
        <Animado personagem={p} acao={acao==="propria"?proprias[p]:acao} tamanho="100%"/>
        <figcaption><strong>{nomes[p]}</strong>{acao==="propria"?legendas[p]:gestos[acao]}</figcaption>
      </figure>)}
    </div>
    <h2>Gigi Investiga</h2>
    <div className="estudio-grade">
      {([["lupa","Examina"],["aponta","Aponta"],["vitoria","Comemora"]] as const).map(([id,texto])=>
        <figure key={id}><Animado personagem="gigi" acao={id} tamanho="100%"/>
          <figcaption>{texto}</figcaption></figure>)}
    </div>
    <h2>Quarto</h2>
    <div className="palco"><Quarto vitrine/></div>
    <h2>Quintal</h2>
    <div style={{position:"relative",overflow:"hidden"}}><img alt="" width={2172} height={724} loading="lazy" decoding="async" style={{width:"100%",height:"auto",display:"block"}} src={escuro?noite:dia}/><Ambiente quintal/></div>
  </section>;
}
