import {useEffect,useRef} from "react";
import {CalendarClock,Check,CircleMinus,RotateCcw,Users} from "lucide-react";
import {registros} from "../historico";
import {usarNome} from "../nome";
import {MINIMO_TURMA,type Turma} from "../turma";
import type {Dados,Questao} from "../tipos";
import {devolutiva,fraseDaSequencia,quandoVolta} from "./devolutiva";
import {confiancas,formatar,type Item} from "./motor";
import {letraExibida} from "./ordemAlternativas";

const ICONES={acerto:Check,erro:RotateCcw,neutro:CircleMinus};
const pessoas=(n:number)=>n.toLocaleString("pt-BR")+(n===1?" pessoa":" pessoas");
const rolar=(el:HTMLElement)=>el.scrollIntoView({block:"start",
  behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});

/**
 * A devolutiva, logo acima do comentário (do Orto, Resultado e resumo da turma em src/componentes/CartaoQuestao.tsx).
 * Quem acabou de responder é levado uma vez até aqui: o resultado fica no alto da tela e o comentário vem em seguida.
 */
export function Resultado({q,item,dados,turma,certa,rotulo,ordem,seguidas,agora,pronto,comentada}:{
  q:Questao;item:Item;dados:Dados;turma:Turma|null;certa:boolean|null;rotulo:(letra:string)=>string;ordem:string|null;
  seguidas:number;agora:boolean;pronto:boolean;comentada:boolean;
}){
  const nome=usarNome();
  const caixa=useRef<HTMLDivElement>(null);
  const rolou=useRef(false);
  // Espera o comentário para a página já ter altura; se ele não chegar logo, rola assim mesmo.
  useEffect(()=>{
    if(!agora||rolou.current) return;
    const levar=()=>{if(caixa.current){rolou.current=true;rolar(caixa.current)}};
    const t=window.setTimeout(levar,pronto?30:900);
    return ()=>window.clearTimeout(t);
  },[agora,pronto]);

  const discursiva=q.prova.tipo==="discursiva";
  const emBranco=!item.valor?.trim();
  const provisoria=q.prova.ano===2021&&q.prova.tipo==="objetiva";
  const d=devolutiva({id:q.id,nome,certa,turma,discursiva,emBranco,comentada,
    gabarito:q.gabarito?rotulo(q.gabarito):undefined,marcada:item.valor?rotulo(item.valor):undefined});
  const Icone=ICONES[d.tipo];
  const tentativas=dados.historico.filter(t=>t.id===q.id);
  const volta=emBranco||discursiva?null:quandoVolta(registros({...dados,historico:tentativas})[q.id],certa,item.confianca);
  const sequencia=agora&&certa?fraseDaSequencia(seguidas,nome):null;
  return <div className="ped-devolutiva" ref={caixa}>
    <div className="ped-resultado" role="status" data-tipo={d.tipo} data-agora={agora}>
      <span className="ped-resultado__selo" aria-hidden="true"><Icone/></span>
      <div>
        <span className="ped-resultado__rotulo">{d.rotulo}</span>
        <strong>{d.frase}</strong>
        {d.detalhe&&<p>{d.detalhe}</p>}
        {sequencia&&<p><b>{sequencia}</b></p>}
        {!discursiva&&!q.gabarito&&q.destaque&&<p>O arquivo recebido destaca {q.destaque}. A banca não confirmou essa chave neste material.</p>}
        {q.gabarito&&!discursiva&&<small>{q.prova.tipo==="simulado"?"Gabarito do Ped Questões":provisoria?"Chave provisória do PedCurso":"Gabarito da banca"}
          {ordem&&": "+q.gabarito+" na prova, "+letraExibida(ordem,q.gabarito)+" aqui"}{item.confianca&&" · "+confiancas[item.confianca]}</small>}
      </div>
    </div>
    {turma&&turma.respondentes>0&&<p className="ped-turma-resumo"><Users aria-hidden="true"/>
      <span>{turma.acerto===null
        ?<>A porcentagem da turma aparece a partir de {MINIMO_TURMA} pessoas (até agora, {pessoas(turma.respondentes)}).</>
        :<><b>{turma.acerto}% acertaram de primeira.</b> Conta a primeira resposta de {pessoas(turma.respondentes)}.
          {turma.pegadinha&&<> A pegadinha é a {letraExibida(ordem,turma.pegadinha)}: {turma.porLetra?.[turma.pegadinha]}% marcaram.</>}</>}</span></p>}
    {volta&&<p className="ped-volta"><CalendarClock aria-hidden="true"/><span>{volta}</span></p>}
    {tentativas.length>1&&<details className="ped-tentativas"><summary>Suas respostas nesta questão · {tentativas.length}</summary>
      <ol>{[...tentativas].reverse().slice(0,8).map(t=><li key={t.data}>
        {new Date(t.data).toLocaleDateString("pt-BR",{day:"2-digit",month:"short",year:"numeric",timeZone:"America/Sao_Paulo"})}
        {!discursiva&&" · marcou "+t.resposta} · {t.certa===null?"sem nota":t.certa?"acertou":"errou"}
        {t.confianca&&" · "+confiancas[t.confianca].toLocaleLowerCase("pt-BR")} · {formatar(t.segundos*1000)}</li>)}</ol>
    </details>}
  </div>;
}
