import {useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {CheckCircle2,Circle,CircleX,ChevronRight,X} from "lucide-react";
import {tabularDialogo} from "../../componentes/usarFocoModal";
import {Esqueleto} from "../../componentes/EsperaTurma";
import {PortaoConta} from "../../componentes/ConviteConta";
import {SaldoCota,usarCota} from "../../componentes/Cota";
import {comTexto,indicadores} from "../../treino/acervo";
import {usarComentario} from "../../treino/comentarios";
import {acrescentar,chaveDados,gravar,lerDados,vigiarConta} from "../../treino/historico";
import {acessoCompleto} from "../../treino/cota";
import {fechado,usarAcesso} from "../../treino/niveis";
import {Comentario} from "../../treino/sessao/Comentario";
import {Figura,FigurasDaQuestao} from "../../treino/sessao/Leitura";
import {TextoEmLinha} from "../../treino/sessao/TextoEditorial";
import {chaveDeCorrecao,confirmar} from "../../treino/sessao/motor";
import type {Questao,Tentativa} from "../../treino/tipos";
import "../../treino/sessao.css";
import "./questoes.css";

export function usarQuestoes(){
  const [indicePronto,confirmarIndice]=useState(false);
  const [banco,definir]=useState(new Map<string,Questao>());
  const [falha,avisar]=useState(false);
  const [pedido,repetir]=useState(0);
  const [fila,abrir]=useState<string[]>([]);
  const [textos,guardar]=useState(new Map<string,Questao>());
  const [semTexto,faltar]=useState(false);
  const [dados,atualizar]=useState(lerDados);
  const acesso=usarAcesso("responder");
  useEffect(()=>{
    let vivo=true;
    avisar(false);
    // As ligações do resumo usam o índice leve. O texto desce quando a pessoa abre a questão.
    indicadores().then(lista=>{
      if(vivo){definir(new Map(lista.map(q=>[q.id,q])));confirmarIndice(true)}
    }).catch(()=>{if(vivo)avisar(true)});
    return ()=>{vivo=false};
  },[pedido]);
  useEffect(()=>{
    faltar(false);
    if(!fila.length)return;
    let vivo=true;
    comTexto(fila).then(lista=>{
      const pedidas=new Set(fila);
      if(vivo)guardar(new Map(lista.filter(q=>pedidas.has(q.id)).map(q=>[q.id,q])));
    }).catch(()=>{if(vivo)faltar(true)});
    return ()=>{vivo=false};
  },[fila,pedido]);
  useEffect(()=>{
    const ler=()=>atualizar(lerDados());
    window.addEventListener("storage",ler);
    window.addEventListener("ped:alteracao",ler);
    return ()=>{window.removeEventListener("storage",ler);window.removeEventListener("ped:alteracao",ler)};
  },[]);
  const respostas=useMemo(()=>new Map((acesso==="livre"?dados.historico:[]).map(t=>[t.id,t])),[dados,acesso]);
  return {banco,indicePronto,textos,semTexto,respostas,fila,abrir,falha,tentar:()=>repetir(n=>n+1)};
}

type Estudo=ReturnType<typeof usarQuestoes>;
const nome=(q:Questao)=>(q.prova.tipo==="simulado"?"Ped Simulados":q.prova.nome)+" · Questão "+q.numero;

export function Lista({ids,estudo}:{ids:string[];estudo:Estudo}){
  const {respostas,abrir,banco}=estudo;
  const faltam=ids.filter(id=>!respostas.has(id));
  if(!ids.length)return null;
  return <details className="lr-links-secao">
    <summary>Questões desta seção</summary>
    {ids.map(id=>{
      const t=respostas.get(id);
      const Icone=!t?Circle:t.certa===false?CircleX:CheckCircle2;
      return <button type="button" key={id} aria-haspopup="dialog" onClick={()=>abrir([id])}>
        {nome(banco.get(id)!)}<span><Icone aria-hidden="true" size={16}/>
          {!t?"Pendente":t.certa===null?"Respondida":t.certa?"Certa":"Errada"}</span>
      </button>;
    })}
    <button className="lr-restantes" type="button" aria-disabled={!faltam.length} onClick={()=>{if(faltam.length)abrir(faltam)}}>
      {faltam.length?"Responder as que faltam":"Todas respondidas"}
    </button>
  </details>;
}

export function PainelQuestoes({estudo}:{estudo:Estudo}){
  const {fila,banco,textos,semTexto,abrir,respostas}=estudo;
  const caixa=useRef<HTMLDialogElement>(null);
  const fechar=()=>abrir([]);
  useLayoutEffect(()=>{
    const el=caixa.current!;
    const origem=document.activeElement;
    const leitor=el.closest(".lr")?.querySelector(".lr-rolagem");
    const x=leitor?.scrollLeft??0,y=leitor?.scrollTop??0;
    el.showModal();
    return ()=>{
      el.close();
      if(origem instanceof HTMLElement&&origem.isConnected)origem.focus({preventScroll:true});
      leitor?.scrollTo(x,y);
    };
  },[]);
  const [pos,mudar]=useState(0);
  const atual=banco.get(fila[pos])!, pronta=textos.get(fila[pos]);
  useLayoutEffect(()=>{caixa.current!.scrollTop=0;caixa.current!.querySelector("button")?.focus({preventScroll:true})},[pos]);
  return <dialog className="lr-prova ped-sessao" ref={caixa} aria-labelledby="lr-prova-titulo"
    onCancel={fechar} onKeyDown={e=>{if(e.target instanceof Element&&e.target.closest("dialog")===e.currentTarget)tabularDialogo(e)}}
    onClick={e=>{if(e.target===e.currentTarget)fechar()}}>
    <header><h2 id="lr-prova-titulo">{nome(atual)}{fila.length>1&&<small>{pos+1} de {fila.length}</small>}</h2>
      <button type="button" aria-label="Fechar questão" onClick={fechar}><X/></button></header>
    {pronta?<Item key={atual.id} q={pronta} anterior={respostas.get(atual.id)}
      avancar={pos+1<fila.length?()=>mudar(pos+1):undefined} fechar={fechar}/>:
      semTexto?<p role="alert">Não foi possível abrir a questão. <button type="button" onClick={estudo.tentar}>Tentar de novo</button></p>:
      <Esqueleto forma="sessao" altura={420} tentar={estudo.tentar}>Abrindo a questão…</Esqueleto>}
  </dialog>;
}

function Item({q,anterior,avancar,fechar}:{q:Questao;anterior?:Tentativa;avancar?:()=>void;fechar:()=>void}){
  const [valor,escolher]=useState("");
  const [portao,pedir]=useState(false);
  const [falha,avisar]=useState(false);
  const [mostrar,revelar]=useState(false);
  const [vigente]=useState(()=>vigiarConta());
  const inicio=useRef(Date.now()),aberta=useRef(inicio.current);
  const cota=usarCota("questao");
  useEffect(()=>{
    let oculto=0;
    function visibilidade(){
      if(document.hidden)oculto=Date.now();
      else if(oculto){inicio.current+=Date.now()-oculto;oculto=0}
    }
    document.addEventListener("visibilitychange",visibilidade);
    return ()=>document.removeEventListener("visibilitychange",visibilidade);
  },[]);
  const resultado=useRef<HTMLDivElement>(null);
  const comentario=useRef<HTMLDivElement>(null);
  const alternativas=q.alternativas??[],letras=q.letras??"ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const chave=chaveDeCorrecao(q);
  const rotulo=!q.gabarito&&q.provavel?"Resposta provável":q.prova.tipo==="objetiva"&&q.prova.ano===2021?"Chave provisória":"Gabarito";
  const comentado=usarComentario(q,!!anterior&&mostrar);
  useLayoutEffect(()=>{
    const el=mostrar?comentario.current:valor&&anterior?resultado.current:null;
    if(el){el.focus({preventScroll:true});el.scrollIntoView({block:"nearest"})}
  },[mostrar,anterior]);
  async function responder(){
    if(!valor||anterior||!vigente())return;
    if(fechado("responder")){pedir(true);return}
    if(acessoCompleto()!==true){
      const pode=await cota.pedir([{id:q.id,semente:"leitor|"+aberta.current}]);
      if(!pode?.has(q.id)||!vigente()) return;
    }
    const agora=Date.now(),antes=lerDados();
    const dados=acrescentar(antes,[confirmar(q,{valor,tempo:agora-inicio.current},"treino",agora)]);
    if(!gravar(chaveDados,dados)){avisar(true);return}
    avisar(false);
    window.dispatchEvent(new CustomEvent("ped:alteracao",{detail:{antes,dados}}));
  }
  return <div className="lr-corpo-prova">
    <p className="lr-enunciado"><TextoEmLinha texto={q.enunciado??""}/></p>
    {q.imagem&&<Figura tamanho={q.tamanhoImagem} url={import.meta.env.BASE_URL+"provas/"+q.imagem} indice={q.numero}/>}
    <FigurasDaQuestao q={q}/>
    <div className="lr-alternativas" role="group" aria-label="Alternativas">
      {alternativas.map((texto,i)=>{
        const letra=letras[i],sua=(anterior?.resposta??valor)===letra;
        return <button key={letra} type="button" disabled={!!anterior} aria-pressed={sua} onClick={()=>escolher(letra)}>
          <b>{letra}</b><span><TextoEmLinha texto={texto}/>{anterior&&sua&&<strong>Sua resposta</strong>}</span>
        </button>;
      })}
    </div>
    {falha&&<p role="alert">Não foi possível salvar a resposta. Tente novamente.</p>}
    {!anterior?<button className="lr-confirmar" type="button" disabled={!valor} onClick={()=>void responder()}>Responder</button>:<>
      <div ref={resultado} tabIndex={-1} className="lr-resultado" role="status">
        <strong>{anterior.certa===null?"Resposta registrada":anterior.certa?"Você acertou":"Você errou"}</strong>
        {chave?<p>{rotulo} · {chave}. <TextoEmLinha texto={alternativas[letras.indexOf(chave)]??""}/></p>:<p>Sem gabarito confirmado.</p>}
      </div>
      <div className="lr-acoes">
        <button type="button" aria-expanded={mostrar} onClick={()=>revelar(!mostrar)}>{mostrar?"Ocultar comentário":"Ver comentário completo"}</button>
        <button type="button" className="lr-confirmar" onClick={avancar??fechar}>{avancar?"Próxima questão":"Voltar à leitura"}<ChevronRight/></button>
      </div>
      {mostrar&&<div tabIndex={-1} ref={comentario}>
        <Comentario q={q} comentario={comentado.comentario} estado={comentado.estado} tentar={comentado.tentar}
          escolhida={anterior.resposta} alternativas={alternativas} originais={letras} ordem={null}/>
      </div>}
    </>}
    <SaldoCota tipo="questao"/>{cota.janela}
    {portao&&<PortaoConta fechar={()=>pedir(false)} destino={{rota:location.hash.slice(1),escolha:{id:q.id,valor}}}/>}
  </div>;
}
