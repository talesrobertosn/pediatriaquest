import {useMemo,useState,useRef} from "react";
import {registros} from "../treino/historico";
import type {PainelProps,Prova,Questao} from "../treino/tipos";
import {usePalco} from "../arte/animada/relogio";
import {useTurma} from "../componentes/Turma";
import manha from "../arte/estudo/sala-dia.webp";
import noite from "../arte/estudo/sala-noite.webp";

function SalaDeProva(){
  const {escuro,pausa}=useTurma();
  const luz=useRef<HTMLSpanElement>(null);
  const mover=useMemo(()=>{
    let tempo=0;
    return (dt:number)=>{
      tempo+=dt;
      if(luz.current) luz.current.style.transform=`translateX(${8*Math.sin(tempo*.24)}%)`;
    };
  },[]);
  const {ref,visivel}=usePalco(pausa,mover);
  return <span ref={ref} className="provas-sala" aria-hidden="true">
    {visivel&&<img src={escuro?noite:manha} alt="" width={1120} height={184} loading="lazy" decoding="async"/>}
    <span ref={luz}/>
  </span>;
}

function banca(p:Prova){
  if(p.tipo==="simulado") return "Ped Simulados";
  if(p.tipo!=="externa") return "TEP";
  return p.id.startsWith("sbp-ten-")?"TEN":p.nome.split(" · ")[0];
}

export function catalogar(questoes:Questao[],dados:PainelProps["dados"]){
  const historico=registros(dados);
  const grupos=new Map<string,Questao[]>();
  for(const q of questoes){
    const lista=grupos.get(q.prova.id)??[];
    lista.push(q);
    grupos.set(q.prova.id,lista);
  }
  return [...grupos.values()].map(lista=>{
    const p=lista[0].prova;
    const comentarios=lista.filter(q=>q.comentada||q.comentario||q.conceito).length;
    const estados=[
      p.tipo==="discursiva"?"Discursiva":p.tipo==="simulado"?"Gabarito do Ped Questões":
      p.tipo==="objetiva"&&p.ano===2021?"Chave provisória, não oficial":
      lista.some(q=>q.gabarito)?p.preliminar?"Gabarito preliminar da banca":"Com gabarito":"Sem gabarito oficial",
      lista.some(q=>!q.gabarito&&q.provavel)&&"Resposta provável",
      comentarios===lista.length?"Comentada":comentarios?"Parcialmente comentada":"Sem comentários",
      p.tipo==="externa"&&lista.some(q=>!q.enunciado?.trim())&&"Tenha a prova em mãos"
    ].filter(Boolean);
    const ids=lista.map(q=>q.id);
    return {p,banca:banca(p),estados,ids,erros:ids.filter(id=>historico[id]?.c===false)};
  }).sort((a,b)=>b.p.ano-a.p.ano||a.p.nome.localeCompare(b.p.nome,"pt-BR",{numeric:true}));
}

export function Provas({questoes,dados,iniciar}:PainelProps){
  const provas=useMemo(()=>catalogar(questoes,dados),[questoes,dados]);
  const bancas=[...new Set(provas.map(p=>p.banca))].sort((a,b)=>a==="TEP"?-1:b==="TEP"?1:a.localeCompare(b,"pt-BR"));
  const [filtro,filtrar]=useState("");
  const [ano,escolher]=useState("");
  const lista=provas.filter(p=>!filtro||p.banca===filtro);
  return <section className="mesa-pagina">
    <SalaDeProva/>
    <header className="mesa-cabeca">
      <h1>Provas</h1>
      <p>Responda na ordem do caderno ou refaça só as questões que errou na última tentativa.</p>
    </header>
    <div className="provas-filtros">
      <label>Banca<select value={filtro} onChange={e=>{filtrar(e.target.value);escolher("")}}>
        <option value="">Todas as bancas</option>
        {bancas.map(b=><option key={b}>{b}</option>)}
      </select></label>
      <label>Ano<select value={ano} onChange={e=>escolher(e.target.value)}>
        <option value="">Todos os anos</option>
        {[...new Set(lista.map(({p})=>p.ano))].map(a=><option key={a}>{a}</option>)}
      </select></label>
      <a className="mesa-link" href="#/treinar/historico">Continuar uma sessão</a>
      <a className="mesa-link" href="#/treinar/provas">Cadernos por tipo</a>
    </div>
    {bancas.map(b=>{
      const edicoes=lista.filter(v=>v.banca===b&&(!ano||v.p.ano===+ano));
      return edicoes.length>0&&<section key={b}><h2>{b}</h2>
        <ul className="mesa-grade">{edicoes.map(({p,ids,estados,erros})=>
          <li key={p.id}><article className="provas-edicao">
            <h3>{p.nome}{!p.nome.includes(String(p.ano))&&" · "+p.ano}{p.tipo==="objetiva"?" · Objetiva":p.tipo==="discursiva"?" · Discursiva":""}</h3>
            <p>{estados.filter(e=>e!=="Discursiva").join(" · ")}</p>
            <div>
              <button className="mesa-botao" onClick={()=>iniciar(ids,"treino")}>Prova inteira</button>
              <button disabled={!erros.length} onClick={()=>iniciar(erros,"treino",true)}>Só erradas ({erros.length})</button>
            </div>
          </article></li>)}</ul>
      </section>;
    })}
  </section>;
}
