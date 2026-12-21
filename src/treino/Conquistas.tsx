import {useEffect,useMemo,useState} from "react";
import {Pin,Check,ArrowRight} from "lucide-react";
import {chaveRitmo,type Plano} from "./ritmo";
import {calcular} from "./conquistas/motor";
import {ler,gravar,rodadas} from "./historico";
import {META_STREAK_DIARIA} from "../estado/streak";
import {msAteAmanha} from "../util/dia";
import type {Estado} from "./sessao/motor";
import type {PainelProps} from "./tipos";
import "./conquistas.css";

function Medalha({id}:{id:number}){
  const p=(id-1)%12;
  return <span className={"pc-medalha pc-f"+(id<=12?1:2)} aria-hidden style={{backgroundPosition:(p%4)*100/3+"% "+Math.floor(p/4)*50+"%"}}/>;
}

const chave="ped:vitrine:v1";
export function Conquistas({dados,questoes,iniciar}:PainelProps){
  const [agora,atualizar]=useState(Date.now);
  const [aba,selecionar]=useState("Todas");
  const [pins,fixar]=useState(()=>{const p=ler<number[]>(chave,[]);return Array.isArray(p)?p.slice(0,3):[]});
  const [falha,avisar]=useState(false);
  useEffect(()=>{
    const timer=setTimeout(()=>atualizar(Date.now()),msAteAmanha(agora)+100);
    return ()=>clearTimeout(timer);
  },[agora]);
  const {emblemas,sequencia:s,semana,marco,faltam}=useMemo(()=>calcular(dados,questoes,
    rodadas().map(rodada=>({rodada,estado:ler<Estado|null>("ped-sessao:"+rodada.chave,null)})),agora,Array.isArray(ler<Plano|null>(chaveRitmo,null)?.folgas)),[agora,dados,questoes]);
  const ganhos=emblemas.filter(e=>e.ganhou);
  const vitrine=ganhos.filter(e=>pins.includes(e.id)).map(e=>e.id);
  const feitos=new Set(dados.historico.map(t=>t.id));
  const lote=questoes.filter(q=>q.prova.tipo==="objetiva"&&q.gabarito)
    .sort((a,b)=>Number(feitos.has(a.id))-Number(feitos.has(b.id))).slice(0,faltam||META_STREAK_DIARIA);
  function alternar(id:number){
    const novos=vitrine.includes(id)?vitrine.filter(x=>x!==id):[...vitrine,id].slice(-3);
    fixar(novos);avisar(!gravar(chave,novos));
  }
  return <section className="pc-album">
    <h1>Minhas conquistas</h1>
    <div className="pc-hero"><div>
      <h2>{s.atual} {s.atual===1?"dia":"dias"} em sequência</h2>
      <p>Recorde de {s.recorde} {s.recorde===1?"dia":"dias"}{marco?" · Próximo marco em "+marco+" dias":""}</p>
      <p>{s.metaHojeAtingida?"Meta de hoje cumprida!":s.emRisco?"Continue sua sequência hoje.":"Responda cinco questões por dia."}</p>
      <ol aria-label="Últimos sete dias">{semana.map(({data,n},i)=><li key={data} data-ok={n>=META_STREAK_DIARIA}>
        {i===6?"Hoje":data.slice(-2)+"/"+data.slice(5,7)}<b>{n>=META_STREAK_DIARIA&&<Check size={13}/>}{n}</b></li>)}</ol>
      <button disabled={!lote.length} onClick={()=>iniciar(lote.map(q=>q.id),"treino")}>Treinar agora · {lote.length} {lote.length===1?"questão":"questões"}<ArrowRight size={18}/></button>
    </div><div className="pc-vitrine">
      {vitrine.length?vitrine.map(id=><Medalha key={id} id={id}/>):<Medalha id={ganhos.at(-1)?.id??1}/>}
      <span>{vitrine.length?"Minha vitrine":ganhos.length?"Fixe até três emblemas":"Comece pela primeira questão"}</span>
    </div></div>
    {falha&&<p role="alert">A vitrine só foi alterada nesta tela. O navegador não permitiu salvar.</p>}
    <div className="pc-abas"><h2>{ganhos.length} de {emblemas.length} emblemas</h2>
      {["Todas","Conquistadas","A conquistar"].map(a=><button key={a} aria-pressed={a===aba} onClick={()=>selecionar(a)}>{a}</button>)}</div>
    <div className="pc-grid">{emblemas.filter(e=>aba==="Todas"||e.ganhou===(aba==="Conquistadas")).map(e=>
      <article key={e.id} data-ok={e.ganhou}>
        <Medalha id={e.id}/><h3>{e.nome}</h3><p>{e.descricao}</p>
        {e.ganhou?<button aria-pressed={vitrine.includes(e.id)} onClick={()=>alternar(e.id)}><Pin size={15}/>{vitrine.includes(e.id)?"Na vitrine":"Fixar"}</button>:
        <div><progress value={e.valor} max={e.meta} aria-label={e.nome}/> {e.valor}/{e.meta}</div>}
      </article>)}</div>
    {aba==="Conquistadas"&&!ganhos.length&&<p>Responda sua primeira questão para ganhar um emblema.</p>}
    {aba==="A conquistar"&&ganhos.length===emblemas.length&&<p>Você completou o álbum!</p>}
    <small>Dados deste navegador, no horário de Brasília. As conquistas de sessões usam as últimas 30 sessões personalizadas disponíveis.</small>
  </section>
}
