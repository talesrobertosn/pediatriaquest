import {useState} from "react";
import {CalendarClock,Check,CircleMinus,RotateCcw,Users} from "lucide-react";
import {registros} from "../historico";
import {usarNome} from "../nome";
import {MINIMO_TURMA,type Turma} from "../turma";
import type {Dados,Questao} from "../tipos";
import {devolutiva,quandoVolta} from "./devolutiva";
import {SEM_TEXTO,AVISO_PROVAVEL,confiancas,formatar,type Item} from "./motor";
import {letraExibida} from "./ordemAlternativas";

const ICONES={acerto:Check,erro:RotateCcw,neutro:CircleMinus};
const pessoas=(n:number)=>n.toLocaleString("pt-BR")+(n===1?" pessoa":" pessoas");

/** A devolutiva, logo acima do comentário (do Orto, Resultado e resumo da turma em src/componentes/CartaoQuestao.tsx). */
export function Resultado({q,item,dados,turma,certa,rotulo,ordem,agora,comentada}:{
  q:Questao;item:Item;dados:Dados;turma:Turma|null;certa:boolean|null;rotulo:(letra:string)=>string;ordem:string|null;
  agora:boolean;comentada:boolean;
}){
  const nome=usarNome();
  const discursiva=q.prova.tipo==="discursiva";
  const emBranco=!item.valor?.trim();
  const provisoria=q.prova.ano===2021&&q.prova.tipo==="objetiva";
  const d=item.avaliacao==="parcial"?{tipo:"neutro" as const,rotulo:"Parcial",frase:"Você acertou em parte."}:devolutiva({id:q.id,nome,certa,turma,discursiva,emBranco,comentada,
    provavel:!q.gabarito&&!!q.provavel,gabarito:q.gabarito?rotulo(q.gabarito):q.provavel?rotulo(q.provavel):undefined,marcada:item.valor?rotulo(item.valor):undefined});
  const Icone=ICONES[d.tipo];
  const tentativas=dados.historico.filter(t=>t.id===q.id);
  const volta=emBranco||(discursiva&&certa===null)?null:quandoVolta(registros({...dados,historico:tentativas})[q.id],certa,item.avaliacao==="parcial"?"duvida":item.confianca);
  return <div className="ped-devolutiva">
    <div className="ped-resultado" role="status" data-tipo={d.tipo} data-agora={agora}>
      <span className="ped-resultado__selo" aria-hidden="true"><Icone/></span>
      <div>
        <span className="ped-resultado__rotulo">{d.rotulo}</span>
        <strong>{d.frase}</strong>
        {!q.gabarito&&q.provavel&&<small>{AVISO_PROVAVEL}</small>}
        {d.detalhe&&<p>{d.detalhe}</p>}
        {!discursiva&&!q.gabarito&&!q.provavel&&q.destaque&&<p>O arquivo recebido destaca {q.destaque}. A banca não confirmou essa chave neste material.</p>}
        {q.gabarito&&!discursiva&&<small>{q.prova.tipo==="simulado"?"Gabarito do Ped Questões":provisoria?"Chave provisória, não oficial":q.prova.preliminar?"Gabarito preliminar da banca":"Gabarito da banca"}
          {ordem&&": "+q.gabarito+" na prova, "+letraExibida(ordem,q.gabarito)+" aqui"}{item.confianca&&" · "+confiancas[item.confianca]}</small>}
      </div>
    </div>
    {turma&&turma.respondentes>0&&<p className="ped-turma-resumo"><Users aria-hidden="true"/>
      <span>{turma.acerto===null
        ?<>A porcentagem da turma aparece a partir de {MINIMO_TURMA} pessoas (até agora, {pessoas(turma.respondentes)}).</>
        :<><b className="ped-selo-turma">{turma.acerto}% de acerto da turma</b> Na primeira tentativa de {pessoas(turma.respondentes)}.
          {turma.pegadinha&&<> A pegadinha é a {letraExibida(ordem,turma.pegadinha)}: {turma.porLetra?.[turma.pegadinha]}% marcaram.</>}</>}</span></p>}
    {volta&&<p className="ped-volta"><CalendarClock aria-hidden="true"/><span>{volta}</span></p>}
  </div>;
}

/** Só insere o texto pessoal na página ao abrir a tentativa escolhida. */
function RespostaGuardada({texto}:{texto:string}){
  const [aberta,mostrar]=useState(false);
  if(!texto.trim()||texto===SEM_TEXTO)return <small> · Sem resposta escrita</small>;
  return <details className="ped-resposta-guardada" onToggle={e=>mostrar(e.currentTarget.open)}>
    <summary>Reler minha resposta</summary>
    {aberta&&<p>{texto}</p>}
  </details>;
}

export function HistoricoDaQuestao({q,dados}:{q:Questao;dados:Dados}){
  const [limite,ampliar]=useState(8);
  const tentativas=dados.historico.filter(t=>t.id===q.id).sort((a,b)=>b.data-a.data);
  const discursiva=q.prova.tipo==="discursiva";
  if(!tentativas.length)return null;
  return <details className="ped-tentativas"><summary>Histórico desta questão <b>{tentativas.length}</b></summary>
    <ol>{tentativas.slice(0,limite).map(t=><li key={t.data} data-certa={t.certa??undefined}>
      {new Date(t.data).toLocaleString("pt-BR",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",timeZone:"America/Sao_Paulo"})}
      {!discursiva&&" · marcou "+t.resposta} · {t.certa===null?"sem nota":discursiva&&t.certa&&t.confianca==="duvida"?"parcial":t.certa?"acertou":"errou"}
      {!discursiva&&t.confianca&&t.confianca!=="seguro"&&" · "+(t.confianca==="chute"?"chute":"dúvida")} · {formatar(t.segundos*1000)}
      {discursiva&&<RespostaGuardada texto={t.resposta}/>}
    </li>)}</ol>
    {tentativas.length>limite&&<button type="button" onClick={()=>ampliar(n=>n+8)}>Mostrar tentativas anteriores</button>}
  </details>;
}
