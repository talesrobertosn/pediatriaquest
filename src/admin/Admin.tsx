import {tabularDialogo} from "../componentes/usarFocoModal";
import {Pessoas,Movimento} from "./Estudo";
import { useEffect, useRef, useState } from "react";
import { iniciar } from "../treino/PainelConta";
import type { configurarConta } from "../treino/configConta";
import "./painel.css";

declare const __CONTA_PED__: ReturnType<typeof configurarConta>;
import {numero,texto,valido,type Indicadores} from "./indicadores";
import {Avisos} from "./EditorAviso";
import {Simulados} from "./Simulados";
import {Acervo} from "./Acervo";
import {EditorQuestao} from "./questoes/EditorQuestao";
import {NotasComentarios} from "./NotasComentarios";
import gigi from "../arte/turma/caderno-gigi.webp";
type Estado = "carregando" | "restrito" | "indisponivel" | Indicadores;

export default function Admin(){
  const [estado, mostrar] = useState<Estado>("carregando");
  const [vez, atualizar] = useState(0);
  useEffect(()=>{
    const conf = __CONTA_PED__;
    if(!conf){ mostrar("indisponivel"); return; }
    const cliente = iniciar(conf.url, conf.chave);
    let sequencia = 0;
    let timer:number | undefined;
    let aberto:string | undefined;
    const {data} = cliente.auth.onAuthStateChange((_,sessao)=>{
      const atual = ++sequencia;
      window.clearTimeout(timer);
      if(!sessao){ aberto=undefined; mostrar("restrito"); return; }
      // O Auth avisa de novo ao renovar o acesso e ao voltar para a aba. Na mesma conta, confere sem fechar o painel:
      // desmontar aqui apagaria o que está sendo escrito no editor.
      const mesma = aberto===sessao.user.id;
      if(!mesma) mostrar("carregando");
      // Consultar fora do callback do Auth para não bloquear a troca de sessão.
      timer = window.setTimeout(async ()=>{
        try {
          const resposta = await cliente.rpc("ped_painel");
          if(atual !== sequencia) return;
          const d = resposta.data;
          if(resposta.error?.code === "42501"){ aberto=undefined; mostrar("restrito"); }
          else if(resposta.error || !valido(d)){ if(!mesma) mostrar("indisponivel"); }
          else { aberto=sessao.user.id; mostrar(d); }
        } catch { if(atual === sequencia && !mesma) mostrar("indisponivel"); }
      },0);
    });
    return ()=>{ sequencia++; window.clearTimeout(timer); data.subscription.unsubscribe(); };
  },[vez]);
  const recarregar = ()=>{ mostrar("carregando"); atualizar(n=>n+1); };
  if(typeof estado==="string") return <section aria-live="polite">
    <h1>{estado==="carregando"?"Verificando acesso…":estado==="restrito"?"Acesso restrito":"Página indisponível"}</h1>
    {estado==="indisponivel" && <button className="botao" onClick={recarregar}>Tentar novamente</button>}
    <a href="#/">Voltar ao início</a>
  </section>;
  return <Painel dados={estado} atualizar={recarregar}/>;
}

const partes=[
  {id:"comando",nome:"Agora",descricao:"Visão geral do Ped Questões",busca:"administração painel gráfico cadastros acessos"},
  {id:"usuarios",nome:"Pessoas",descricao:"Cadastros, acessos e cópias na nuvem",busca:"usuários backup contas ficha nome exportar CSV"},
  {id:"questoes",nome:"Questões",descricao:"Catálogo de provas e cobertura da correção",busca:"histórico edições conteúdo estudo TEP discursivas gabaritos"},
  {id:"notas",nome:"Notas e relatos",descricao:"Notas dos comentários e erros relatados",busca:"avaliação comentário nota faixa prioridade triagem visto resolvido relato erro mensagem"},
  {id:"simulados",nome:"Simulados",descricao:"Montar simulado do TEP",busca:"sorteio edição mensal prova temas"},
  {id:"aviso",nome:"Avisos",descricao:"Preparar aviso de topo",busca:"comunicação mensagem faixa novidade"}
];
const link=(id:string)=>id==="comando"?"#/admin":"#/admin/"+id;

