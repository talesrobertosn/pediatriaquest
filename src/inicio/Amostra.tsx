import {useEffect,useRef,useState} from "react";
import {ArrowRight,Check,X} from "lucide-react";
import {PortaoConta} from "../componentes/ConviteConta";
import {exigeConta} from "../treino/situacaoConta";
import {amostraDoDia,type Amostra as Dados} from "./dados";

const LETRAS="ABCDE";

/**
 * Uma questão real do TEP na página inicial. O visitante lê e marca; para responder, entra na conta e volta para esta
 * mesma questão, com a alternativa marcada (como no Orto). Sem servidor de contas, responde ali mesmo, fora do histórico. `aoMudar` avisa a página para a turma sossegar enquanto a questão
 * está em jogo e voltar quando ela é respondida.
 */
export function Amostra({aoMudar}:{aoMudar?:(estado:{emJogo:boolean;acertou:boolean|null})=>void}){
  const [amostra,definir]=useState<Dados|null>(null);
  const [falhou,falhar]=useState(false);
  const [marcada,marcar]=useState<string|null>(null);
  const [escolhida,escolher]=useState<string|null>(null);
  const [portao,abrirPortao]=useState(false);
  const [visivel,ver]=useState(false);
  const caixa=useRef<HTMLElement>(null);
  const veredito=useRef<HTMLParagraphElement>(null);

  useEffect(()=>{
    let ativo=true;
    const carregar=()=>amostraDoDia().then(a=>{if(ativo)definir(a)},()=>{if(ativo)falhar(true)});
    if(typeof IntersectionObserver==="undefined"){carregar();return ()=>{ativo=false}}
    const observador=new IntersectionObserver(([item])=>{
      if(item.isIntersecting){observador.disconnect();carregar()}
    },{rootMargin:"160px"});
    observador.observe(caixa.current!);
    return ()=>{ativo=false;observador.disconnect()};
  },[]);
  useEffect(()=>{
    if(typeof IntersectionObserver==="undefined")return;
    const observador=new IntersectionObserver(([item])=>ver(item.intersectionRatio>=.35),{threshold:[0,.35,.7]});
    observador.observe(caixa.current!);
    return ()=>observador.disconnect();
  },[]);
  const respondida=marcada!==null;
  const acertou=respondida?marcada===amostra?.gabarito:null;
  useEffect(()=>{aoMudar?.({emJogo:visivel&&!!amostra&&!respondida,acertou})},[visivel,amostra,respondida,acertou,aoMudar]);
  useEffect(()=>{if(respondida)veredito.current?.focus()},[respondida]);

  const topo=<figcaption className="ini-amostra__topo">
    <span className="ini-selo">Experimente agora</span>
    <span className="ini-amostra__prova">{amostra?amostra.prova.nome+" · Questão "+amostra.numero:"Uma questão do TEP"}</span>
  </figcaption>;

  if(!amostra) return <figure ref={caixa} className="ini-amostra" aria-label="Questão de amostra para responder" aria-busy={!falhou}>
    {topo}
    {falhou?<p className="ini-amostra__dica">Não foi possível abrir a questão de amostra agora. <a href="#/treinar">Abrir o treino</a></p>:
      <span className="ini-amostra__esqueleto" aria-hidden="true"><i/><i/><i/><i/><i/><i/></span>}
  </figure>;

  const {gabarito,alternativas}=amostra;
  const id=amostra.prova.id+":"+amostra.numero;
  return <figure ref={caixa} className="ini-amostra" data-respondida={respondida} aria-label="Questão de amostra para responder">
    {topo}
    <p className="ini-amostra__enunciado">{amostra.enunciado}</p>
    <ol className="ini-amostra__alternativas" role="list">
      {alternativas.slice(0,LETRAS.length).map((texto,i)=>{
        const letra=LETRAS[i];
        const estado=!respondida?undefined:letra===gabarito?"certa":letra===marcada?"errada":"apagada";
        return <li key={letra}>
          <button type="button" className="ini-alt" data-estado={estado} aria-disabled={respondida} aria-pressed={(marcada??escolhida)===letra}
            onClick={()=>{if(!respondida)escolher(escolhida===letra?null:letra)}}>
            <b aria-hidden="true">{letra}</b>
            <span><span className="ini-so-leitor">Alternativa {letra}: </span>{texto}
              {estado==="certa"&&<span className="ini-so-leitor"> (gabarito)</span>}
              {estado==="errada"&&<span className="ini-so-leitor"> (sua resposta)</span>}</span>
            {estado==="certa"&&<Check size={18} aria-hidden="true"/>}
            {estado==="errada"&&<X size={18} aria-hidden="true"/>}
          </button>
        </li>;
      })}
    </ol>
    {!respondida?<div className="ini-amostra__retorno">
        <p className="ini-amostra__dica">Marque uma alternativa e responda para ver o gabarito da banca.</p>
        <div className="ini-amostra__acoes"><button type="button" className="botao principal" disabled={!escolhida}
          onClick={()=>{if(exigeConta())abrirPortao(true);else marcar(escolhida)}}>{escolhida?"Responder "+escolhida:"Escolha uma alternativa"}</button></div>
        {portao&&escolhida&&<PortaoConta fechar={()=>abrirPortao(false)} destino={{rota:"/questao/"+id,escolha:{id,valor:escolhida}}}/>}
      </div>:
      <div className="ini-amostra__retorno">
        <p ref={veredito} tabIndex={-1} className="ini-amostra__veredito" data-certo={acertou===true}>
          {acertou?"Isso! O gabarito da banca é "+gabarito+".":"Quase. Você marcou "+marcada+"; o gabarito da banca é "+gabarito+"."}
        </p>
        <p className="ini-amostra__dica">Gabarito oficial da prova. Provas antigas podem refletir recomendações que já mudaram.</p>
        <div className="ini-amostra__acoes">
          <a className="botao principal" href={"#/treinar/"+amostra.prova.id}>Fazer o {amostra.prova.nome} <ArrowRight size={18}/></a>
          <a className="link-casa" href="#/treinar">Montar um treino</a>
        </div>
      </div>}
  </figure>;
}
