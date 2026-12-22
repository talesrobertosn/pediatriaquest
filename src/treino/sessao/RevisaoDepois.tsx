import {useMemo,useState} from "react";
import {Clock,RotateCcw} from "lucide-react";
import {dominada,type RegistroQuestao} from "../../estado/revisao";
import {lerDados,registros} from "../historico";
import {duracao} from "../ritmo";
import type {Dados,Iniciar,Questao,RevisaoDaSessao} from "../tipos";
import {errosAnteriores,sortearErrosAnteriores,tamanhosRevisao} from "./errosPosSessao";
import type {Linha} from "./calculosDaSessao";

/** Minutos por questão: a média das últimas respostas cronometradas, ou o ritmo padrão do cronograma. */
function minutosPorQuestao(dados:Dados){
  const t=dados.historico.filter(x=>x.segundos>0).slice(-200);
  return t.length>=10?t.reduce((s,x)=>s+x.segundos,0)/t.length/60:duracao;
}

/** "Refaça erros anteriores" (do Orto, src/componentes/revisao/ErrosAposSessao.tsx). */
export function ErrosAposSessao({acervo,dados,sessao,aberto,iniciar}:{acervo:Questao[];dados:Dados;sessao:Questao[];aberto:boolean;iniciar:Iniciar}){
  const excluir=useMemo(()=>new Set(sessao.map(q=>q.id)),[sessao]);
  const erros=useMemo(()=>errosAnteriores(acervo,registros(dados),excluir),[acervo,dados,excluir]);
  const minutos=useMemo(()=>minutosPorQuestao(dados),[dados]);
  const [nivel,mudar]=useState<string>("leve");
  const [aviso,avisar]=useState("");
  const opcoes=tamanhosRevisao(erros.length).filter((o,i,todas)=>todas.findIndex(x=>x.quantidade===o.quantidade)===i);
  const escolhida=opcoes.find(o=>o.id===nivel)??opcoes[0];
  const cerca=(n:number)=>"cerca de "+Math.max(1,Math.round(n*minutos))+" min";
  function comecar(){
    // Outra aba pode ter revisado parte da fila enquanto o resultado estava aberto.
    const ids=sortearErrosAnteriores(errosAnteriores(acervo,registros(lerDados()),excluir),escolhida.quantidade);
    if(!ids.length) avisar("Sua fila mudou. Os erros disponíveis já foram revisados.");
    else iniciar(ids,"treino",true);
  }
  return <div className="rs-cartao rs-refaca">
    <h3><RotateCcw aria-hidden="true"/> Refaça erros anteriores</h3>
    <p>Refazer um erro em outro dia mostra se você lembra do raciocínio. A sessão mistura assuntos e datas, e cada resposta atualiza a próxima revisão.</p>
    {escolhida?.quantidade?<details open={aberto}>
      <summary>Escolher revisão · {erros.length} {erros.length===1?"erro disponível":"erros disponíveis"}</summary>
      {opcoes.length>1&&<fieldset className="rs-escolhas rs-escolhas--niveis"><legend>Intensidade da revisão</legend>
        {opcoes.map(o=><label key={o.id}><input type="radio" name="rs-nivel" checked={escolhida.id===o.id} onChange={()=>mudar(o.id)}/><strong>{o.nome}</strong>
          <span>{o.quantidade} {o.quantidade===1?"questão":"questões"}</span><small><Clock aria-hidden="true"/> {cerca(o.quantidade)}</small></label>)}</fieldset>}
      <div className="ped-linha"><button onClick={comecar}>Revisar {escolhida.quantidade} {escolhida.quantidade===1?"erro anterior":"erros anteriores"}</button>
        {opcoes.length===1&&<small>{cerca(escolhida.quantidade)}</small>}<a href="#/">Encerrar por hoje</a></div>
    </details>:<p role="status">Sua fila de erros anteriores está em dia.</p>}
    {aviso&&<p role="status">{aviso}</p>}
  </div>;
}

/** "O que mudou com esta revisão" (do Orto, src/componentes/revisao/ResultadoRevisao.tsx). */
export function ResultadoRevisao({revisao,linhas,registro}:{revisao:RevisaoDaSessao;linhas:Linha[];registro:Record<string,RegistroQuestao>}){
  const feitas=linhas.filter(l=>l.situacao!=="pulada");
  const certas=feitas.filter(l=>l.situacao==="certa");
  const antes=(l:Linha)=>revisao.antes[l.q.id];
  const depressa=feitas.filter(l=>antes(l)&&(registro[l.q.id]?.q??0)-antes(l).q<86400000).length;
  const proximas=feitas.filter(l=>registro[l.q.id]?.proximaRevisao!=null);
  return <section className="rs-cartao rs-mudou" aria-labelledby="rs-mudou">
    <h2 id="rs-mudou">O que mudou com esta revisão</h2>
    <dl className="rs-numeros">{([["Questões revisadas",feitas.length],["Erros acertados agora",certas.filter(l=>antes(l)?.c===false).length],
      ["Avançaram de etapa",certas.filter(l=>(registro[l.q.id]?.sequencia??0)>(antes(l)?.sequencia??0)).length],["Ciclos completos",certas.filter(l=>dominada(registro[l.q.id])).length]] as const)
      .map(([t,v])=><div key={t}><dt>{t}</dt><dd>{v}</dd></div>)}</dl>
    <p>{depressa>0?(depressa===1?"1 questão foi reencontrada":depressa+" questões foram reencontradas")+" em menos de um dia: isso é reaprendizado. Uma revisão mais adiante confirma se ficou."
      :"O resultado foi guardado e os próximos intervalos foram atualizados."}</p>
    {!!proximas.length&&<details><summary>Ver os próximos agendamentos</summary><ul>{proximas.map(l=><li key={l.q.id}>{l.q.prova.nome} · Questão {l.q.numero}: {l.situacao==="errada"?"volta na Revisão de hoje":new Date(registro[l.q.id].proximaRevisao!).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})}</li>)}</ul></details>}
    <a href="#/revisao">Voltar à revisão</a>
  </section>;
}
