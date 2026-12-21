import {useEffect, useMemo, useState} from "react";
import {ArrowRight, Bookmark, Check, ChevronRight, Clock3, Search} from "lucide-react";
import type {DesempenhoProps, Tentativa} from "./tipos";
import {registros} from "./historico";
import {calcularStreak, META_STREAK_DIARIA} from "../estado/streak";
import {chaveDoDia, somarDias, inicioDaChave, diaDaSemana} from "../util/dia";
import {agrupar, analisar, atividade, curto, ordenarRevisao, priorizar, resumo, taxa, tempo, type Estado} from "./desempenho/metricas";
import {Objeto} from "../componentes/Objeto";
import gigi from "../arte/turma/pensando-gigi.webp";
import tata from "../arte/turma/aceno-tata.webp";
import pepe from "../arte/turma/festa-pepe.webp";
import {Detalhes} from "./desempenho/Detalhes";
import {INTERVALOS} from "../estado/revisao";
import "./desempenho.css";

const abas = [
  ["desempenho","Desempenho","desempenho"],["revisao","Revisão","cronograma"],
  ["erros","Caderno de erros","treinar"],["favoritas","Favoritas","livro"],["temas","Temas que mais caem","resumos"]
];
const buscar=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
type Comecar=(lista:Estado[])=>void;

export function Desempenho(props:DesempenhoProps) {
  const {questoes,dados,aba,iniciar}=props;
  const [agora,atualizar]=useState(Date.now);
  useEffect(()=>{
    const timer=window.setInterval(()=>atualizar(Date.now()),60000);
    return ()=>window.clearInterval(timer);
  },[]);
  const hoje=chaveDoDia(agora);
  const registro=useMemo(()=>registros(dados),[dados]);
  const {itens,tentativas}=useMemo(()=>analisar(questoes,dados.historico,registro,agora),[questoes,dados.historico,registro,agora]);
  const fila=itens.filter(i=>i.devida).sort(ordenarRevisao);
  const comecar:Comecar=lista=>{if(lista.length) iniciar(lista.map(i=>i.q.id),"treino")};
  const titulo=abas.find(([id])=>id===aba)?.[1]??"Desempenho";
  return <div className="ped-ds">
    <div className="ds-cabeca"><h1>{titulo}</h1><a href="#/treinar">Treinar <ArrowRight size={17}/></a></div>
    <nav aria-label="Seu estudo">{abas.map(([id,nome,icone])=>
      <a key={id} href={"#/"+id} aria-current={aba===id?"page":undefined}><Objeto id={icone}/>{nome}
        {id==="revisao" && fila.length>0 && <b>{fila.length}</b>}</a>)}</nav>
    {aba==="desempenho" ? <Painel {...{itens,tentativas,hoje,agora,fila,comecar}}/> :
      aba==="temas" ? <Incidencia {...{itens,comecar}}/> :
      <Caderno key={aba} {...{itens,hoje,fila,comecar,props}}/>}
    <p className="ds-legenda">Seu histórico, suas favoritas e suas anotações ficam neste navegador. Os dias seguem o horário de Brasília.</p>
  </div>;
}

