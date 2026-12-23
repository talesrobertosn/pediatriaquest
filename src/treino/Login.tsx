import {useEffect,useState} from "react";
import {useTurma} from "../componentes/Turma";
import {usarContaAtiva} from "../componentes/AcessoConta";
import {seguirDepoisDeEntrar} from "./depoisDeEntrar";
import {retorno} from "./Conta";
import {mensagemRetorno} from "./retorno";
import {usarOpcaoGoogle} from "./opcaoGoogle";
import {Acesso} from "./Acesso";
import {iniciar} from "./PainelConta";
import type {configurarConta} from "./configConta";
import dia from "../arte/casa/biblioteca-alta-dia.webp";
import noite from "../arte/casa/biblioteca-alta-noite.webp";
import gigi from "../arte/turma/caderno-gigi.webp";
import "../inicio/inicio.css";

declare const __CONTA_PED__: ReturnType<typeof configurarConta>;

// O Vite substitui a constante por um objeto. Fora do componente a referência
// não muda quando o formulário ou a disponibilidade do Google mudam.
const conf=__CONTA_PED__;

export default function Login(){
  const {escuro}=useTurma();
  const ativa=usarContaAtiva();
  const [jaEntrou]=useState(ativa);
  const confirmando=location.hash==="#/conta/confirmando"&&!!retorno;
  const mensagem=mensagemRetorno(location.hash);
  const [cliente,usar]=useState<ReturnType<typeof iniciar>>();
  const google=usarOpcaoGoogle(conf);
  useEffect(()=>{
    if(conf)usar(iniciar(conf.url,conf.chave));
  },[conf]);
  useEffect(()=>{if(ativa&&!confirmando&&(!mensagem||!jaEntrou)){if(jaEntrou)location.replace("#/minha-pagina");else seguirDepoisDeEntrar()}},[ativa,confirmando,mensagem,jaEntrou]);
  return <div className="entrada-ped">
    <section className="ep-cena" style={{backgroundImage:"url("+(escuro?noite:dia)+")"}}>
      <div className="ep-texto">
        <strong>PED QUESTÕES</strong>
        <img src={gigi} alt="" width="560" height="560" decoding="async" {...{fetchpriority:"high"}}/>
        {mensagem&&<p role="alert">{mensagem}</p>}
        <h1>Um capítulo por vez, até o TEP.</h1>
        <p>Entre para salvar seu progresso. A sessão no outro aparelho será encerrada.</p>
        <a href="#/temas">Ver os temas que mais caem</a>
      </div>
      {confirmando?<p role="status" className="ped-acesso">Confirmando o acesso…</p>:
        ativa&&mensagem?<section className="ped-acesso"><p>Já existe uma conta aberta neste navegador.</p>
          <a href="#/minha-pagina">Abrir Minha página</a>{" · "}<a href="#/minha-pagina/dados">Conferir conta e sair</a></section>:
        cliente?<Acesso cliente={cliente} google={google.estado==="ativo"} tentarGoogle={google.estado==="falha"?google.tentar:undefined} inicial={location.hash==="#/conta/criar"?"criar":"entrar"}/>:<p role="status">{conf?"Abrindo sua conta…":"Acesso à conta indisponível neste ambiente."}</p>}
    </section>
  </div>;
}
