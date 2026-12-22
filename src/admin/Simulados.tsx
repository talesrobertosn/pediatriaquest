import {useEffect,useState} from "react";
import {calendario,conferirAgenda,sugerir,type Agenda} from "./agenda";
import {acervo} from "../treino/acervo";
import {enderecoDaFigura,temFigura} from "../treino/imagens";
import type {Questao} from "../treino/tipos";
import {candidatas,montar,trocar,tamanhos,serializar,restaurar,type Edicao} from "./montagem";

import {Nacional} from "./Nacional";

export function Simulados(){
  const [privado,mudar]=useState(false);
  return <>
    <div className="pa-linha"><button className="botao" onClick={()=>mudar(!privado)}>{privado?"Simulado Nacional":"Rascunho privado em arquivo"}</button></div>
    {privado?<Privado/>:<Nacional/>}
  </>;
}

function Privado(){
  const [pool,receber]=useState<Questao[]>();
  const [erro,falhar]=useState(false);
  useEffect(()=>{
    let ativo=true;
    acervo().then(b=>{if(ativo)receber(candidatas(b))}).catch(()=>{if(ativo)falhar(true)});
    return ()=>{ativo=false};
  },[]);
  if(erro)return <p role="alert">Não foi possível carregar as questões. Use Atualizar para tentar de novo.</p>;
  if(!pool)return <p role="status">Conferindo as questões do TEP…</p>;
  return <Montagem pool={pool}/>;
}