function Painel({itens,tentativas,hoje,agora,fila,comecar}:{
  itens:Estado[];tentativas:Tentativa[];hoje:string;agora:number;fila:Estado[];comecar:Comecar
}) {
  const [periodo,mudar]=useState("tudo");
  const [desde,datar]=useState(hoje);
  const [modo,filtrar]=useState("todos");
  const [nivel,agruparPor]=useState("area");
  const [destaque,mostrar]=useState("");
  const inicio=periodo==="tudo"?0:inicioDaChave(periodo==="desde"?desde||hoje:somarDias(hoje,1-Number(periodo)));
  const ts=tentativas.filter(t=>t.data>=inicio && (modo==="todos"||t.modo===modo));
  const r=resumo(ts);
  const at=atividade(tentativas,hoje);
  // O histórico local é integral. Cada evento conta mesmo depois da oitava tentativa.
  const streak=calcularStreak(Object.fromEntries(tentativas.map((t,i)=>[i,{q:t.data}])),agora);
  const dia=at.ultimos.find(d=>d.data===destaque)??at.ultimos[27];
  const max=Math.max(1,...at.ultimos.map(d=>d.tentativas));
  const porId=new Map<string,Tentativa[]>();
  for(const t of ts) {
    if(!porId.has(t.id)) porId.set(t.id,[]);
    porId.get(t.id)!.push(t);
  }
  const grupos=agrupar(itens.filter(e=>porId.has(e.q.id)),q=>nivel==="area"?q.area:nivel==="tema"?q.tema:q.prova.nome+" "+q.prova.ano)
    .map(g=>({...g,...resumo(g.itens.flatMap(e=>porId.get(e.q.id)??[]))})).sort((a,b)=>b.tentativas-a.tentativas);
  return <>
    <div className="ds-convite">
      <img alt="" src={streak.metaHojeAtingida?pepe:fila.length?gigi:tata}/>
      <div><h2>{streak.metaHojeAtingida?"Meta de hoje alcançada!":tentativas.length?"Seu ritmo de estudo":"Vamos começar?"}</h2>
        <p>{streak.hojeContagem} respostas hoje. Meta diária de {META_STREAK_DIARIA}. Sequência de {streak.atual} {streak.atual===1?"dia":"dias"}.</p>
        <progress aria-label="Meta de hoje" max={META_STREAK_DIARIA} value={Math.min(streak.hojeContagem,META_STREAK_DIARIA)}/></div>
      {fila.length ? <button className="botao principal" onClick={()=>comecar(fila.slice(0,10))}>Revisar {Math.min(10,fila.length)} agora</button> :
        <a className="botao principal" href="#/treinar">Montar treino <ArrowRight size={16}/></a>}
    </div>
    <div className="ds-filtros">
      {["tudo","7","30","90","desde"].map(p=><button key={p} aria-pressed={periodo===p} onClick={()=>mudar(p)}>
        {p==="desde"?"Desde uma data":p==="tudo"?"Tudo":p+" dias"}</button>)}
      {periodo==="desde"&&<input type="date" aria-label="Data inicial" max={hoje} value={desde} onChange={e=>datar(e.target.value)}/>}
      <select aria-label="Modo" value={modo} onChange={e=>filtrar(e.target.value)}>
        <option value="todos">Todos os modos</option><option value="treino">Treino</option><option value="simulado">Simulado</option>
      </select>
    </div>
    <section className="ds-numeros" aria-label="Resultados do período" aria-live="polite">
      {[[r.total?taxa(r.certas,r.total):"–","Acertos",r.certas+" de "+r.total+" corrigidas"],
        [r.tentativas,"Respostas",r.distintas+" questões distintas"],
        [tempo(r.segundos),"Tempo de estudo",r.tentativas?tempo(r.segundos/r.tentativas)+" por resposta":"Sem respostas"],
        [r.total-r.certas,"Erros","No período selecionado"]].map(([valor,titulo,detalhe])=>
          <div key={titulo}><span>{titulo}</span><strong>{valor}</strong><small>{detalhe}</small></div>)}
    </section>
    <div className="ds-paineis">
      <section className="ds-papel">
        <div className="ds-cabeca"><h2>Acertos</h2><select aria-label="Agrupar resultados" value={nivel} onChange={e=>agruparPor(e.target.value)}>
          <option value="area">Por área</option><option value="tema">Por tema</option><option value="prova">Por prova</option>
        </select></div>
        {!grupos.length?<p>Responda questões neste período para comparar seus resultados.</p>:
        <div className="ds-lista">{grupos.map(g=><div className="ds-linha" key={g.nome}>
          <div><strong>{g.nome}</strong><small>{g.certas} de {g.total} corrigidas</small></div>
          <div><b>{taxa(g.certas,g.total)}</b>{g.total>0&&<progress aria-label={g.nome} value={g.certas} max={g.total}/>}</div>
        </div>)}</div>}
      </section>
      <section className="ds-papel">
        <h2>Últimas quatro semanas</h2><p>Respostas por dia em todos os modos</p>
        <div className="ds-colunas">{at.ultimos.map(d=><button key={d.data} onClick={()=>mostrar(d.data)} onFocus={()=>mostrar(d.data)}
          aria-pressed={d.data===dia.data} aria-label={curto(d.data)+", "+d.tentativas+" respostas"}>
          <span style={{height:Math.max(3,d.tentativas/max*100)+"%"}}/></button>)}</div>
        <div className="ds-eixo">{[0,7,14,21,27].map(i=><small key={i}>{curto(at.ultimos[i].data)}</small>)}</div>
        <p role="status"><strong>{curto(dia.data)}</strong> · {dia.tentativas} respostas · {dia.certas} acertos</p>
        <small>Seu recorde é de {streak.recorde} dias seguidos com a meta alcançada.</small>
      </section>
      {ts.length>0&&<Detalhes ts={ts}/>}
      <section className="ds-papel"><h2>Para reforçar</h2>
      {grupos.filter(g=>g.total>g.certas).sort((a,b)=>b.total-b.certas-(a.total-a.certas)).slice(0,4).map(g=><div className="ds-linha" key={g.nome}><strong>{g.nome}</strong><button className="botao" onClick={()=>comecar(g.itens.filter(e=>porId.get(e.q.id)?.some(t=>t.certa===false)).slice(0,10))}>Retomar · {g.total-g.certas} {g.total-g.certas===1?"erro":"erros"}</button></div>)}
      {!grupos.some(g=>g.total>g.certas)&&<p>Nenhum erro neste período.</p>}
      </section>
    </div>
  </>;
}

