import {Comparacao} from "../Percentuais";
import {baixarCsv} from "../csv";
import {useEffect,useMemo,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {ArrowRight,BookOpen,CircleCheck,CircleHelp,Clock,Dices,Download,Eye,Flame,Printer,RotateCcw,Target,TriangleAlert} from "lucide-react";
import {Animado} from "../../componentes/Animado";
import {urlResumo,usarLivros} from "../../biblioteca/dados";
import {calcularStreak,META_STREAK_DIARIA} from "../../estado/streak";
import {registros} from "../historico";
import {usarNome} from "../nome";
import type {SessaoProps} from "../tipos";
import {estimada} from "../chaves";
import {motivos,AVISO_PROVAVEL,type Estado} from "./motor";
import {resumoDaQuestao} from "./ResumoDoTema";
import {ErrosAposSessao,ResultadoRevisao} from "./RevisaoDepois";
import {SaldoTreino} from "./SaldoTreino";
import {questoesDoTema} from "./treinarTema";
import {csvDaSessao,duracaoCurta,manchete,mediaAnterior,montarResultado,type Linha} from "./calculosDaSessao";
import "./resultado-sessao.css";

const plural=(n:number,um:string,varios:string)=>n.toLocaleString("pt-BR")+" "+(n===1?um:varios);
const ROTULO={seguro:"Certeza",duvida:"Dúvida",chute:"Chute"} as const;
const ICONE={seguro:CircleCheck,duvida:CircleHelp,chute:Dices} as const;
const SITUACAO={certa:"certa",errada:"errada","sem-nota":"sem nota",pulada:"sem resposta"} as const;
const incerta=(l:Linha)=>l.confianca==="duvida"||l.confianca==="chute";
const descrever=(l:Linha)=>[l.item.avaliacao==="parcial"?"parcial":SITUACAO[l.situacao],l.marcada&&"marcou "+l.marcada,l.situacao==="errada"&&l.gabarito&&"gabarito "+l.gabarito,
  incerta(l)&&ROTULO[l.confianca!].toLocaleLowerCase("pt-BR"),l.item.revisar&&"marcada para rever"].filter(Boolean).join(", ");

function Secao({titulo,texto,children}:{titulo:string;texto?:string;children:ReactNode}){
  return <section className="rs-secao"><header><h2>{titulo}</h2>{texto&&<p>{texto}</p>}</header>{children}</section>;
}
function Trilho({p}:{p:number}){return <span className="rs-trilho" aria-hidden="true"><i data-faixa={p>=70?"bom":p>=50?"medio":"baixo"} style={{width:p+"%"}}/></span>}

export function TurmaDoResultado({pct}:{pct:number|null}){
  const acao=pct===null||pct<50?"pensa":pct<70?"aceno":"comemora";
  return <span className="rs-turma" aria-hidden="true">
    <Animado compacto personagem="pepe" acao={acao}/>
    <Animado compacto personagem="gigi" acao={acao==="pensa"?"aceno":acao}/>
    <Animado compacto personagem="tata" acao={acao}/>
  </span>;
}

type Props=Pick<SessaoProps,"questoes"|"dados"|"reiniciar"|"acervo"|"iniciar"|"revisao"|"titulo"> & {
  estado:Estado;simulado:boolean;esgotado:boolean;abrir:(n:number)=>void;
};
/** Resultado da sessão (do Orto, src/paginas/Resumo.tsx): o que aconteceu, o que fazer agora e cada questão. */
export function ResultadoSessao({questoes,dados,estado,simulado,esgotado,abrir,reiniciar,acervo,iniciar,revisao,titulo}:Props){
  const nome=usarNome();
  const topo=useRef<HTMLHeadingElement>(null);
  const agora=useRef<HTMLDivElement>(null);
  const r=useMemo(()=>montarResultado(questoes,estado.itens,simulado,estado.ordens),[questoes,estado.itens,estado.ordens,simulado]);
  const registro=useMemo(()=>registros(dados),[dados]);
  const streak=useMemo(()=>calcularStreak(Object.fromEntries(dados.historico.map((t,i)=>[i,{q:t.data}]))),[dados]);
  const [filtro,filtrar]=useState<"erradas"|"incertas"|"todas">(r.erradas.length?"erradas":r.incertas.length?"incertas":"todas");
  const [ordem,ordenar]=useState<"sessao"|"tempo">("sessao");
  const [escopo,escolher]=useState<"erros"|"incertos">("erros");
  const livros=usarLivros();
  const resumos=useMemo(()=>{
    const porLivro=new Map<string,{id:string;titulo:string;minutos:number;erros:number;tema:string}>();
    for(const l of livros?r.erradas:[]){
      const livro=resumoDaQuestao(livros!,l.q);
      if(!livro) continue;
      const x=porLivro.get(livro.id)??{id:livro.id,titulo:livro.titulo,minutos:livro.minutos,erros:0,tema:l.q.tema};
      x.erros++;porLivro.set(livro.id,x);
    }
    return [...porLivro.values()].sort((a,b)=>b.erros-a.erros);
  }, [livros,r]);
  useEffect(()=>topo.current?.focus({preventScroll:true}),[]);

  const media=useMemo(()=>mediaAnterior(dados,estado.criada,acervo),[dados,estado.criada,acervo]);
  const diferenca=r.pct!==null&&media!==null?r.pct-media:null;
  const puladas=r.linhas.length-r.respondidas.length;
  const marcadas=questoes.filter(q=>estado.itens[q.id]?.revisar);
  const podeEscolher=r.erradas.length>0&&r.acertosIncertos.length>0;
  const refazErros=r.erradas.length>0&&(!podeEscolher||escopo==="erros");
  const revisaveis=refazErros?r.erradas:r.acertosIncertos;
  const visiveis=[...(filtro==="erradas"?r.erradas:filtro==="incertas"?r.incertas:r.linhas)];
  if(ordem==="tempo") visiveis.sort((a,b)=>b.segundos-a.segundos);
  const maior=Math.max(1,...r.linhas.map(l=>l.segundos));
  const lenta=r.linhas.find(l=>l.segundos===maior);
  const temConfianca=r.porConfianca.seguro.total+r.porConfianca.duvida.total+r.porConfianca.chute.total>0;
  const doTema=(tema:string)=>questoesDoTema(acervo,tema,registro);
  const treinarTema=(tema:string)=>iniciar(doTema(tema),"treino");
  function exportar(){
    baixarCsv("ped-questoes-sessao.csv",csvDaSessao(r,titulo,new Date().toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})));
  }
  return <article className="ped-sessao rs">
    {revisao&&<ResultadoRevisao revisao={revisao} linhas={r.linhas} registro={registro}/>}
    <section className="rs-topo">
      <TurmaDoResultado pct={r.pct}/>
      <div className="rs-topo__texto">
        <p className="rs-rotulo">{esgotado?"Tempo esgotado":simulado?"Simulado entregue":"Sessão concluída"} · {titulo}</p>
        <h1 ref={topo} tabIndex={-1}>{manchete(r.pct,nome)}</h1>
        {simulado&&<Comparacao linhas={r.validas.map(l=>({q:l.q,certa:l.situacao==="certa"}))}/>}
        <p>{r.pct===null?"Nenhuma resposta desta sessão tem nota. Suas respostas ficaram guardadas."
          :<>Você acertou <b>{r.certas.length} de {r.validas.length}</b> ({r.pct}%).{" "}
            {r.comCerteza>0?<>{plural(r.comCerteza,"erro veio","erros vieram")} com certeza: comece por {r.comCerteza===1?"ele":"eles"}.</>
              :r.erradas.length?"Volte aos erros enquanto o raciocínio está fresco.":"Nenhum erro nas questões com nota."}
            {r.forte&&<> <b>{r.forte}</b> foi o seu ponto forte.</>}</>}
          {puladas>0&&" "+plural(puladas,"questão ficou","questões ficaram")+" em branco."}</p>
      </div>
      <dl className="rs-numeros">
        <div data-tom="bom"><dt>Certas</dt><dd>{r.certas.length}<small>de {r.validas.length} com nota</small></dd></div>
        <div data-tom="ruim"><dt>Erradas</dt><dd>{r.erradas.length}<small>{r.comCerteza?r.comCerteza+" com certeza":r.erradas.length?temConfianca?"nenhuma com certeza":"para revisar":"sem erros"}</small></dd></div>
        <div><dt>Tempo</dt><dd>{duracaoCurta(r.segundos)}<small>{duracaoCurta(r.segundos/Math.max(1,r.respondidas.length))} por questão</small></dd></div>
        <div><dt>Sua média</dt><dd>{media===null?"–":media+"%"}<small>{diferenca===null?"Aparece depois de 10 questões":diferenca>2?"Hoje: "+diferenca+" pontos acima":diferenca<-2?"Hoje: "+-diferenca+" pontos abaixo":"Hoje: na sua média"}</small></dd></div>
      </dl>
      <ul className="rs-ganhos" aria-label="O que esta sessão rendeu">
        <li><b>{r.combo}</b> {r.combo===1?"acerto":"acertos"} em sequência, no máximo</li>
        <li><Flame aria-hidden="true"/><b>{streak.atual}</b> {streak.atual===1?"dia seguido":"dias seguidos"} de estudo</li>
        {!!marcadas.length&&<li><b>{marcadas.length}</b> para rever</li>}
      </ul>
      <div className="ped-linha rs-tela">
        <button className="ped-principal" onClick={()=>agora.current?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})}>Escolher próximo passo<ArrowRight aria-hidden="true"/></button>
        <button onClick={()=>abrir(0)}><Eye aria-hidden="true"/>Revisar respostas</button>
      </div>
      <SaldoTreino historico={dados.historico}/>
      {questoes.some(estimada)&&<small>Respostas prováveis, chaves provisórias e gabaritos preliminares servem para revisão e ficam fora da nota.</small>}
      {questoes.some(q=>q.prova.ano===2021&&q.prova.tipo==="objetiva")&&<small>A correção do TEP 2021 usa uma chave provisória, que não é da banca.</small>}
    </section>

    <div ref={agora} className="rs-ancora rs-tela"><Secao titulo="O que fazer agora">
      {!!revisaveis.length&&<div className="rs-cartao">
        <h3>Questões desta sessão</h3>
        <p>{refazErros?"Volte aos erros e confira o raciocínio no comentário.":"Confirme os acertos que vieram com dúvida ou chute."}</p>
        {podeEscolher&&<fieldset className="rs-escolhas"><legend>Quais questões você quer refazer?</legend>
          <label><input type="radio" name="rs-escopo" checked={refazErros} onChange={()=>escolher("erros")}/> {plural(r.erradas.length,"erro","erros")}</label>
          <label><input type="radio" name="rs-escopo" checked={!refazErros} onChange={()=>escolher("incertos")}/> {plural(r.acertosIncertos.length,"acerto com dúvida ou chute","acertos com dúvida ou chute")}</label></fieldset>}
        <button className="ped-principal" onClick={()=>reiniciar(revisaveis.map(l=>l.q.id))}><RotateCcw aria-hidden="true"/>Refazer {plural(revisaveis.length,"questão","questões")}</button>
      </div>}
      <ErrosAposSessao acervo={acervo} dados={dados} sessao={questoes} aberto={!revisaveis.length} iniciar={iniciar}/>
      {(resumos[0]||r.fraco)&&<div className="rs-cartao rs-aprofundar">
        <h3>Aprofundar um tema</h3>
        {resumos[0]&&<div><span><strong>{resumos[0].titulo}</strong><small>Resumo ligado aos erros desta sessão · {resumos[0].minutos} min</small></span><a href={urlResumo(resumos[0].id)}><BookOpen aria-hidden="true"/>Ler resumo</a></div>}
        {r.fraco&&doTema(r.fraco.nome).length>0&&<div><span><strong>{r.fraco.nome}</strong><small>{plural(r.fraco.erradas.length,"erro","erros")} nesta sessão</small></span><button onClick={()=>treinarTema(r.fraco!.nome)}><Target aria-hidden="true"/>Treinar {doTema(r.fraco.nome).length}</button></div>}
      </div>}
      <div className="ped-linha">
        {!!marcadas.length&&<button onClick={()=>reiniciar(marcadas.map(q=>q.id))}>Treinar marcadas</button>}
        <button onClick={()=>reiniciar(questoes.map(q=>q.id))}>Recomeçar esta sessão</button>
        <a href="#/treinar">Nova sessão</a><a href="#/erros">Caderno de erros</a>
      </div>
    </Secao></div>

    {r.erradas.some(l=>l.item.motivo)&&<Secao titulo="Por que errei?" texto="Abra uma questão para rever a pista que passou despercebida.">
      {Object.entries(motivos).map(([id,[nome,dica]])=>{
        const grupo=r.erradas.filter(l=>l.item.motivo===id);
        return grupo.length?<div key={id} className="ped-reflexao"><strong>{nome} ({grupo.length})</strong><p>{dica}</p>
          {grupo.map(l=>{const i=l.numero-1;return <button type="button" className="botao" key={l.q.id} onClick={()=>abrir(i)}>Rever questão {i+1}</button>})}
        </div>:null;
      })}
    </Secao>}
    <Secao titulo="Como foi cada questão?" texto="Toque em um número para abrir a questão com o comentário. As barras mostram o tempo de cada uma.">
      <div className="rs-cartao">
        <ul className="rs-legenda" aria-label="Legenda"><li data-situacao="certa">Certa</li><li data-situacao="errada">Errada</li>
          {puladas>0&&<li data-situacao="pulada">Sem resposta</li>}{r.linhas.some(l=>l.situacao==="sem-nota")&&<li data-situacao="sem-nota">Sem nota</li>}
          {!!r.incertas.length&&<li data-incerta="true">Dúvida ou chute</li>}</ul>
        <ol className="rs-folha">{r.linhas.map(l=><li key={l.q.id} style={{"--t":Math.round(100*l.segundos/maior)+"%"} as CSSProperties}>
          <button data-situacao={l.situacao} data-incerta={incerta(l)} title={"Questão "+l.numero+": "+descrever(l)+(l.segundos?", "+duracaoCurta(l.segundos):"")} aria-label={"Questão "+l.numero+": "+descrever(l)} onClick={()=>abrir(l.numero-1)}>{l.numero}</button><i aria-hidden="true"/></li>)}</ol>
        {r.mediana>0&&r.respondidas.length>1&&lenta&&<p><Clock aria-hidden="true"/> Metade das questões levou até {duracaoCurta(r.mediana)}. A mais demorada foi a {lenta.numero}, com {duracaoCurta(maior)}.</p>}
      </div>
    </Secao>

    {!!r.validas.length&&<div className="rs-duas">
      {temConfianca&&<Secao titulo="Você sabia ou chutou?" texto="O acerto separado pelo que você marcou ao responder.">
        <div className="rs-cartao">
          {(["seguro","duvida","chute"] as const).map(k=>{
            const g=r.porConfianca[k],p=g.total?Math.round(100*g.certas/g.total):0,Icone=ICONE[k];
            return <div className="rs-linha" key={k}><span><Icone aria-hidden="true"/> {ROTULO[k]}</span><Trilho p={p}/><b>{g.total?g.certas+"/"+g.total:"–"}<small>{g.total?p+"%":"nenhuma"}</small></b></div>;
          })}
          {r.comCerteza>0&&<p className="rs-alerta" data-tom="ruim"><TriangleAlert aria-hidden="true"/><span><b>{plural(r.comCerteza,"erro com certeza","erros com certeza")}.</b> Compare seu raciocínio com o comentário ao revisar.</span></p>}
          {!!r.acertosIncertos.length&&<p className="rs-alerta"><CircleHelp aria-hidden="true"/><span><b>{plural(r.acertosIncertos.length,"acerto sem certeza","acertos sem certeza")}.</b> Voltam mais cedo na revisão.</span></p>}
        </div>
      </Secao>}
      <Secao titulo="Onde você foi melhor?" texto="Acertos por tema e o que há para estudar em cada um.">
        <div className="rs-cartao">{r.porTema.map(t=>{
          const p=Math.round(100*t.certas/t.total),resumo=resumos.find(x=>x.tema===t.nome);
          return <div className="rs-linha rs-linha--tema" key={t.nome}><span>{t.nome}</span><Trilho p={p}/><b>{t.certas}/{t.total}<small>{p}%</small></b>
            {t.nome!=="Sem classificação"&&<span className="rs-linha__acoes rs-tela">{resumo&&<a href={urlResumo(resumo.id)} title={resumo.titulo}>Resumo</a>}{doTema(t.nome).length>0&&<button onClick={()=>treinarTema(t.nome)}>Treinar</button>}</span>}</div>;
        })}</div>
      </Secao>
    </div>}

    <Secao titulo="Suas respostas e o gabarito" texto="Filtre as questões ou ordene pelo tempo. Abra uma questão para ver o comentário completo.">
      <div className="rs-cartao">
        <div className="ped-linha rs-tela">
          <div className="rs-seg" role="group" aria-label="Mostrar">{([["erradas","Erradas",r.erradas.length],["incertas","Incertas",r.incertas.length],["todas","Todas",r.linhas.length]] as const).map(([v,n,q])=>
            <button key={v} aria-pressed={filtro===v} onClick={()=>filtrar(v)}>{n} {q}</button>)}</div>
          <div className="rs-seg" role="group" aria-label="Ordem"><button aria-pressed={ordem==="sessao"} onClick={()=>ordenar("sessao")}>Na ordem</button><button aria-pressed={ordem==="tempo"} onClick={()=>ordenar("tempo")}>Mais demoradas</button></div>
        </div>
        {!visiveis.length?<p>{filtro==="erradas"?"Nenhum erro registrado nesta sessão.":"Nenhuma questão respondida com dúvida ou chute."}</p>:
        <ul className="rs-lista">{visiveis.map(l=><li key={l.q.id}><button onClick={()=>abrir(l.numero-1)}>
          <b data-situacao={l.situacao}>{l.numero}</b>
          <span><strong>{l.q.prova.nome} · Questão {l.q.numero}</strong>{l.q.enunciado&&<span className="rs-lista__trecho">{l.q.enunciado.slice(0,160)}{l.q.enunciado.length>160?"…":""}</span>}
            <small>{l.q.tema} · {descrever(l)}{!l.q.gabarito&&l.q.provavel&&" · "+AVISO_PROVAVEL}{l.segundos?" · "+duracaoCurta(l.segundos):""}</small></span><ArrowRight aria-hidden="true"/></button></li>)}</ul>}
      </div>
    </Secao>

    <Secao titulo="Constância" texto="O progresso da meta diária e uma cópia deste resultado.">
      <div className="rs-cartao"><strong>{streak.metaHojeAtingida?"Meta de hoje cumprida · "+plural(streak.atual,"dia seguido","dias seguidos"):(META_STREAK_DIARIA-streak.hojeContagem===1?"Falta 1":"Faltam "+(META_STREAK_DIARIA-streak.hojeContagem))+" para a meta de hoje"}</strong>
        <Trilho p={Math.min(100,Math.round(100*streak.hojeContagem/META_STREAK_DIARIA))}/>
        <small>{plural(streak.hojeContagem,"questão respondida hoje","questões respondidas hoje")} · recorde de {plural(streak.recorde,"dia","dias")}</small></div>
      <div className="ped-linha rs-tela"><a href="#/revisao">Revisão</a><a href="#/desempenho">Desempenho geral</a><a href="#/conquistas">Conquistas</a><a href="#/ranking">Ranking</a>
        <button onClick={exportar}><Download aria-hidden="true"/>Exportar CSV</button><button onClick={()=>window.print()}><Printer aria-hidden="true"/>Imprimir</button></div>
    </Secao>
  </article>;
}
