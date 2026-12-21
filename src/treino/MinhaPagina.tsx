import {useEffect,useMemo,useState} from "react";
import {ArrowRight,CalendarDays,Check,ChevronRight,History} from "lucide-react";
import {Personagem} from "../componentes/Personagem";
import {useTurma} from "../componentes/Turma";
import {Objeto} from "../componentes/Objeto";
import {META_STREAK_DIARIA} from "../estado/streak";
import {diaDaSemana,msAteAmanha} from "../util/dia";
import {calcular} from "./conquistas/motor";
import {ler,rodadas,type Rodada} from "./historico";
import {roteiro} from "./plano/roteiro";
import {chaveRitmo,duracao,lerPlano,type Plano} from "./ritmo";
import type {Estado} from "./sessao/motor";
import type {PainelProps,Questao} from "./tipos";
import "./minha-pagina.css";
import {Conta, type ContaProps} from "./Conta";

const dias=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
function sessoesLocais(questoes:Questao[]) {
  const ids=new Set(questoes.map(q=>q.id));
  const provas=new Map<string,Rodada>();
  for(const {id,prova} of questoes){
    if(!provas.has(prova.id)) provas.set(prova.id,{chave:"prova-"+prova.id,inicio:0,modo:"treino",titulo:prova.nome,ids:[]});
    provas.get(prova.id)!.ids.push(id);
  }
  const salvas=rodadas();
  const sessoes=(Array.isArray(salvas)?salvas:[]).filter(r=>r&&Array.isArray(r.ids)&&r.ids.length&&r.ids.every(id=>ids.has(id)));
  const abrir=(rodada:Rodada)=>({rodada,estado:ler<Estado|null>("ped-sessao:"+rodada.chave,null)});
  const historico=sessoes.map(abrir);
  const pendente=[...historico,...Array.from(provas.values(),abrir)]
    .filter(({estado:e,rodada:r})=>e&&!e.fim&&e.itens&&e.assinatura===r.modo+":"+r.ids.join("|")&&r.ids[e.pos])
    .sort((a,b)=>b.estado!.inicio-a.estado!.inicio)[0];
  return {historico,pendente};
}