function Caderno({itens,hoje,fila,comecar,props}:{
  itens:Estado[];hoje:string;fila:Estado[];comecar:Comecar;props:DesempenhoProps
}) {
  const {aba,dados,favoritar}=props;
  const [busca,digitar]=useState("");
  const [area,selecionar]=useState("");
  const [grupo,trocar]=useState("");
  const [prova,escolher]=useState("");
  const [ordem,ordenar]=useState("frequentes");
  const [tema,tematizar]=useState("");
  const [tamanho,definir]=useState(20);
  const [desfazer,guardar]=useState("");
  const [situacao,escolherSituacao]=useState("todas");
  const [limite,ampliar]=useState(12);
  const favoritas=new Set(dados.favoritas);
  const rev=aba==="revisao",erros=aba==="erros";
  const opcoes=rev?["Para agora","Próximas","Concluídas"]:erros?["Em aberto","Corrigidos","Todos os erros"]:["Favoritas","Com anotações"];
  const listas=rev?[fila,itens.filter(e=>!e.devida&&e.proxima).sort(ordenarRevisao),itens.filter(e=>e.dominada)]:
    erros?[itens.filter(e=>e.ultimaCorrigida?.certa===false).sort((a,b)=>b.erros-a.erros),itens.filter(e=>e.erros&&e.ultimaCorrigida?.certa),itens.filter(e=>e.erros>0)]:
    [itens.filter(e=>favoritas.has(e.q.id)),itens.filter(e=>dados.notas[e.q.id]?.trim())];
  const atual=Math.max(opcoes.indexOf(grupo),0);
  const base=listas[atual];
  const resultado=base.filter(({q,ultima,ultimaCorrigida})=>
    (situacao==="todas" || (situacao==="novas"?!ultima:situacao==="erradas"?ultimaCorrigida?.certa===false:ultimaCorrigida?.certa===true))
    &&(!prova||prova===q.prova.id)&&(!tema||tema===q.tema)&&(!area||area===q.area)&&buscar([q.tema,q.subtema,q.area,q.enunciado,q.prova.nome,q.prova.ano,q.numero,dados.notas[q.id]].join(" ")).includes(buscar(busca.trim())));
  if(erros) resultado.sort((a,b)=>(ordem==="frequentes"?b.erros-a.erros:0)||(b.ultimaCorrigida?.data??0)-(a.ultimaCorrigida?.data??0));
  const limpar=()=>{escolherSituacao("todas");selecionar("");escolher("");tematizar("");digitar("");ampliar(12)};
  return <>
    {rev&&<Agenda {...{itens,hoje,comecar}}/>}
    <div className="ds-filtros">{opcoes.map((op,i)=><button key={op} aria-pressed={atual===i} onClick={()=>{trocar(op);limpar()}}>
      {op} · {listas[i].length}</button>)}</div>
    <p>{rev?["Os erros têm prioridade. A fila respeita o limite diário e as folgas do cronograma.","Questões agendadas para depois. O retorno depende da sua confiança e do ritmo de estudo.","Questões que já passaram por todas as etapas da revisão."][atual]:
      erros?["A última resposta corrigida foi um erro. Comece pelas questões que mais errou.","Você já acertou estas questões depois de errar.","Todas as questões que você já errou pelo menos uma vez."][atual]:
      ["Suas questões salvas, mesmo as que ainda não respondeu.","Pesquise pelo texto da questão ou por algo que você anotou."][atual]}</p>
    {desfazer&&!favoritas.has(desfazer)&&<div className="ds-cabeca" role="status">Questão removida das favoritas.
      <button className="botao" onClick={()=>{favoritar(desfazer);guardar("")}}>Desfazer</button></div>}
    {base.length>0&&<div className="ds-filtros">
      <label className="ds-busca"><Search size={18}/><input aria-label="Pesquisar no caderno" type="search" value={busca} placeholder="Tema, prova ou anotação" onChange={e=>digitar(e.target.value)}/></label>
      <select aria-label="Filtrar área" value={area} onChange={e=>selecionar(e.target.value)}><option value="">Todas as áreas</option>
        {agrupar(base,q=>q.area).map(g=><option key={g.nome}>{g.nome}</option>)}</select>
      <select aria-label="Filtrar tema" value={tema} onChange={e=>tematizar(e.target.value)}><option value="">Todos os temas</option>
        {agrupar(base,q=>q.tema).map(g=><option key={g.nome}>{g.nome}</option>)}</select>
      <select aria-label="Filtrar prova" value={prova} onChange={e=>escolher(e.target.value)}><option value="">Todas as provas</option>
        {agrupar(base,q=>q.prova.id).map(g=><option key={g.nome} value={g.nome}>{g.itens[0].q.prova.nome} · {g.itens[0].q.prova.ano}</option>)}</select>
      {aba==="favoritas"&&<select aria-label="Situação da favorita" value={situacao} onChange={e=>escolherSituacao(e.target.value)}>
        <option value="todas">Todas as situações</option><option value="novas">Não respondidas</option><option value="erradas">Erradas</option><option value="certas">Certas</option>
      </select>}
      {erros&&<select aria-label="Ordenar erros" value={ordem} onChange={e=>ordenar(e.target.value)}><option value="frequentes">Mais frequentes</option><option value="recentes">Mais recentes</option></select>}
      <select aria-label="Limite de questões" value={tamanho} onChange={e=>definir(+e.target.value)}>{[5,10,20,50].map(n=><option value={n} key={n}>Até {n} questões</option>)}</select>
      <button className="botao principal" disabled={!resultado.length} onClick={()=>comecar(resultado.slice(0,tamanho))}>Treinar {Math.min(tamanho,resultado.length)} <ArrowRight size={16}/></button>
    </div>}
    {resultado.length===0?<div className="ds-convite">
      <img src={base.length?gigi:erros||rev?pepe:tata} alt=""/>
      <div><h2>{base.length?"Nenhum resultado":rev?["Tudo em dia","Sem revisões agendadas","Nenhuma revisão concluída"][atual]:
        erros?["Nenhum erro em aberto","Nenhum erro corrigido ainda","Nenhum erro registrado"][atual]:["Seu caderno está vazio","Nenhuma anotação ainda"][atual]}</h2>
        {base.length?<button className="botao" onClick={limpar}>Limpar filtros</button>:
        <a href="#/treinar">Abrir as provas</a>}</div>
    </div>:<>
      <p role="status">{resultado.length} {resultado.length===1?"questão":"questões"}</p>
      {resultado.slice(0,limite).map(e=>{const {q,ultimaCorrigida,erros:quantos,proxima}=e;return <article key={q.id} className="ds-item">
        <div className="ds-cabeca"><h3>{q.prova.nome} · {q.prova.ano} · Questão {q.numero}</h3>
          <button className="ds-marca" aria-label={"Favoritar questão "+q.numero} aria-pressed={favoritas.has(q.id)} onClick={()=>{guardar(favoritas.has(q.id)?q.id:"");favoritar(q.id)}}><Bookmark size={20} fill={favoritas.has(q.id)?"currentColor":"none"}/></button></div>
        <small>{[q.area,q.tema,q.subtema].filter(Boolean).join(" · ")}</small>
        <p>{q.enunciado? q.enunciado.slice(0,210)+(q.enunciado.length>210?"…":"") : "Consulte o caderno oficial da prova."}</p>
        {erros && ultimaCorrigida && <details><summary>Conferir última tentativa</summary>
          <p>Você marcou {ultimaCorrigida.resposta}. Gabarito da questão, alternativa {q.gabarito}.</p>
        </details>}
        {dados.notas[q.id]&&<blockquote>{dados.notas[q.id]}</blockquote>}
        <div className="ds-cabeca"><small>
          {erros&&ultimaCorrigida&&<>{quantos} {quantos===1?"erro":"erros"} · {ultimaCorrigida.certa?"Corrigida":"Último erro"} em {curto(chaveDoDia(ultimaCorrigida.data))}</>}
          {rev&&proxima&&<>Data de revisão · {curto(proxima)}/{proxima.slice(0,4)}</>}
        </small><button className="botao" onClick={()=>comecar([e])}>Abrir questão <ChevronRight size={16}/></button></div>
      </article>})}
      {limite<resultado.length&&<button className="botao" onClick={()=>ampliar(l=>l+12)}>Mostrar mais</button>}
    </>}
  </>;
}

