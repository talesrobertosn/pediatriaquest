import {useEffect,useState} from "react";
import {useTurma} from "../componentes/Turma";
import {usarContaAtiva} from "../componentes/AcessoConta";
import {Amostra} from "../inicio/Amostra";
import {retorno} from "./Conta";
import {mensagemRetorno} from "./retorno";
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
  const confirmando=location.hash==="#/conta/confirmando"&&!!retorno;
  const mensagem=mensagemRetorno(location.hash);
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
  useEffect(()=>{if(ativa&&!confirmando&&(!mensagem||!jaEntrou))location.replace("#/minha-pagina")},[ativa,confirmando,mensagem,jaEntrou]);
  return <div className="entrada-ped">
    <section className="ep-cena" style={{backgroundImage:"url("+(escuro?noite:dia)+")"}}>
      <div className="ep-texto">
        <strong>PED QUESTÕES</strong>
        {mensagem&&<p role="alert">{mensagem}</p>}
        <h1>Um capítulo por vez, até o TEP.</h1>
        <p>Suas respostas acompanham a conta. Ao entrar aqui, você sai do outro aparelho. O treino sem login fica neste navegador.</p>
        <a href="#/treinar">Treinar sem entrar</a>
      </div>
      <img src={gigi} alt="" width="560" height="560"/>
      {confirmando?<p role="status" className="ped-acesso">Confirmando o acesso…</p>:
        ativa&&mensagem?<section className="ped-acesso"><p>Já existe uma conta aberta neste navegador.</p>
          <a href="#/minha-pagina">Abrir Minha página</a>{" · "}<a href="#/minha-pagina/dados">Conferir conta e sair</a></section>:
        cliente?<Acesso cliente={cliente} google={google}/>:<p role="status">{conf?"Abrindo sua conta…":"Acesso à conta indisponível neste ambiente."}</p>}
    </section>
    <section className="ini ep-amostra">
      <div><h2>Experimente uma questão do TEP</h2><p>Responda aqui, sem cadastro. Esta tentativa fica fora do seu desempenho.</p></div>
      <Amostra/>
    </section>
  </div>;
}