export function MinhaPagina({dados,questoes,iniciar,mapa,salvar}:PainelProps & ContaProps){
  const {guia}=useTurma();
  const [agora,atualizar]=useState(Date.now);
  useEffect(()=>{
    const recarregar=()=>atualizar(Date.now());
    const timer=setTimeout(recarregar,msAteAmanha(agora)+100);
    window.addEventListener("storage",recarregar);
    window.addEventListener("focus",recarregar);
    return ()=>{clearTimeout(timer);window.removeEventListener("storage",recarregar);window.removeEventListener("focus",recarregar)};
  },[agora]);
  const {plano,pendente,album}=useMemo(()=>{
    const {pendente,historico}=sessoesLocais(questoes);
    const plano=roteiro(questoes,dados,lerPlano(),agora);
    const album=calcular(dados,questoes,historico,agora,Array.isArray(ler<Plano|null>(chaveRitmo,null)?.folgas));
    return {plano,pendente,album};
  },[agora,questoes,dados]);
  const salvo=ler<{id:string;titulo:string}|null>("ped:livros:ultimo",null);
  const livro=typeof salvo?.id==="string"&&salvo.id.trim()&&typeof salvo.titulo==="string"&&salvo.titulo.trim()?salvo:null;
  const {sequencia,semana,emblemas}=album;
  const dia=plano.dias[0];
  const lote=dia?[...dia.revisar,...dia.novas]:[];
  const ate=plano.ate;
  const data=ate===null?"Definir data do TEP":ate<0?"Atualizar data do TEP":ate===0?"Hoje é o TEP":ate===1?"Amanhã é o TEP":ate+" dias até o TEP";
  const rodada=pendente?.rodada;
  const destino=rodada?.chave.startsWith("prova-")?"#/treinar/"+rodada.chave.slice(6):"#/sessao/"+rodada?.chave;
  const titulo=rodada?rodada.titulo:!dia?data:dia.folga?"Hoje é dia de folga":!lote.length?"Tudo em dia":dia.final?"Revisão da reta final":"Treino de hoje";
  const vistos=plano.total-plano.pendentes;
  const reforco=[...plano.grupos.values()].filter(t=>t.erros>0&&t.nome!=="Sem classificação")
    .sort((a,b)=>b.erros-a.erros)[0];
  const erros=Array.from(plano.grupos.values()).reduce((s,g)=>s+g.erros,0);
  const ganhos=emblemas.filter(e=>e.ganhou).length;
  return <section className="ped-minha">
    <header><h1>Minha página</h1><a href="#/cronograma"><CalendarDays size={18}/>{data}</a></header>
    <div className="mp-dupla">
      <section className="mp-hoje">
        <div>
          <small>{rodada?"Continuar "+rodada.modo:"Preparação para o TEP"}</small>
          <h2>{titulo}</h2>
          {rodada?<><p>Questão {pendente.estado!.pos+1} de {rodada.ids.length}</p>
            <a className="botao principal" href={destino}>Retomar {rodada.modo} <ArrowRight size={18}/></a></>:
            lote.length?<><p>{dia.revisar.length} para rever · {dia.novas.length} novas · cerca de {Math.ceil(lote.length*duracao)} min</p>
              <button className="botao principal" onClick={()=>iniciar(lote,"treino")}>Começar treino <ArrowRight size={18}/></button></>:
              <a className="botao principal" href="#/cronograma">Ver cronograma <ArrowRight size={18}/></a>}
        </div>
        <Personagem quem={guia} movimento={dia?.folga?"soneca":sequencia.metaHojeAtingida?"festa":"aceno"} tamanho={154}/>
        <footer><a href="#/treinar/historico"><History size={16}/>Sessões</a>
          {rodada&&lote.length>0?<a href="#/cronograma">Plano de hoje</a>:<a href="#/treinar">Montar treino</a>}</footer>
      </section>
      <section className="mp-semana">
        <h2>{sequencia.atual?sequencia.atual+(sequencia.atual===1?" dia de sequência":" dias de sequência"):"Sua semana"}</h2>
        <p>{sequencia.hojeContagem} {sequencia.hojeContagem===1?"resposta hoje":"respostas hoje"} · {sequencia.metaHojeAtingida?"Meta alcançada":"Meta diária de "+META_STREAK_DIARIA}</p>
        <ol aria-label="Respostas nos últimos sete dias">{semana.map(({data,n},i)=>
          <li key={data} aria-current={i===6?"date":undefined} data-meta={n>=META_STREAK_DIARIA}>
            {i===6?"Hoje":dias[diaDaSemana(data)]}<b>{n>=META_STREAK_DIARIA&&<Check aria-hidden size={13}/>}{n}</b></li>)}</ol>
        <a href="#/conquistas">{ganhos} de {emblemas.length} conquistas <ChevronRight size={17}/></a>
      </section>
    </div>
    <div className="mp-dupla mp-estante">
      <a href={livro?"#/resumos/"+encodeURIComponent(livro.id):"#/resumos"}>
        <Objeto id="livro"/><span><small>{livro?"Continuar leitura":"Biblioteca"}</small><strong>{livro?.titulo??"Explorar resumos"}</strong></span><ChevronRight/>
      </a>
      <a href="#/revisao"><Objeto id="cronograma"/><span><small>Revisão</small>
        <strong>{dia?.revisar.length?dia.revisar.length+" para rever no plano de hoje":"Abrir agenda de revisão"}</strong></span><ChevronRight/></a>
    </div>
    <section className="mp-avanco">
      <div><h2>Seu avanço no TEP</h2><a href="#/desempenho">Ver desempenho <ChevronRight size={16}/></a></div>
      <p>{vistos} de {plano.total} objetivas respondidas no banco do cronograma</p>
      <progress aria-label="Questões do cronograma respondidas" value={vistos} max={plano.total||1}/>
      <div>{reforco?<p>Para reforçar · <b>{reforco.nome}</b> ({reforco.erros} {reforco.erros===1?"erro":"erros"} em aberto)</p>:<a href="#/temas">Temas que mais caem <ChevronRight size={16}/></a>}
        {erros>0&&<a href="#/erros">Caderno de erros <ChevronRight size={16}/></a>}</div>
    </section>
    <Conta dados={dados} mapa={mapa} salvar={salvar}/>
    <nav aria-label="Atalhos de estudo">{[["treinar","Treinar"],["cronograma","Cronograma"],["resumos","Resumos"],["favoritas","Favoritas"]].map(([rota,nome])=>
      <a key={rota} href={"#/"+rota}><Objeto id={rota}/>{nome}</a>)}</nav>
  </section>;
}