function Agenda({itens,hoje,comecar}:{itens:Estado[];hoje:string;comecar:Comecar}) {
  const [foco,focar]=useState("");
  const doDia=(d:string)=>itens.filter(e=>d===hoje?e.devida||e.proxima===hoje:e.proxima===d);
  const recorte=foco?doDia(foco):[];
  const [semana,paginar]=useState(0);
  const [mensal,mudarVisao]=useState(false);
  const ano=Number(hoje.slice(0,4)),mes=Number(hoje.slice(5,7))-1+semana;
  const primeiro=new Date(Date.UTC(ano,mes,1));
  const primeiroDia=primeiro.toISOString().slice(0,10);
  const totalDias=new Date(Date.UTC(ano,mes+1,0)).getUTCDate();
  const titulo=primeiro.toLocaleDateString("pt-BR",{month:"long",year:"numeric",timeZone:"UTC"});
  useEffect(()=>focar(""),[semana]);
  const dias=mensal?Array.from({length:totalDias},(_,i)=>somarDias(primeiroDia,i)):
    Array.from({length:7},(_,i)=>somarDias(hoje,semana*7+i));
  return <section className="ds-papel"><div className="ds-cabeca"><h2>Agenda de revisão</h2><a href="#/cronograma">Ajustar ritmo</a>
    <div className="ds-filtros">
      <button onClick={()=>{focar("");paginar(0);mudarVisao(!mensal)}}>{mensal?"Ver semana":"Ver mês"}</button>
      <button disabled={!semana} onClick={()=>paginar(s=>s-1)}>Anterior</button>
    <button onClick={()=>paginar(0)}>Hoje</button><button onClick={()=>paginar(s=>s+1)}>Próxima</button></div></div>
    {mensal&&<h3 aria-live="polite">{titulo}</h3>}
    <div className="ds-agenda">
      {mensal&&["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"].map(d=><small key={d}>{d}</small>)}
      {dias.map((d,i)=><button key={d} disabled={d<hoje} aria-pressed={foco===d} style={mensal&&!i?{gridColumnStart:diaDaSemana(d)+1}:undefined}
        onClick={()=>focar(foco===d?"":d)}><small>{d===hoje?"Hoje":mensal?d.slice(8):curto(d)}</small><strong>{d<hoje?"·":doDia(d).length}</strong></button>)}
    </div>
    {foco&&<div className="ds-cabeca" role="status"><p>{curto(foco)}/{foco.slice(0,4)} · {recorte.length?agrupar(recorte,q=>q.tema).map(g=>g.nome+" ("+g.itens.length+")").join(", "):"Sem revisões."}</p>
      {recorte.length>0&&<button className="botao" onClick={()=>comecar(recorte.slice(0,20))}>Treinar agora · {Math.min(20,recorte.length)}</button>}</div>}
    <small><Clock3 size={14}/> Hoje inclui as atrasadas e as que ainda vão vencer. A previsão muda quando você responde.</small>
    <details><summary>Como funciona a revisão?</summary>
      <p>Ao errar, você volta ao início da sequência. Cada acerto agenda uma nova tentativa conforme a confiança marcada. Depois de acertar a última revisão, a questão sai da fila.</p>
      <p>Certeza · {INTERVALOS.seguro.join(", ")} dias</p><p>Dúvida · {INTERVALOS.duvida.join(", ")} dias</p><p>Chute · {INTERVALOS.chute.join(", ")} dias</p>
    </details>
  </section>;
}

