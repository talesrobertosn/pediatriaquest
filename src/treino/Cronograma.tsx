import {calcularStreak,META_STREAK_DIARIA} from "../estado/streak";
import {useEffect,useMemo,useState} from "react";
import {ArrowLeft,ArrowRight,CalendarDays,Clock3} from "lucide-react";
import {inicioDaChave,somarDias} from "../util/dia";
import {rotuloDia} from "../estado/planoRevisao";
import {Personagem} from "../componentes/Personagem";
import {gravar} from "./historico";
import {chaveRitmo,duracao,lerPlano,limites,metas,normalizar,tempos,type Plano} from "./ritmo";
import {roteiro} from "./plano/roteiro";
import type {PainelProps} from "./tipos";
import "./cronograma.css";

const semana=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
const rotulo=(d:string)=>rotuloDia(inicioDaChave(d));
const minutos=(q:number)=>Math.ceil(q*duracao);
export function Cronograma({dados,questoes,iniciar}:PainelProps){
  const [plano,definir]=useState(lerPlano);
  const [erro,avisar]=useState(false);
  const [dataInvalida,invalidar]=useState(false);
  const [pagina,mover]=useState(0);
  const [agora,atualizar]=useState(Date.now);
  useEffect(()=>{const t=setInterval(()=>atualizar(Date.now()),60000);return ()=>clearInterval(t)},[]);
  const p=useMemo(()=>roteiro(questoes,dados,plano,agora),[questoes,dados,plano,agora]);
  const sequencia=useMemo(()=>calcularStreak(Object.fromEntries(dados.historico.map((t,i)=>[i,{q:t.data}])),agora),[dados,agora]);
  const dia=p.dias[0],treino=dia?[...dia.revisar,...dia.novas]:[];
  const mudar=(parte:Partial<Plano>)=>{
    const novo=normalizar({...plano,...parte});
    if(gravar(chaveRitmo,novo)){definir(novo);avisar(false);mover(0)}else avisar(true);
  };
  const bloco=p.dias.slice(pagina*7,pagina*7+7);
  const temas=new Map<string,string[]>();
  for(const d of bloco) for(const id of [...d.revisar,...d.novas]){
    const tema=p.porId.get(id)!;
    temas.set(tema,[...(temas.get(tema)??[]),id]);
  }
  const total=[...temas.values()].reduce((s,l)=>s+l.length,0);
  const faltam=p.ate===null?"Defina a data da prova":p.ate<0?"Atualize a data do TEP":p.ate===0?"Hoje é o dia do TEP":p.ate===1?"Amanhã é o TEP":p.ate+" dias até o TEP";
  return <section className="programa">
    <div className="programa-cab"><h1>Cronograma do TEP</h1><strong><CalendarDays size={18}/>{faltam}</strong></div>
    <div className="programa-topo">
      <div>
        <Personagem quem="gigi" movimento={dia?.folga?"soneca":treino.length?"pensando":"festa"} tamanho={100}/>
        <small>{rotulo(p.hoje)} · {p.usadas} respostas hoje</small>
        <h2>{!dia?faltam:dia.folga?"Dia de folga":dia.final?"Reta final":treino.length?"Treino de hoje":p.usadas>=Math.floor(plano.minutos/duracao)?"Tempo de hoje preenchido":"Tudo em dia"}</h2>
        {!!treino.length && <><p>{dia.revisar.length} para rever · {dia.novas.length} novas</p>
          <button className="botao principal" onClick={()=>iniciar(treino,"treino")}>Começar treino de hoje <ArrowRight size={18}/></button>
          <div className="programa-tempo"><Clock3 size={16}/> Cerca de {minutos(treino.length)} min</div></>}
        {dia?.final&&<p>Período reservado para revisar. As questões novas ficam de fora.</p>}
        <p><a href="#/revisao">Ver revisões</a> · <a href="#/treinar">Montar outro treino</a></p>
        <small>{sequencia.atual} {sequencia.atual===1?"dia":"dias"} em sequência · Meta de {META_STREAK_DIARIA} respostas por dia</small>
        <h3>Metas da semana</h3>
        <small>{rotulo(p.segunda)} a {rotulo(p.domingo)}</small>
        {([["Novas do TEP",p.novasSemana,p.metaNovas],["Revisões",p.revSemana,p.metaRev]] as const).map(([nome,n,meta])=>
          <div key={nome} className="programa-meta"><span>{nome}</span><strong>{n} de {meta}</strong><progress aria-label={nome} value={n} max={meta||1}/></div>)}
      </div>
      <div><h2>Meu ritmo</h2>
        <label>Data do TEP<input type="date" min={p.hoje} max={somarDias(p.hoje,730)} defaultValue={plano.dataProva} aria-invalid={dataInvalida} onChange={e=>{invalidar(!e.target.validity.valid);if(e.target.validity.valid)mudar({dataProva:e.target.value})}}/></label>
        {dataInvalida&&<small role="alert">Escolha uma data entre hoje e os próximos dois anos. O plano anterior continua ativo.</small>}
        <label>Tempo por dia<select value={plano.minutos} onChange={e=>mudar({minutos:+e.target.value})}>{tempos.map(n=><option key={n} value={n}>{n} min</option>)}</select></label>
        <label>Máximo de novas<select value={plano.novas} onChange={e=>mudar({novas:+e.target.value})}>{metas.map(n=><option key={n} value={n}>{n||"Só revisão"}</option>)}</select></label>
        <label>Máximo de revisões<select value={plano.teto??0} onChange={e=>mudar({teto:+e.target.value||null})}>{[...limites,0].map(n=><option key={n} value={n}>{n||"Até o tempo diário"}</option>)}</select></label>
        {plano.dataProva&&<label>Reta final só de revisão<select value={plano.retaFinal} onChange={e=>mudar({retaFinal:+e.target.value})}>{[0,3,7,14].map(n=><option key={n} value={n}>{n?n+" dias":"Desligada"}</option>)}</select></label>}
        <fieldset><legend>Dias de folga</legend>
          {semana.map((s,i)=>{
            const ativo=plano.folgas.includes(i);
            return <button key={s} aria-pressed={ativo} disabled={!ativo && plano.folgas.length===6}
              onClick={()=>mudar({folgas:ativo?plano.folgas.filter(d=>d!==i):[...plano.folgas,i]})}>{s}</button>
          })}
        </fieldset>
        <small>Estimativa de 1 min e 30 s por questão. As revisões entram primeiro. Ajustes salvos neste navegador.</small>
        {erro&&<p role="alert">Não foi possível salvar o ritmo neste navegador.</p>}
      </div>
    </div>
    <div className="programa-projecao" role="status">
      <h2>Cobertura do TEP</h2>
      <strong>{p.total-p.pendentes} de {p.total} questões respondidas</strong>
      <progress value={p.total-p.pendentes} max={p.total||1} aria-label="Cobertura do TEP"/>
      {p.ate===null?<p>Escolha a data da prova para distribuir as {p.pendentes} questões restantes até a véspera.</p>:p.ate>0&&<p>No ritmo atual cabem mais <b>{p.pendentes-p.fora}</b> novas até a prova. {p.fora>0?"Ficam de fora "+p.fora+". Ajuste o tempo, o limite de novas ou os dias de estudo.":"O plano cobre as questões restantes."}</p>}
      <small>Novas do TEP até 2019 com gabarito da banca. As revisões incluem outras provas já respondidas. A previsão muda com seus resultados.</small>
    </div>
    {!!bloco.length&&<>
      <div className="programa-datas"><h2>Agenda de estudo</h2>
        <button aria-label="Semana anterior" disabled={!pagina} onClick={()=>mover(pagina-1)}><ArrowLeft size={17}/></button>
        <button onClick={()=>mover(0)}>Hoje</button>
        <button aria-label="Semana seguinte" disabled={(pagina+1)*7>=p.dias.length} onClick={()=>mover(pagina+1)}><ArrowRight size={17}/></button>
      </div>
      <strong>{rotulo(bloco[0].data)} a {rotulo(bloco[bloco.length-1].data)} · {total} questões · {minutos(total)} min</strong>
      <ol>{bloco.map(d=>{
        const n=d.novas.length+d.revisar.length;
        return <li key={d.data} aria-current={d.data===p.hoje?"date":undefined}>
          <strong>{rotulo(d.data)}</strong>
          <span>{d.folga?"Folga":n?minutos(n)+" min":d.final?"Reta final":"Livre"}</span>
          {n>0&&<details><summary>{d.revisar.length} para rever · {d.novas.length} novas</summary>
            {[...d.temas].map(([nome,qtd])=><div key={nome}>{nome} · {qtd}</div>)}
            <button onClick={()=>iniciar([...d.revisar,...d.novas],"treino")}>{d.data===p.hoje?"Treinar agora":"Antecipar treino"}</button>
          </details>}
        </li>
      })}</ol>
      {!!total&&<div className="programa-projecao"><h2>Temas do período</h2>
        <p>Erros, dúvidas e temas pouco estudados ganham prioridade entre as novas. O tamanho de cada tema no acervo também conta.</p>
        {[...temas].sort((a,b)=>b[1].length-a[1].length).map(([nome,ids])=>{
          const t=p.grupos.get(nome);
          return <div className="programa-tema" key={nome}><div><b>{nome}</b> · {ids.length}
            {t&&<small>{t.vistas} de {t.total} vistas no TEP · {t.erros} com erro na última tentativa</small>}
            <progress aria-label={nome} value={ids.length} max={total}/></div>
            <button aria-label={"Treinar "+nome} onClick={()=>iniciar(ids,"treino")}>Treinar</button></div>
        })}
      </div>}
    </>}
    <small>Horário de Brasília. As metas da semana somam o que você fez desde segunda e o que está previsto até domingo.</small>
  </section>
}
