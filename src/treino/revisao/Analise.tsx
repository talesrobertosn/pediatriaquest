import {useMemo,useState,type ReactNode} from "react";
import {chaveDoDia,inicioDaChave,somarDias} from "../../util/dia";
import type {DiaRevisao} from "../../estado/planoRevisao";
import type {Tentativa} from "../tipos";
import {Medidor} from "../desempenho/graficos";
import {milhar,Segmentos} from "../cadernos/Comuns";
import {Grafico} from "./Grafico";
import {atrasos,estagios,movimento,pct,resumoPeriodo,retencao,serie,type Evento,type Mapa,type Registros} from "./painel";

export type Retrato={dia:string;vencidas:number;pendentes:number};
const inteira=(d:string)=>d.split("-").reverse().join("/");
const Cartao=({titulo,texto,largo,children}:{titulo:string;texto:string;largo?:boolean;children:ReactNode})=>
  <article className={"rv-folha"+(largo?" rv-folha--larga":"")}><header><h3>{titulo}</h3><p>{texto}</p></header>{children}</article>;
const Barras=({linhas}:{linhas:{nome:string;valor:string;parte:number;nota?:string}[]})=><ul className="rv-barras">{linhas.map(l=>
  <li key={l.nome}><span>{l.nome}</span><b>{l.valor}</b><Medidor valor={l.parte}/>{l.nota&&<small>{l.nota}</small>}</li>)}</ul>;