function Painel({dados:d,atualizar}:{dados:Indicadores;atualizar:()=>void}){
  const [,area,detalhe]=location.hash.slice(2).split("/");
  const atual=partes.find(p=>p.id===area)??partes[0];
  const questao=atual.id==="questoes"&&detalhe?decodeURIComponent(detalhe):"";
  const [busca,buscar]=useState("");
  const caixa=useRef<HTMLDialogElement>(null);
  const campo=useRef<HTMLInputElement>(null);
  function abrir(){
    buscar("");
    caixa.current?.showModal();
    campo.current?.focus();
  }
  useEffect(()=>{
    function atalho(e:KeyboardEvent){
      if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==="k"&&!document.querySelector("dialog[open]")){
        e.preventDefault();abrir();
      }
    }
    window.addEventListener("keydown",atalho,true);
    return ()=>window.removeEventListener("keydown",atalho,true);
  },[]);
  const resultados=partes.filter(p=>texto(p.nome+" "+p.descricao+" "+p.busca).includes(texto(busca)));
  const itens=[
    ["Contas cadastradas",d.cadastros,"Inclui contas da equipe."],
    ["Acessos recentes",d.recentes,"Contas com login nos últimos sete dias."],
    ["Cópias na nuvem",d.copias,numero(d.cadastros-d.copias)+" contas sem cópia no Ped."]
  ] as const;
  return <section className="ped-admin">
    <div className="pa-topo">
      <img src={gigi} alt="" width="90" height="90" decoding="async" loading="lazy"/>
      <div><small>Administração do Ped Questões</small><h1>{atual.nome}</h1></div>
      <button className="botao" onClick={abrir} aria-keyshortcuts="Control+k Meta+k">Buscar no painel <kbd>Ctrl K</kbd></button>
    </div>
    <div className="pa-corpo">
      <nav aria-label="Administração">{partes.map(p=><a key={p.id} href={link(p.id)} aria-current={p===atual?"page":undefined}>{p.nome}</a>)}</nav>
      <div>
        <div className="pa-linha"><h2>{questao?"Editar questão":atual.descricao}</h2>{atual.id!=="aviso"&&!questao&&<button className="botao" onClick={atualizar}>Atualizar</button>}</div>
        {atual.id==="notas"?<NotasComentarios key={d.atualizado}/>:atual.id==="simulados"?<Simulados/>:atual.id==="aviso"?<Avisos/>:questao?<EditorQuestao key={questao} id={questao}/>:atual.id==="questoes"?<Acervo/>:<>
          <p>Atualizado em {new Date(d.atualizado).toLocaleString("pt-BR")}</p>
          {atual.id==="comando"?<>
            <div className="pa-cards">{itens.map(([titulo,valor,nota])=><article key={titulo}>
              <h3>{titulo}</h3><strong>{numero(valor)}</strong><p>{nota}</p>
            </article>)}</div>
            <Movimento/>
            <div className="pa-caminhos">{partes.slice(1).map(p=><a key={p.id} href={link(p.id)}>{p.nome}<small>{p.descricao}</small></a>)}</div>
          </>:<>
            <Pessoas id={detalhe}/>
            {!detalhe&&<>
            {d.cadastros===0?<p>Ainda não há contas cadastradas.</p>:itens.slice(1).map(([titulo,valor,nota])=>
              <article key={titulo}>
                <h3>{titulo}</h3>
                <strong>{(valor/d.cadastros).toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:1})}</strong>
                <span> de {numero(d.cadastros)} contas</span>
                <progress aria-label={titulo} value={valor} max={d.cadastros}/>
                <p>{numero(valor)} de {numero(d.cadastros)} · {nota}</p>
              </article>)}
            <p>Os grupos podem se sobrepor. Os totais incluem a equipe.</p></>}
          </>}
        </>}
      </div>
    </div>
    <dialog onKeyDown={tabularDialogo} ref={caixa} aria-label="Buscar no painel">
      <form onSubmit={e=>{e.preventDefault();if(resultados.length){caixa.current?.close();location.hash=link(resultados[0].id)}}}>
        <label>Buscar no painel<input ref={campo} type="search" value={busca} onChange={e=>buscar(e.target.value)}/></label>
        {resultados.map(p=><a key={p.id} href={link(p.id)} onClick={()=>caixa.current?.close()}>{p.nome}<small>{p.descricao}</small></a>)}
        {!resultados.length&&<p role="status">Nenhuma área encontrada.</p>}
        <button className="botao" type="button" onClick={()=>caixa.current?.close()}>Fechar</button>
        <button hidden type="submit">Abrir</button>
      </form>
    </dialog>
  </section>;
}