function Montagem({pool}:{pool:Questao[]}){
  const [mes,definirMes]=useState(()=>new Date().toLocaleDateString("sv-SE",{timeZone:"America/Sao_Paulo"}).slice(0,7));
  const [total,definirTotal]=useState(50);
  const [edicao,definir]=useState<Edicao>();
  const [mensagem,avisar]=useState("");
  const [lendo,aguardar]=useState(false);
  const [anterior,excluir]=useState<Edicao>();
  const omitidas=new Set(anterior?.itens.map(q=>q.id));
  const disponiveis=anterior?pool.filter(q=>!omitidas.has(q.id)):pool;
  const temas=new Map<string,number>();
  for(const q of edicao?.itens??[])temas.set(q.tema,(temas.get(q.tema)??0)+1);
  function sortear(){
    const rodada=edicao?.mes===mes&&edicao.itens.length===total?edicao.rodada+1:1;
    try{
      const nova=montar(disponiveis,mes,total,rodada);
      if(edicao?.mes===mes&&edicao.agenda)nova.agenda=edicao.agenda;
      definir(nova);
      avisar("Sorteio "+rodada+" concluído. Confira os temas e as questões.");
    }catch{avisar("Confira o mês e a quantidade de questões disponíveis.")}
  }
  function substituir(pos:number){
    if(!edicao)return;
    const nova=trocar(disponiveis,edicao,pos);
    if(!nova){avisar("Não há outra questão disponível desse tema.");return}
    definir(nova);
    avisar("Questão "+(pos+1)+" substituída por outra do mesmo tema.");
  }
  function agendar(agenda?:Agenda){
    if(edicao)definir({...edicao,agenda});
    avisar("");
  }
  let problema="",ultimo="";
  if(edicao?.agenda){
    try{ultimo=conferirAgenda(edicao.agenda,edicao.mes).ultimo}
    catch(e){problema=e instanceof Error?e.message:"Confira o calendário."}
  }
  function baixar(ics=false){
    if(!edicao)return;
    if(problema)return;
    const arquivo=ics&&edicao.agenda?calendario(edicao.agenda,edicao.mes,edicao.rodada,edicao.itens.length):serializar(edicao);
    const url=URL.createObjectURL(new Blob([arquivo],{type:ics?"text/calendar;charset=utf-8":"application/json"}));
    const a=document.createElement("a");
    a.href=url;a.download="simulado-tep-"+edicao.mes+"-"+edicao.rodada+(ics?".ics":".json");a.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  async function abrir(file?:File,bloquear=false){
    if(!file)return;
    aguardar(true);
    try{
      if(file.size>16384)throw Error();
      const nova=restaurar(pool,await file.text());
      if(bloquear){
        excluir(nova);
        avisar("No próximo sorteio, as questões da edição anterior ficarão de fora. O rascunho atual foi mantido.");
        return;
      }
      definir(nova);definirMes(nova.mes);definirTotal(nova.itens.length);
      avisar("Rascunho aberto. As questões foram conferidas no acervo atual.");
    }catch{avisar("Arquivo inválido ou com questões indisponíveis. Confira o rascunho.")}
    finally{aguardar(false)}
  }
  return <>
    <p>Rascunho privado. O sorteio usa questões objetivas do TEP com gabarito. A distribuição segue a frequência dos temas no acervo.</p>
    <div className="pa-filtros">
      <label>Mês da edição<input type="month" value={mes} onChange={e=>definirMes(e.target.value)}/></label>
      <label>Questões<select value={total} onChange={e=>definirTotal(Number(e.target.value))}>
        {tamanhos.map(n=><option key={n} disabled={n>disponiveis.length}>{n}</option>)}
      </select></label>
      <button className="botao" disabled={!mes||total>disponiveis.length||lendo} onClick={sortear}>{edicao?"Refazer sorteio":"Montar simulado"}</button>
      <label>Abrir rascunho<input type="file" accept=".json" disabled={lendo} onChange={e=>{abrir(e.target.files?.[0]);e.target.value=""}}/></label>
    </div>
    <details className="pa-excluir">
      <summary>Evitar repetições entre edições</summary>
      <label>Excluir do próximo sorteio as questões deste arquivo
        <input type="file" accept=".json" disabled={lendo} onChange={e=>{abrir(e.target.files?.[0],true);e.target.value=""}}/>
      </label>
      {anterior&&<p>{anterior.itens.length} questões de {anterior.mes.split("-").reverse().join("/")} fora dos próximos sorteios e das trocas. <button className="botao" onClick={()=>{excluir(undefined);avisar("Todas as questões estão disponíveis para sorteio.")}}>Remover exclusão</button></p>}
    </details>
    <p role="status">{mensagem}</p>
    {edicao&&<>
      <div className="pa-linha"><h3>TEP · {edicao.mes.split("-").reverse().join("/")} · {edicao.itens.length} questões</h3>
        <button className="botao" disabled={!!problema||lendo} onClick={()=>baixar()}>Baixar rascunho</button>
      </div>
      <p>Baixe antes de sair ou sortear de novo. O arquivo guarda a ordem e os identificadores das questões. Nada será publicado aos alunos.</p>
      <article>
        <h3>Calendário da edição</h3>
        <p>Horário de Brasília. As datas são uma sugestão para o rascunho. O calendário não abre a prova para os alunos.</p>
        {edicao.agenda?<fieldset disabled={lendo} className="pa-agenda">
          <legend>Período e duração</legend>
          <div className="pa-opcoes">
            <label>Abertura<input type="datetime-local" value={edicao.agenda.abre} onChange={e=>agendar({...edicao.agenda!,abre:e.target.value})}/></label>
            <label>Encerramento<input type="datetime-local" value={edicao.agenda.fecha} onChange={e=>agendar({...edicao.agenda!,fecha:e.target.value})}/></label>
            <label>Duração em minutos<input type="number" min={1} max={1440} value={edicao.agenda.minutos||""} onChange={e=>agendar({...edicao.agenda!,minutos:Number(e.target.value)})}/></label>
          </div>
          {problema?<p role="alert">{problema}</p>:<p>Último início com tempo integral · {ultimo.slice(0,10).split("-").reverse().join("/")} às {ultimo.slice(11)}</p>}
          <div className="pa-linha">
            <button className="botao" disabled={!!problema} onClick={()=>baixar(true)}>Baixar calendário (.ics)</button>
            <button className="botao" onClick={()=>agendar()}>Remover datas</button>
          </div>
        </fieldset>:<button className="botao" disabled={lendo} onClick={()=>agendar(sugerir(edicao.mes,edicao.itens.length))}>Planejar datas</button>}
      </article>
      <details><summary>Distribuição por tema</summary>
        <ul>{[...temas].sort((a,b)=>b[1]-a[1]).map(([tema,n])=><li key={tema}>{tema} · {n}</li>)}</ul>
      </details>
      <ol className="pa-lista">{edicao.itens.map((q,i)=><li key={i}>
        <div>
          <b>{i+1}. {q.tema}</b>
          <small>{q.prova.nome} · Questão {q.numero}{temFigura(q)?" · Com imagem":""}</small>
          <details key={q.id}><summary>Conferir questão {i+1}</summary>
            <p>{q.enunciado}</p>
            {q.imagem&&<img className="pa-figura" loading="lazy" src={import.meta.env.BASE_URL+"provas/"+q.imagem} alt={"Figura da questão "+q.numero+" do "+q.prova.nome} data-dimensoes="reserva" width={800} height={600} decoding="async"/>}
            {q.figuras?.map(f=><img key={f.arquivo} className="pa-figura" loading="lazy" src={enderecoDaFigura(f.arquivo)??undefined} alt={f.legenda} data-dimensoes="reserva" width={800} height={600} decoding="async"/>)}
            {q.alternativas?.map((a,j)=><p key={j}><b>{(q.letras??"ABCDE")[j]}</b> {a}</p>)}
            <b>Gabarito da banca · {q.gabarito}</b>
          </details>
        </div>
        <button className="botao" disabled={lendo} aria-label={"Trocar questão "+(i+1)} onClick={()=>substituir(i)}>Trocar</button>
      </li>)}</ol>
    </>}
  </>;
}