/** O que as revisões estão construindo (do Orto, src/componentes/revisao/AnaliseRevisao.tsx). */
export function Analise({registros,eventos,historico,mapa,plano,teto,retratos,agora,aoDia}:{registros:Registros;eventos:Evento[];historico:Tentativa[];mapa:Mapa;
  plano:Map<string,DiaRevisao>;teto:number|null;retratos:Retrato[];agora:number;aoDia:(dia:string)=>void}){
  const [periodo,definir]=useState<"7"|"30"|"90">("30");
  const dias=Number(periodo), hoje=chaveDoDia(agora);
  const d=useMemo(()=>({serie:serie(eventos,dias,agora),comparado:resumoPeriodo(eventos,dias,agora),retencao:retencao(eventos),movimento:movimento(historico,dias,agora),
    atraso:atrasos(registros,agora),estagios:estagios(registros),meses:serie(eventos,182,agora)}),[eventos,historico,registros,dias,hoje]); // eslint-disable-line react-hooks/exhaustive-deps
  const {atual,anterior}=d.comparado, dif=(atual.acerto??0)-(anterior.acerto??0);
  const frente=Array.from({length:14},(_,i)=>somarDias(hoje,i));
  const maiorAtraso=Math.max(1,...d.atraso.map(x=>x.n)), maiorEstagio=Math.max(1,...d.estagios.map(x=>x.n));
  const areas=useMemo(()=>{
    const linhas=new Map<string,{n:number;certas:number;vencidas:number}>(), de=inicioDaChave(somarDias(hoje,1-dias));
    const linha=(id:string)=>{const nome=mapa.get(id)?.tema??"Outros temas";if(!linhas.has(nome)) linhas.set(nome,{n:0,certas:0,vencidas:0});return linhas.get(nome)!};
    for(const e of eventos) if(e.em>=de&&e.correta!==null){const l=linha(e.id);l.n++;l.certas+=Number(e.correta)}
    for(const [id,r] of Object.entries(registros)){const v=atrasos({[id]:r},agora).reduce((s,x)=>s+x.n,0);if(v) linha(id).vencidas+=v}
    return [...linhas].sort((a,b)=>b[1].n-a[1].n||b[1].vencidas-a[1].vencidas);
  },[eventos,registros,mapa,dias,hoje]); // eslint-disable-line react-hooks/exhaustive-deps

  return <>
    <header className="rv-cabeca"><div><h2>O que suas revisões estão construindo?</h2><p>Resultado e constância nas questões do recorte escolhido acima.</p></div>
      <Segmentos nome="Período da análise" valor={periodo} aoMudar={definir} opcoes={[["7","7 dias"],["30","30 dias"],["90","90 dias"]]}/></header>
    {!eventos.length?<p className="rv-folha rv-aviso">Assim que você responder uma questão pela segunda vez, os gráficos aparecem aqui: acerto nas revisões, constância e o que a memória segurou depois de uma pausa.</p>:<>
    <dl className="rv-numeros">
      <div><dt>Respostas em revisão</dt><dd>{milhar(atual.respostas)}</dd><small>{milhar(anterior.respostas)} nos {dias} dias anteriores</small></div>
      <div><dt>Acerto em revisão</dt><dd>{atual.acerto===null?"–":atual.acerto+"%"}</dd><small>{atual.n<10?"Poucos dados para comparar":anterior.n<10?"Período anterior com poucos dados":(dif>0?"+":"")+dif+" pontos, antes "+anterior.acerto+"%"}</small></div>
      <div><dt>Dias com revisão</dt><dd>{atual.dias}<small> de {dias}</small></dd><small>{anterior.dias} no período anterior</small></div>
      <div><dt>Questões diferentes</dt><dd>{milhar(atual.unicas)}</dd><small>Repetir a mesma não aumenta este número</small></div>
    </dl>
    <div className="rv-graficos">
      <Cartao largo titulo="Revisões ao longo do tempo" texto="Respostas e questões distintas por dia.">
        <Grafico rotulo="Atividade em revisão" teto={teto} datas={d.serie.map(x=>x.dia)} series={[{nome:"Questões distintas",valores:d.serie.map(x=>x.unicas)},{nome:"Respostas",valores:d.serie.map(x=>x.feitas),linha:true}]}/></Cartao>
      <Cartao titulo="Seu acerto nas revisões" texto="Dia sem resposta fica sem ponto.">
        <Grafico rotulo="Acerto por dia em revisão" porcentagem datas={d.serie.map(x=>x.dia)} series={[{nome:"Acerto",valores:d.serie.map(x=>x.acerto),linha:true}]}/></Cartao>
      <Cartao titulo="Próximas duas semanas" texto="O que já está agendado. Novas respostas mudam esta previsão.">
        <Grafico inicial={0} rotulo="Revisões planejadas" teto={teto} datas={frente} series={[{nome:"Planejadas",valores:frente.map(k=>plano.get(k)?.ids.length??0)}]}/></Cartao>
      <Cartao titulo="Acerto depois de uma pausa" texto="Pelo tempo desde a resposta anterior. Menos de um dia é reaprendizado, ainda não é memória longa.">
        <Barras linhas={d.retencao.map(f=>({nome:f.nome,valor:f.acerto===null?"–":f.acerto+"%",parte:f.acerto??0,nota:f.n+(f.n===1?" resposta":" respostas")+(f.n>0&&f.n<10?", ainda poucas":"")}))}/></Cartao>
      <Cartao titulo="Há quanto tempo venceram" texto="Pela data original da revisão, antes de o ritmo distribuir.">
        <Barras linhas={d.atraso.map(f=>({nome:f.nome,valor:milhar(f.n),parte:100*f.n/maiorAtraso}))}/></Cartao>
      <Cartao titulo="Onde estão no ciclo" texto="Terminar o ciclo é passar por todos os intervalos. Não é garantia de domínio.">
        <Barras linhas={d.estagios.map(f=>({nome:f.nome,valor:milhar(f.n),parte:100*f.n/maiorEstagio}))}/></Cartao>
      <Cartao titulo="Entradas e conclusões" texto="Entrada é a questão que passou a precisar de revisão. Conclusão é o fim da escada de intervalos.">
        <Grafico rotulo="Entradas e conclusões no ciclo" datas={d.movimento.map(x=>x.dia)} series={[{nome:"Entraram",valores:d.movimento.map(x=>x.entradas)},{nome:"Concluídas",valores:d.movimento.map(x=>x.concluidas)}]}/></Cartao>
      <Cartao largo titulo="Cada dia deixa uma marca" texto="Os últimos seis meses. Toque num dia para ver o que foi revisado.">
        <div className="rv-calor">{d.meses.map(x=>{const texto=inteira(x.dia)+": "+x.feitas+(x.feitas===1?" revisão":" revisões")+(x.acerto===null?"":", "+x.acerto+"% de acerto");
          return <button type="button" key={x.dia} data-nivel={x.feitas===0?0:x.feitas<5?1:x.feitas<15?2:3} title={texto} aria-label={texto} onClick={()=>aoDia(x.dia)}>{inteira(x.dia).slice(0,5)}</button>})}</div>
        <p className="rv-nota">{inteira(d.meses[0].dia)} até hoje. Quanto mais forte a cor, mais revisões.</p></Cartao>
      {retratos.length>1&&<Cartao largo titulo="A fila está diminuindo?" texto="Um retrato da fila inteira por dia em que você abriu esta página neste aparelho. Os filtros não mudam este gráfico.">
        <Grafico rotulo="Retratos da fila" datas={retratos.map(o=>o.dia)} series={[{nome:"Vencidas",valores:retratos.map(o=>o.vencidas),linha:true},{nome:"Pendentes no ciclo",valores:retratos.map(o=>o.pendentes),linha:true}]}/></Cartao>}
    </div></>}
    {areas.length>0&&<details className="rv-folha rv-tabela"><summary>Ver resultados por área</summary><div><table>
      <thead><tr><th scope="col">Área</th><th scope="col">Respostas em {dias} dias</th><th scope="col">Acerto</th><th scope="col">Vencidas agora</th></tr></thead>
      <tbody>{areas.map(([nome,l])=><tr key={nome}><th scope="row">{nome}</th><td>{l.n}</td><td>{l.n?pct(l.certas,l.n)+"%":"–"}</td><td>{l.vencidas}</td></tr>)}</tbody></table></div></details>}
    {eventos.length>0&&<p className="rv-nota">Acerto em questão repetida não vale como nota de uma prova inédita.</p>}
  </>;
}
