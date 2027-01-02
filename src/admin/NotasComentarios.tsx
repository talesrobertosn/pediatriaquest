import {useMemo,useState,type CSSProperties} from "react";
import {ROTULO_FAIXA,ROTULO_MOTIVO,corDaNota,tintaDaNota,distribuicaoNotas,efeitoReescritas,faixaDaNota,mediaFormatada,motivosSomados,
  notasPorSemana,ordenarResumos,resumoGeral,saldoNotas,type FaixaNota,type NotaRecente,type ResumoNota} from "../treino/notasComentario";
import {numero} from "./indicadores";
import {usarLotes} from "./usarLotes";
import "./notas.css";

/** As notas dos comentários por faixa. A tela inteira da triagem fica em modulos/Triagem.tsx. */
const FAIXAS:[FaixaNota,string][]=[
  ["prioridade","Média abaixo de 6 com 3 notas ou mais, ou uma nota de 1 a 3 com mensagem. Reescrever primeiro."],
  ["atencao","Média abaixo de 7,5 ou notas muito espalhadas, ou uma nota de 5 ou menos quando ainda há poucas notas."],
  ["post","Média 9 ou mais, com 2 notas ou mais. Bom modelo de comentário e bom tema de post."],
  ["normal","As demais questões que já receberam nota."]
];
const pct=(n:number,t:number)=>t?Math.round(100*n/t):0;
const editor=(id:string)=>"#/admin/questoes/"+encodeURIComponent(id);

export function Selo({nota}:{nota:number|string}){
  return <span className="nc-selo" style={{"--av-cor":corDaNota(Number(nota)),"--av-tinta":tintaDaNota(Number(nota))} as CSSProperties}>{Number.isInteger(nota)?nota:mediaFormatada(nota)}</span>;
}

export function NotasPorFaixa({resumos,recentes,titulo}:{resumos:ResumoNota[];recentes:NotaRecente[];titulo:(id:string)=>string}){
  const {limite,reiniciar,ampliar,foco}=usarLotes(60);
  const [faixa,escolher]=useState<FaixaNota>(()=>FAIXAS.find(([f])=>resumos.some(r=>faixaDaNota(r)===f))![0]);
  const c=useMemo(()=>{
    const geral=resumoGeral(resumos),dist=distribuicaoNotas(recentes);
    return {geral,dist,saldo:saldoNotas(dist.contagem),semanas:notasPorSemana(recentes,12),motivos:motivosSomados(resumos),reescritas:efeitoReescritas(resumos)};
  },[resumos,recentes]);
  const {contagem,total}=c.dist,maior=Math.max(1,...contagem),maiorSemana=Math.max(1,...c.semanas.map(s=>s.n));
  const soma=(a:number,b:number)=>contagem.slice(a,b).reduce((t,n)=>t+n,0);
  const daFaixa=(f:FaixaNota)=>resumos.filter(r=>faixaDaNota(r)===f);
  const lista=ordenarResumos(daFaixa(faixa),faixa);
  return <>
    <div className="pa-cards">
      <article><h3>Média geral</h3><strong>{c.geral.media===null?"–":mediaFormatada(c.geral.media)}</strong><p>{numero(c.geral.notas)} notas em {numero(c.geral.questoes)} questões.</p></article>
      <article><h3>Saldo das notas</h3><strong>{c.saldo===null?"–":(c.saldo>0?"+":"")+c.saldo}</strong><p>Porcentagem de 9 e 10 menos a de 1 a 6.</p></article>
      <article><h3>Notas 9 e 10</h3><strong>{pct(soma(8,10),total)}%</strong><p>{numero(soma(8,10))} das {numero(total)} recentes.</p></article>
      <article><h3>Notas de 5 ou menos</h3><strong>{pct(soma(0,5),total)}%</strong><p>{numero(soma(0,5))} das {numero(total)} recentes.</p></article>
    </div>
    <section><h3>Questões por faixa</h3>
      <div className="nc-abas" role="group" aria-label="Faixa">{FAIXAS.map(([f])=><button key={f} className="botao" aria-pressed={faixa===f} onClick={()=>{escolher(f);reiniciar()}}>{ROTULO_FAIXA[f]} · {daFaixa(f).length}</button>)}</div>
      <p>{FAIXAS.find(([f])=>f===faixa)![1]}</p>
      {!lista.length?<p>Nenhuma questão nesta faixa.</p>:<ul className="pa-lista">{lista.slice(0,limite).map((r,i)=><li key={r.id_questao}>
        <Selo nota={Number(r.media)}/><div><b>{titulo(r.id_questao)}</b>
          <small>{r.n} {r.n===1?"nota":"notas"} · de {r.minima} a {r.maxima}{r.mensagens>0&&" · "+r.mensagens+(r.mensagens===1?" mensagem":" mensagens")}{Object.entries(r.motivos??{}).map(([m,n])=>" · "+(ROTULO_MOTIVO[m]??m)+" ("+n+")")}</small></div>
        <a ref={foco(i)} href={editor(r.id_questao)}>Editar</a></li>)}</ul>}
      {lista.length>limite&&<button type="button" className="pn-botao contorno nc-ampliar" onClick={ampliar}>Ver mais · {numero(Math.min(60,lista.length-limite))}</button>}
      {lista.length>60&&<p role="status">Mostrando {numero(Math.min(limite,lista.length))} de {numero(lista.length)}.</p>}
    </section>
    <div className="nc-duas">
      <article><h3>Como as notas se distribuem</h3><ol className="nc-colunas" aria-label="Notas de 1 a 10">{contagem.map((n,i)=><li key={i} style={{"--h":100*n/maior+"%","--av-cor":corDaNota(i+1)} as CSSProperties}>
        <span>{n||""}</span><i aria-hidden="true"/><b aria-label={"Nota "+(i+1)+": "+n}>{i+1}</b></li>)}</ol></article>
      <article><h3>Semana a semana</h3><ol className="nc-colunas" aria-label="Notas por semana">{c.semanas.map(s=>{
        const dia=s.inicio.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"});
        return <li key={dia} title={"Semana de "+dia+": "+s.n+" notas"+(s.media===null?"":", média "+mediaFormatada(s.media))} style={{"--h":100*s.n/maiorSemana+"%","--av-cor":s.media===null?"transparent":corDaNota(s.media)} as CSSProperties}>
          <span>{s.media===null?"":mediaFormatada(s.media)}</span><i aria-hidden="true"/><b>{dia}</b></li>})}</ol><p>A altura é a quantidade; o número e a cor são a média.</p></article>
      <article><h3>O que faltou</h3>{!c.motivos.length?<p>Ninguém marcou motivo ainda.</p>:<ul>{c.motivos.map(([m,n])=><li key={m}>{ROTULO_MOTIVO[m]??m}: <b>{n}</b></li>)}</ul>}</article>
      <article><h3>Efeito das reescritas</h3>{!c.reescritas.length?<p>Quando um comentário com nota for reescrito, o antes e o depois aparecem aqui.</p>:
        <ul>{c.reescritas.slice(0,8).map(r=><li key={r.id_questao}><a href={editor(r.id_questao)}>{titulo(r.id_questao)}</a>: {mediaFormatada(r.antes)} para {mediaFormatada(r.depois)}</li>)}</ul>}</article>
    </div>
  </>;
}
