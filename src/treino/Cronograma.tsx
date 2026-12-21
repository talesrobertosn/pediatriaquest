import {useEffect,useMemo,useState} from "react";
import {chaveDoDia,msAteAmanha} from "../util/dia";
import {gravar} from "./historico";
import {chaveRitmo,lerPlano,normalizar,type Plano} from "./ritmo";
import {roteiro} from "./plano/roteiro";
import type {PainelProps} from "./tipos";
import {gravarPainel,lerPainel,type Painel} from "./cronograma/apoio";
import {Formulario} from "./cronograma/Formulario";
import {Visao} from "./cronograma/Visao";
import "./cronograma.css";

const temPlano=()=>{try{return localStorage.getItem(chaveRitmo)!==null}catch{return true}};

/**
 * Cronograma do TEP. Sem plano salvo, abre as quatro perguntas; com plano, o painel.
 * O plano continua em ped:ritmo:v1 no formato de sempre. As preferências desta tela ficam em ped:cronograma:v1.
 */
export function Cronograma({dados,questoes,iniciar}:PainelProps){
  const [plano,definir]=useState(lerPlano);
  const [painel,definirPainel]=useState(lerPainel);
  const [editando,editar]=useState(()=>!temPlano());
  const [criado,criar]=useState(temPlano);
  const [erro,avisar]=useState(false);
  const [agora,atualizar]=useState(Date.now);
  useEffect(()=>{
    const recarregar=()=>atualizar(Date.now());
    const timer=setInterval(recarregar,60000);
    const virada=setTimeout(recarregar,msAteAmanha()+100);
    window.addEventListener("focus",recarregar);
    return ()=>{clearInterval(timer);clearTimeout(virada);window.removeEventListener("focus",recarregar)};
  },[]);
  const p=useMemo(()=>roteiro(questoes,dados,plano,agora),[questoes,dados,plano,agora]);
  function aoPainel(parte:Partial<Painel>){
    const novo={...painel,...parte};
    gravarPainel(novo);definirPainel(novo);
  }
  function salvar(novo:Plano,fechar=true){
    if(!gravar(chaveRitmo,novo)){avisar(true);return}
    avisar(false);definir(novo);
    if(!criado){criar(true);if(!painel.inicio) aoPainel({inicio:chaveDoDia(agora)})}
    if(fechar){editar(false);window.scrollTo(0,0)}
  }
  function abandonar(){
    if(!window.confirm("Abandonar o seu cronograma?\n\nO plano volta ao começo, onde dá para montar outro quando quiser. Suas respostas, o desempenho e as revisões continuam salvos.")) return;
    try{localStorage.removeItem(chaveRitmo)}catch{/* sem armazenamento, o plano já não estava salvo */}
    const limpo={tour:painel.tour};
    gravarPainel(limpo);definirPainel(limpo);
    definir(lerPlano());criar(false);editar(true);window.scrollTo(0,0);
  }
  if(editando) return <Formulario questoes={questoes} dados={dados} atual={plano} agora={agora} erro={erro}
    aoSalvar={salvar} aoCancelar={criado?()=>{avisar(false);editar(false)}:undefined}/>;
  return <>
    {erro && <p className="cg-nota cg-nota--erro" role="alert">Não foi possível salvar o ajuste neste navegador.</p>}
    <Visao p={p} plano={plano} questoes={questoes} dados={dados} agora={agora} painel={painel} aoPainel={aoPainel} iniciar={iniciar}
      aoAjustar={()=>{editar(true);window.scrollTo(0,0)}} aoMudar={parte=>salvar(normalizar({...plano,...parte}),false)} aoAbandonar={abandonar}/>
  </>;
}
