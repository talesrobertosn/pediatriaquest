import {useEffect,useMemo,useState} from "react";
import {ArrowLeft,ArrowRight} from "lucide-react";
import {chaveDoDia,diaDaSemana,inicioDaChave,somarDias} from "../util/dia";
import {planoRevisao,revisoesFeitasHoje,rotuloDia} from "../estado/planoRevisao";
import {calcularStreak,META_STREAK_DIARIA} from "../estado/streak";
import {gravar,registros} from "./historico";
import {chaveRitmo,lerPlano,limites,metas,type Plano} from "./ritmo";
import type {PainelProps} from "./tipos";
import "./cronograma.css";

const semana=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
export function Cronograma({dados,questoes,iniciar}:PainelProps){
  const [plano,definir]=useState(lerPlano);
  const [erro,avisar]=useState(false);
  const [pagina,mover]=useState(0);
  const [agora,atualizar]=useState(Date.now);
  useEffect(()=>{const t=setInterval(()=>atualizar(Date.now()),60000);return ()=>clearInterval(t)},[]);
  const hoje=chaveDoDia(agora);
  const r=useMemo(()=>registros(dados),[dados]);
  const agenda=useMemo(()=>planoRevisao(questoes,r,400,plano,agora),[questoes,r,plano,agora]);
  const sequencia=calcularStreak(Object.fromEntries(dados.historico.map((t,i)=>[i,{q:t.data}])),agora);
  const folga=plano.folgas.includes(diaDaSemana(agora));
  const elegiveis=questoes.filter(q=>q.prova.tipo==="objetiva"&&q.prova.ano<=2019&&q.gabarito);
  const novas=elegiveis.filter(q=>!r[q.id]);
  const inicio=inicioDaChave(hoje);
  const anteriores=new Set(dados.historico.filter(t=>t.data<inicio).map(t=>t.id));
  const feitas=elegiveis.filter(q=>r[q.id]&&!anteriores.has(q.id)).length;
  const faltam=folga?0:Math.min(novas.length,Math.max(0,plano.novas-feitas));
  const revisar=agenda.get(hoje)?.ids??[];
  const treino=[...revisar,...novas.slice(0,faltam).map(q=>q.id)];
  const mudar=(parte:Partial<Plano>)=>{
    const novo={...plano,...parte};
    if(gravar(chaveRitmo,novo)){definir(novo);avisar(false);mover(0)}else avisar(true);
  };
  const dias=Array.from({length:7},(_,i)=>somarDias(hoje,pagina*7+i));
  return <section className="programa">
    <h1>Cronograma</h1>
    <p>{rotuloDia(agora)} · {sequencia.hojeContagem} {sequencia.hojeContagem===1?"resposta":"respostas"} hoje · Meta diária de {META_STREAK_DIARIA} · {sequencia.atual} {sequencia.atual===1?"dia":"dias"} em sequência</p>
    <div className="programa-topo">
      <div><h2>{folga?"Hoje é sua folga":treino.length?"Treino de hoje":"Tudo em dia"}</h2>
        <p>Novas respondidas · {feitas} <br/>Questões revistas · {revisoesFeitasHoje(r,agora)}</p>
        {!!treino.length && <><p>Para hoje · {revisar.length} {revisar.length===1?"revisão":"revisões"} e {faltam} {faltam===1?"nova questão":"novas questões"} do TEP com gabarito da banca.</p>
          <button className="botao principal" onClick={()=>iniciar(treino,"treino")}>Começar treino de hoje</button></>}
        <p><a href="#/revisao">Ver revisões</a> · <a href="#/treinar">Montar outro treino</a></p>
      </div>
      <div><h2>Meu ritmo</h2>
        <label>Novas por dia<select value={plano.novas} onChange={e=>mudar({novas:Number(e.target.value)})}>{metas.map(n=><option key={n} value={n}>{n||"Só revisão"}</option>)}</select></label>
        <label>Máximo de revisões<select value={plano.limite??0} onChange={e=>mudar({limite:Number(e.target.value)||null})}>{[...limites,0].map(n=><option key={n} value={n}>{n||"Sem limite"}</option>)}</select></label>
        <fieldset><legend>Dias de folga</legend>
          {semana.map((s,i)=>{
            const ativo=plano.folgas.includes(i);
            return <button key={s} aria-pressed={ativo} disabled={!ativo && plano.folgas.length===6}
              onClick={()=>mudar({folgas:ativo?plano.folgas.filter(d=>d!==i):[...plano.folgas,i]})}>{s}</button>
          })}
        </fieldset>
        {erro&&<p role="alert">Não foi possível salvar o ritmo neste navegador.</p>}
      </div>
    </div>
    <div className="programa-datas"><h2>Próximas revisões</h2>
      <button aria-label="Semana anterior" disabled={!pagina} onClick={()=>mover(pagina-1)}><ArrowLeft size={17}/></button>
      <button onClick={()=>mover(0)}>Hoje</button>
      <button aria-label="Semana seguinte" disabled={pagina>=56} onClick={()=>mover(pagina+1)}><ArrowRight size={17}/></button>
    </div>
    <p>Erros e revisões atrasadas têm prioridade. O que não couber passa para o próximo dia de estudo.</p>
    <ol>{dias.map(d=>{
      const dia=agenda.get(d);
      const descanso=plano.folgas.includes(diaDaSemana(inicioDaChave(d)));
      return <li key={d} aria-current={d===hoje?"date":undefined}>
        <strong>{rotuloDia(inicioDaChave(d))}</strong>
        <span>{descanso?"Folga":dia?dia.ids.length+" para rever":"Sem revisões"}</span>
        {dia && <details><summary>Temas</summary>
          {[...dia.temas].map(([nome,n])=><div key={nome}>{nome} · {n}</div>)}
          {!!dia.redistribuidas && <small>Redistribuídas · {dia.redistribuidas}</small>}
          <button onClick={()=>iniciar(dia.ids,"treino")}>{d===hoje?"Revisar":"Antecipar revisão"}</button>
        </details>}
      </li>
    })}</ol>
    <small>Horário de Brasília. O ritmo vale neste navegador. Alterar os dias redistribui as revisões e preserva seu histórico.</small>
  </section>
}
