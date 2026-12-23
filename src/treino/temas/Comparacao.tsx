import {useMemo,useReducer,useState} from "react";
import {lerConsulta,trocarConsulta} from "../../rota";
import {usarBancoReal} from "../Percentuais";
import {lerGrupo,ordenarTemas,type Leitura,type Ordem} from "./dificuldade";
import type {Assunto} from "./ranking";

export function usarDificuldade(lista:Assunto[],visitante=false){
  const banco=usarBancoReal(true);
  const [,atualizar]=useReducer(n=>n+1,0);
  const ordem:Ordem=lerConsulta().get("ordem")==="derruba"?"derruba":"cai";
  function escolher(valor:Ordem){
    const consulta=lerConsulta();
    consulta.set("ordem",valor);
    trocarConsulta(consulta.toString());
    atualizar();
  }
  const leituras=useMemo(()=>{
    const mapa=new Map<string,Leitura>();
    if(banco) for(const a of ordenarTemas(lista,mapa,"cai",visitante))
      mapa.set(a.chave,lerGrupo(a.itens.map(i=>i.q),banco));
    return mapa;
  },[lista,banco,visitante]);
  const assuntos=useMemo(()=>ordenarTemas(lista,leituras,ordem,visitante),[lista,leituras,ordem,visitante]);
  const controle=<div className="tq-ordem" role="group" aria-label="Ordenar assuntos">
    <span className="tq-rotulo">Ordenar por</span>
    <button type="button" aria-pressed={ordem==="cai"} onClick={()=>escolher("cai")}>Mais cai</button>
    <button type="button" aria-pressed={ordem==="derruba"} onClick={()=>escolher("derruba")}>Mais derruba</button>
    <p className="tq-meta" role="status">{banco===null?"Acertos da prova indisponíveis. Mantivemos a ordem de frequência.":
      !banco?"Carregando acertos…":ordem==="derruba"?"Menor acerto primeiro. Assuntos com poucos dados ficam no fim.":"Assuntos mais frequentes primeiro."}</p>
  </div>;
  return {leituras,assuntos,controle,derruba:ordem==="derruba"&&!!banco};
}

export function Acerto({media,pessoal=null}:{media:number|null;pessoal?:number|null}){
  return <span className="prova-media">
    {media===null?"Acerto na prova real · poucos dados":<>
      {pessoal===null?<>Acerto na prova real <b>{Math.round(media)}%</b></>:<>Você <b>{pessoal}%</b>, prova real <b>{Math.round(media)}%</b></>}
      <span aria-hidden="true"><i style={{width:media+"%"}}/></span>
    </>}
  </span>;
}

export function Detalhes({leitura,pessoal}:{leitura?:Leitura;pessoal?:number|null}){
  const [aberto,abrir]=useState(false);
  if(!leitura) return null;
  return <span className="tq-real">
    <Acerto media={leitura.media} pessoal={pessoal}/>
    <button type="button" aria-expanded={aberto} onClick={()=>abrir(!aberto)}>
      {aberto?"Fechar detalhes":"Ver anos e questões"}</button>
    {aberto&&<span className="tq-anos">
      <b>Anos do TEP por década</b>
      {leitura.decadas.map(([inicio,anos])=><span key={inicio}><b>{inicio}</b> {anos.join(", ")}</span>)}
      {!!leitura.dificeis.length&&<><b>Questões com menor acerto</b>
        {leitura.dificeis.map(q=><a key={q.id} href={"#/questao/"+encodeURIComponent(q.id)}>TEP {q.ano} · Questão {q.numero} · {Math.round(q.acerto)}%</a>)}</>}
    </span>}
  </span>;
}
