import {useEffect,useState} from "react";
import {useTurma} from "../componentes/Turma";
import {usarContaAtiva} from "../componentes/AcessoConta";
import {Amostra} from "../inicio/Amostra";
import {Acesso} from "./Acesso";
import {iniciar} from "./PainelConta";
import type {configurarConta} from "./configConta";
import dia from "../arte/casa/biblioteca-alta-dia.webp";
import noite from "../arte/casa/biblioteca-alta-noite.webp";
import gigi from "../arte/turma/caderno-gigi.webp";
import "../inicio/inicio.css";

declare const __CONTA_PED__: ReturnType<typeof configurarConta>;

export default function Login(){
  const {escuro}=useTurma();
  const ativa=usarContaAtiva();
  const [jaEntrou]=useState(ativa);
  const conf=__CONTA_PED__;
  const [cliente,usar]=useState<ReturnType<typeof iniciar>>();
  const [google,disponivel]=useState(false);
  useEffect(()=>{
    if(!conf)return;
    usar(iniciar(conf.url,conf.chave));
    const ac=new AbortController();
    fetch(conf.url+"/auth/v1/settings",{headers:{apikey:conf.chave},signal:ac.signal})
      .then(r=>r.json()).then(s=>disponivel(s.external?.google===true)).catch(()=>{});
    return ()=>ac.abort();
  },[conf]);
  useEffect(()=>{if(ativa)location.replace(jaEntrou?"#/minha-pagina/dados":"#/")},[ativa,jaEntrou]);
  return <div className="entrada-ped">
    <section className="ep-cena" style={{backgroundImage:"url("+(escuro?noite:dia)+")"}}>
      <div className="ep-texto">
        <strong>PED QUESTÕES</strong>
        <h1>Um capítulo por vez, até o TEP.</h1>
        <p>Guarde suas questões favoritas, acompanhe as conquistas e leve seu progresso para outro aparelho.</p>
        <a href="#/treinar">Treinar sem entrar</a>
      </div>
      <img src={gigi} alt="" width="560" height="560"/>
      {cliente?<Acesso cliente={cliente} google={google}/>:<p role="status">{conf?"Abrindo sua conta…":"Acesso à conta indisponível neste ambiente."}</p>}
    </section>
    <section className="ini ep-amostra">
      <div><h2>Experimente uma questão do TEP</h2><p>Responda aqui, sem cadastro. Esta tentativa fica fora do seu desempenho.</p></div>
      <Amostra/>
    </section>
  </div>;
}
