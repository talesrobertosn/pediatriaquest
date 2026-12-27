import {Brisa} from "../componentes/Brisa";
import {useEffect,useState} from "react";
import {useTurma} from "../componentes/Turma";
import {usarContaAtiva} from "../componentes/AcessoConta";
import {seguirDepoisDeEntrar} from "./depoisDeEntrar";
import {retorno} from "./Conta";
import {mensagemRetorno} from "./retorno";
import {usarOpcaoGoogle} from "./opcaoGoogle";
import {Acesso} from "./Acesso";
import {iniciar} from "./PainelConta";
import {fraseGratis} from "./cota";
import type {configurarConta} from "./configConta";
import dia from "../arte/casa/biblioteca-alta-dia.webp";
import noite from "../arte/casa/biblioteca-alta-noite.webp";
import {Animado} from "../componentes/Animado";
import {EsperaTurma} from "../componentes/EsperaTurma";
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
  const [criando,mudarModo]=useState(location.hash==="#/conta/criar");
  const [cliente,usar]=useState<ReturnType<typeof iniciar>>();
  const google=usarOpcaoGoogle(conf);
  useEffect(()=>{
    if(conf)usar(iniciar(conf.url,conf.chave));
  },[conf]);
  useEffect(()=>{if(ativa&&!confirmando&&(!mensagem||!jaEntrou)){if(jaEntrou)location.replace("#/minha-pagina");else seguirDepoisDeEntrar()}},[ativa,confirmando,mensagem,jaEntrou]);
  return <div className="entrada-ped">
    <section className="ep-cena" style={{backgroundImage:"url("+(escuro?noite:dia)+")"}}>
      <Brisa tipo="luz"/><div className="ep-texto">
        <strong>PED QUESTÕES</strong>
        {mensagem&&<p role="alert">{mensagem}</p>}
        {criando?<><h1>Comece grátis hoje.</h1>
          <p>O Ped Questões é um banco de questões de pediatria. Crie a conta, responda e veja o gabarito na hora. {fraseGratis}</p></>:
        <><h1>Um capítulo por vez, até o TEP.</h1>
          <p>O Ped Questões é um banco de questões de pediatria. Entre para salvar seu progresso. A sessão no outro aparelho será encerrada.</p></>}
        <a href="#/temas">Ver os temas que mais caem</a>
        <Animado personagem="gigi" acao="pagina" tamanho="100%"/>
      </div>
      {confirmando?<div className="ped-acesso"><EsperaTurma compacta>Confirmando o acesso…</EsperaTurma></div>:
        ativa&&mensagem?<section className="ped-acesso"><p>Já existe uma conta aberta neste navegador.</p>
          <a href="#/minha-pagina">Abrir Minha página</a>{" · "}<a href="#/minha-pagina/dados">Conferir conta e sair</a></section>:
        cliente?<Acesso cliente={cliente} google={google.estado==="ativo"} tentarGoogle={google.estado==="falha"?google.tentar:undefined} inicial={location.hash==="#/conta/criar"?"criar":"entrar"} aoMudarModo={mudarModo}/>:<div className="ped-acesso">{conf?<EsperaTurma compacta>Abrindo sua conta…</EsperaTurma>:<p role="status">Acesso à conta indisponível neste ambiente.</p>}</div>}
    </section>
  </div>;
}