function Incidencia({itens,comecar}:{itens:Estado[];comecar:Comecar}) {
  const [area,mudar]=useState("");
  const [busca,buscarTema]=useState("");
  const base=itens.filter(e=>e.q.prova.tipo==="objetiva"&&e.q.gabarito);
  const classificadas=base.filter(e=>e.q.tema && e.q.tema!=="Sem classificação");
  const recorte=area?classificadas.filter(e=>e.q.area===area):classificadas;
  const grupos=agrupar(recorte,q=>q.tema).filter(g=>buscar(g.nome).includes(buscar(busca.trim())));
  return <>
    <div className="ds-convite"><img alt="" src={gigi}/><div><h2>Frequência no TEP</h2>
      <p>O levantamento considera {classificadas.length} de {base.length} questões objetivas com gabarito. A porcentagem usa as questões classificadas da área selecionada.</p>
    </div></div>
    <div className="ds-filtros"><label className="ds-busca"><Search size={18}/><input type="search" aria-label="Buscar tema" placeholder="Buscar tema" value={busca} onChange={e=>buscarTema(e.target.value)}/></label>
      <select aria-label="Filtrar área" value={area} onChange={e=>mudar(e.target.value)}><option value="">Todas as áreas</option>
        {agrupar(classificadas,q=>q.area).map(g=><option key={g.nome}>{g.nome}</option>)}</select>
    </div>
    {!grupos.length&&<p>Nenhum tema encontrado.</p>}
    {grupos.map(g=>{
      const feitas=g.itens.filter(i=>i.ultimaCorrigida);
      const certas=feitas.filter(i=>i.ultimaCorrigida?.certa);
      return <article key={g.nome} className="ds-item ds-topico">
        <div><h3>{g.nome}</h3><p>{g.itens.length} questões · {taxa(g.itens.length,recorte.length)} do recorte</p>
          <progress aria-label={"Cobertura em "+g.nome} value={feitas.length} max={g.itens.length}/>
          <small><Check size={14}/> {certas.length} acertos nas {feitas.length} respondidas, pela última tentativa</small></div>
        <button className="botao" onClick={()=>comecar(priorizar(g.itens).slice(0,10))}>Treinar {Math.min(g.itens.length,10)} <ChevronRight size={17}/></button>
      </article>
    })}
  </>;
}
