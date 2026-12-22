import type {CSSProperties} from "react";
import {ArrowRight,CalendarDays,Check,ChevronRight} from "lucide-react";
import {Objeto} from "../componentes/Objeto";
import {Personagem} from "../componentes/Personagem";
import {useTurma} from "../componentes/Turma";
import {IconeMenu} from "../componentes/portal/IconeMenu";
import {contar,montarFila} from "../flashcards/fila";
import {useProgresso} from "../flashcards/progresso";
import {META_STREAK_DIARIA} from "../estado/streak";
import {inicioDaChave} from "../util/dia";
import {duracao} from "../treino/ritmo";
import type {Questao} from "../treino/tipos";
import {AteAProva,Banners,Cabeca,CartaoCronograma,Estante,MaisCobrados,QuadroTurma} from "./Comuns";
import {LEGENDA_DIA,destinoDaRodada,iniciarSessao,type Resumo} from "./dados";

/** Abaixo de 10 questões o número não aparece: no começo, a contagem pequena desanima mais do que informa. */
const MINIMO=10;
const FUSO="America/Sao_Paulo";
const dataLonga=(chave:string)=>new Date(inicioDaChave(chave)).toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long",timeZone:FUSO});
const dataCurta=(ms:number)=>new Date(ms).toLocaleDateString("pt-BR",{day:"numeric",month:"short",timeZone:FUSO}).replace(".","");
const semanaCurta=(chave:string)=>new Date(inicioDaChave(chave)).toLocaleDateString("pt-BR",{weekday:"short",timeZone:FUSO}).replace(".","");
const plural=(n:number,um:string,varios:string)=>n===1?um:varios;

const atalhosPintados=["revisao","erros","temas","conquistas","favoritas"];
function IconeAtalho({id}:{id:string}){
  if(id==="flashcards")return <IconeMenu nome="menu-3"/>;
  const i=atalhosPintados.indexOf(id);
  return i<0?<Objeto id={id}/>:<span aria-hidden="true" className="ini-brinquedo" style={{backgroundPosition:i*25+"% center"}}/>;
}

/** O abajur se acende nos marcos de 1, 3, 7 e 14 dias. */
function Trilha({resumo}:{resumo:Resumo}){
  const {sequencia:s,trilha,marco}=resumo;
  const estagio=[1,3,7,14].filter(n=>s.atual>=n).length;
  const hoje=Math.min(META_STREAK_DIARIA,s.hojeContagem);
  const faltam=META_STREAK_DIARIA-hoje;
  return <section className="ini-nivel ini-trilha" aria-labelledby="ini-seq-titulo">
    <div className="ini-trilha__numero">
      <span aria-hidden="true" className="ini-abajur" style={{backgroundPosition:estagio*25+"% center"}}/>
      <div>
        <h2 id="ini-seq-titulo" className="ini-rotulo">Sequência</h2>
        {s.atual>0?<p className="ini-trilha__dias"><strong>{s.atual}</strong> {plural(s.atual,"dia seguido","dias seguidos")}</p>:
          <p className="ini-trilha__dias ini-trilha__dias--zero">Comece a sequência hoje</p>}
        <p className="ini-trilha__marco">{s.emRisco?"Responda hoje para não zerar":marco?"Próximo marco: "+marco+" dias seguidos":"Você passou por todos os marcos"}</p>
      </div>
    </div>
    <ol className="ini-dias" aria-label="Esta semana, de segunda a domingo">
      {trilha.map(d=>{
        const ehHoje=d.estado.startsWith("hoje");
        return <li key={d.chave} data-estado={d.estado} title={dataLonga(d.chave)+": "+d.total+" "+plural(d.total,"resposta","respostas")}>
          <span className="ini-dias__marca" aria-hidden="true">
            {(d.estado==="parcial"||d.estado==="hoje")&&d.total>0&&<b>{d.total}</b>}
          </span>
          <small aria-hidden="true">{ehHoje?"Hoje":d.inicial}</small>
          <span className="ini-so-leitor">{dataLonga(d.chave)}: {LEGENDA_DIA[d.estado]}</span>
        </li>;
      })}
    </ol>
    <dl className="ini-trilha__meta">
      <div>
        <dt>Hoje</dt>
        <dd><b>{hoje}/{META_STREAK_DIARIA}</b> {s.metaHojeAtingida?"já conta":faltam===1?"falta 1":"faltam "+faltam}
          <span className="ini-medidor" role="img" aria-label={s.metaHojeAtingida?"Hoje já conta para a sequência":hoje+" de "+META_STREAK_DIARIA+" respostas hoje"}>
            {Array.from({length:META_STREAK_DIARIA},(_,i)=><i key={i} data-cheio={i<hoje}/>)}
          </span></dd>
      </div>
      <div><dt>Recorde</dt><dd>{s.recorde>s.atual?<><b>{s.recorde}</b> {plural(s.recorde,"dia","dias")}</>:s.atual>=3?"é este":"em construção"}</dd></div>
    </dl>
  </section>;
}

/** O caminho até a prova: do primeiro dia de estudo neste navegador até a data que a pessoa informou. */
function Caminho({resumo}:{resumo:Resumo}){
  const {guia}=useTurma();
  const {rot,plano,dia,lote,primeira}=resumo;
  if(rot.ate===null||rot.ate<=0||!plano.dataProva) return <a className="ini-caminho ini-caminho--convite" href="#/cronograma">
    <Objeto id="cronograma"/>
    <span><strong>Qual é a data do seu TEP?</strong>Com a data, o cronograma distribui as questões novas e as revisões até a véspera.</span>
    <b>Definir no cronograma <ArrowRight size={16} aria-hidden="true"/></b>
  </a>;
  const prova=inicioDaChave(plano.dataProva);
  const agora=inicioDaChave(rot.hoje);
  const inicio=Math.min(primeira??agora,agora);
  const andado=prova>inicio?Math.min(1,Math.max(0,(agora-inicio)/(prova-inicio))):0;
  return <a className="ini-caminho" href="#/cronograma" aria-label={"Cronograma: "+rot.ate+" "+plural(rot.ate,"dia","dias")+" até o TEP. Abrir o cronograma"}>
    <div className="ini-caminho__cabeca">
      <span className="ini-selo"><CalendarDays size={15} aria-hidden="true"/> Cronograma até a prova</span>
      <strong>{rot.ate} {plural(rot.ate,"dia","dias")} até o TEP</strong>
      <span className="ini-caminho__abrir">Abrir o cronograma <ArrowRight size={15} aria-hidden="true"/></span>
    </div>
    <div className="ini-caminho__linha" style={{"--andado":(andado*100).toFixed(1)+"%"} as CSSProperties} aria-hidden="true">
      <span className="ini-caminho__feito"/>
      <span className="ini-caminho__inicio"><i/><small>Início · {dataCurta(inicio)}</small></span>
      <span className="ini-caminho__voce"><Personagem quem={guia} tamanho={56} quieto/><small>Hoje</small></span>
      <span className="ini-caminho__prova"><i/><small>TEP · {dataCurta(prova)}</small></span>
    </div>
    <dl className="ini-caminho__fatos">
      <div><dt>Hoje</dt><dd>{dia?.folga?"Dia de folga no plano":lote.length?<>{dia.revisar.length} para rever · {dia.novas.length} novas · cerca de {Math.ceil(lote.length*duracao)} min</>:"Tudo em dia"}</dd></div>
      <div><dt>Esta semana</dt><dd>Novas {rot.novasSemana} de {rot.metaNovas} · Revisões {rot.revSemana} de {rot.metaRev}</dd></div>
      <div><dt>No banco do TEP</dt><dd>{(rot.total-rot.pendentes).toLocaleString("pt-BR")} objetivas vistas</dd></div>
    </dl>
  </a>;
}

/** As seções do painel de quem já estuda, abaixo do quarto e da missão do dia. */
export default function Painel({resumo,questoes,erro}:{resumo:Resumo|null;questoes:Questao[]|null;erro:boolean}){
  const {guia}=useTurma();
  const flashcards=useProgresso();
  if(!resumo||!questoes) return <div className="ini-reserva" role="status">
    {erro?<>Não foi possível abrir as provas. <button type="button" className="botao" onClick={()=>location.reload()}>Tentar novamente</button></>:"Abrindo o seu painel…"}
  </div>;
  const comecar=(ids:string[])=>()=>{iniciarSessao(questoes,ids)};
  const {sequencia,revisarHoje,novas,rot,emblemas,quaseLa,fragil,diaria,diariaFeita,semana,totalSemana,acertoSemana,diasAtivos,maximo,listaTemas,sessoes,dominadas,respondidas,plano}=resumo;
  const conquistadas=emblemas.filter(e=>e.ganhou).length;
  const comData=rot.ate!==null&&rot.ate>0&&!!plano.dataProva;
  const cartoes=contar(montarFila(Object.keys(flashcards.cartoes),flashcards));
  const cartoesHoje=cartoes.aprender+cartoes.revisar;
  const atalhos=[
    {id:"treinar",nome:"Treinar",texto:"Monte a sessão"},
    {id:"temas",nome:"Temas que mais caem",texto:"O que o TEP cobra"},
    {id:"revisao",nome:"Revisão",texto:revisarHoje.length?revisarHoje.length.toLocaleString("pt-BR")+" para hoje":"Em dia",contador:revisarHoje.length},
    {id:"flashcards",nome:"Flashcards",texto:cartoesHoje?cartoesHoje.toLocaleString("pt-BR")+" para hoje":"Revisão espaçada",contador:cartoesHoje},
    {id:"cronograma",nome:"Cronograma",texto:comData?rot.ate+" "+plural(rot.ate!,"dia","dias")+" para o TEP":"Até a prova"},
    {id:"resumos",nome:"Resumos",texto:"Antes das questões"},
    {id:"desempenho",nome:"Desempenho",texto:"Acertos por área"},
    {id:"erros",nome:"Caderno de erros",texto:"O que errou"},
    {id:"favoritas",nome:"Favoritas",texto:"O que você guardou"},
    {id:"conquistas",nome:"Conquistas",texto:conquistadas+" de "+emblemas.length},
    {id:"calculadoras",nome:"Calculadoras",texto:"Em teste"},
  ];
  const acertoFragil=fragil?Math.round(fragil.acertos/fragil.tentativas*100):0;
  const loteDoTema=(t:{fila:string[];todas:string[]})=>(t.fila.length?t.fila:t.todas).slice(0,10);
  return <>
    <Trilha resumo={resumo}/>

    <nav className="ini-nivel ini-atalhos" aria-label="Acesso rápido">
      <ul>{atalhos.map(a=><li key={a.id}><a href={"#/"+a.id}>
        <IconeAtalho id={a.id}/>
        <span className="ini-atalhos__nome">{a.nome}</span>
        <small>{a.texto}</small>
        {a.contador?<b className="ini-atalhos__contador" aria-hidden="true">{a.contador>99?"99+":a.contador}</b>:null}
      </a></li>)}</ul>
    </nav>

    <div className="ini-nivel"><Banners conquistadas={conquistadas}/></div>

    <section className="ini-nivel ini-progresso" aria-labelledby="ini-progresso-titulo">
      <Cabeca id="ini-progresso-titulo" titulo="Seu progresso"><a className="link-casa" href="#/desempenho">Ver desempenho <ArrowRight size={16} aria-hidden="true"/></a></Cabeca>
      <Caminho resumo={resumo}/>
      <div className="ini-painel">
        <section className="ini-celula ini-celula--semana" aria-labelledby="ini-semana-titulo">
          <h3 id="ini-semana-titulo">Sua semana</h3>
          <dl className="ini-numeros">
            <div><dt>Questões</dt><dd data-palavra={totalSemana>0&&totalSemana<MINIMO}>{totalSemana>=MINIMO?totalSemana.toLocaleString("pt-BR"):totalSemana>0?"Primeiros passos":"—"}</dd></div>
            <div><dt>Acerto</dt><dd>{acertoSemana!==null&&acertoSemana>=50&&totalSemana>=MINIMO?acertoSemana+"%":"—"}</dd></div>
            <div><dt>Dias ativos</dt><dd>{diasAtivos}<small> de 7</small></dd></div>
          </dl>
          <p className="ini-texto">{totalSemana===0?"A semana começa na primeira questão. As colunas sobem conforme você responde.":
            diasAtivos>=3?<>Você estudou em <strong>{diasAtivos} dos últimos 7 dias</strong>. É essa constância que fixa.</>:
            "Os primeiros passos da semana já estão aqui. Um pouco por dia leva longe."}</p>
          <ol className="ini-colunas" aria-label="Respostas por dia nos últimos sete dias">
            {semana.map(d=><li key={d.chave} data-hoje={d.hoje} title={dataLonga(d.chave)+": "+d.total+" "+plural(d.total,"resposta","respostas")}>
              <span className="ini-colunas__trilho" style={{"--h":d.total?Math.max(.12,d.total/maximo):0} as CSSProperties}><span/>
                {d.total>=MINIMO&&(d.hoje||d.total===maximo)&&<b aria-hidden="true">{d.total}</b>}</span>
              <small aria-hidden="true">{d.hoje?"Hoje":semanaCurta(d.chave)}</small>
              <span className="ini-so-leitor">{d.hoje?"Hoje":dataLonga(d.chave)}: {d.total} {plural(d.total,"resposta","respostas")}</span>
            </li>)}
          </ol>
          {sessoes.length>0&&<ol className="ini-sessoes" aria-label="Últimas sessões">
            {sessoes.map(({rodada,fim,respondidas})=><li key={rodada.chave}><a href={destinoDaRodada(rodada)}>
              <span className="ini-sessoes__quando">{rodada.inicio?dataCurta(rodada.inicio):""}</span>
              <span className="ini-sessoes__nome">{rodada.titulo} · {rodada.modo}</span>
              <span className="ini-sessoes__estado" data-fim={fim}>{fim?"Ver resultado":respondidas+" de "+rodada.ids.length}</span>
            </a></li>)}
          </ol>}
        </section>

        <section className="ini-celula" aria-labelledby="ini-hoje-titulo">
          <h3 id="ini-hoje-titulo">Para hoje</h3>
          <p className="ini-texto">Comece pelas revisões. O que você errou ou marcou com dúvida vem primeiro.</p>
          <ul className="ini-missoes">
            <li>{revisarHoje.length?<button type="button" className="ini-item ini-item--destaque" onClick={comecar(revisarHoje)}>
                <Objeto id="revisao"/><span><strong>Revisar hoje</strong><small>Retome o que precisa fixar</small></span><b>{revisarHoje.length.toLocaleString("pt-BR")}</b></button>:
              <a className="ini-item" href="#/revisao"><Objeto id="revisao"/><span><strong>Revisar hoje</strong><small>Nada vencido. Veja a agenda</small></span><ChevronRight size={18} aria-hidden="true"/></a>}</li>
            {novas.length>0&&<li><button type="button" className="ini-item" onClick={comecar(novas)}>
              <Objeto id="treinar"/><span><strong>Questões novas</strong><small>Do TEP, que você ainda não viu</small></span><ChevronRight size={18} aria-hidden="true"/></button></li>}
            {diaria&&<li><a className="ini-item" href={"#/questao/"+encodeURIComponent(diaria.id)}>
              <Objeto id="livro"/><span><strong>Questão do dia</strong><small>{!diariaFeita?diaria.prova.nome+" · "+diaria.tema:diariaFeita.certa?"Você acertou a de hoje. Ver o comentário":diariaFeita.certa===false?"Hoje não foi. Ver o comentário":"Você já respondeu a de hoje"}</small></span>
              {diariaFeita?<Check size={18} aria-label="Feita"/>:<ChevronRight size={18} aria-hidden="true"/>}</a></li>}
            <li><a className="ini-item" href="#/desempenho">
              <Objeto id="desempenho"/><span><strong>Dominadas</strong><small>Ciclo de revisão completo</small></span>
              {dominadas>=MINIMO?<b>{dominadas.toLocaleString("pt-BR")}</b>:<ChevronRight size={18} aria-hidden="true"/>}</a></li>
          </ul>
        </section>

        <section className="ini-celula ini-celula--alvo" aria-labelledby="ini-foco-titulo">
          <h3 id="ini-foco-titulo">Onde uma sessão rende mais</h3>
          {fragil?<>
            <p className="ini-alvo__tema">{fragil.nome}</p>
            {acertoFragil>=50&&<div className="ini-alvo__medida">
              <span className="ini-barra" role="img" aria-label={acertoFragil+"% de acerto"}><span style={{width:acertoFragil+"%"}}/></span>
              <small><b>{acertoFragil}%</b> de acerto, com espaço para subir</small>
            </div>}
            <p className="ini-texto">Dos temas que você já treinou, este é a melhor oportunidade agora. Uma sessão curta aqui costuma render bastante.</p>
            <button type="button" className="botao" onClick={comecar(loteDoTema(fragil))}>Treinar este tema <ArrowRight size={17} aria-hidden="true"/></button>
          </>:<>
            <p className="ini-texto">Responda pelo menos duas questões de um tema e este quadro mostra onde uma sessão curta rende mais.</p>
            <a className="botao" href="#/treinar">Montar uma sessão <ArrowRight size={17} aria-hidden="true"/></a>
          </>}
          <Personagem quem={guia} tamanho={88} quieto movimento={fragil?"pensando":"aceno"}/>
        </section>

        <section className="ini-celula" aria-labelledby="ini-conquistas-titulo">
          <h3 id="ini-conquistas-titulo"><span>Conquistas</span><a href="#/conquistas"><b>{conquistadas}</b> de {emblemas.length} <ChevronRight size={15} aria-hidden="true"/></a></h3>
          {quaseLa.length>0?<ul className="ini-quase" aria-label="Quase lá">
            {quaseLa.map(e=><li key={e.id}>
              <span><strong>{e.nome}</strong><small>{e.descricao}</small></span>
              <b>{e.valor}/{e.meta}</b>
              <progress value={e.valor} max={e.meta} aria-label={e.nome}/>
            </li>)}
          </ul>:<p className="ini-texto">Cada questão respondida conta para os emblemas e para a sua sequência de dias.</p>}
          <p className="ini-nota">Ranking entre alunos: em preparo. {respondidas>=MINIMO?respondidas.toLocaleString("pt-BR")+" questões diferentes respondidas neste navegador.":""}</p>
        </section>
      </div>
    </section>

    <section className="ini-nivel" aria-labelledby="ini-explorar-titulo">
      <Cabeca id="ini-explorar-titulo" titulo="Explorar"/>
      {!comData&&<CartaoCronograma/>}
      <div className="ini-galeria">
        <Estante/>
        <QuadroTurma/>
      </div>
      <section className="ini-temas" aria-labelledby="ini-temas-titulo">
        <header><h3 id="ini-temas-titulo">Treinar por tema</h3><p>Um toque monta uma sessão de até 10 questões do tema, começando pelas que você ainda não viu.</p></header>
        <ul>{listaTemas.map(t=>{
          const pct=t.total?Math.round(t.vistas/t.total*100):0;
          return <li key={t.nome}><button type="button" className="ini-tema" data-novo={t.vistas===0} onClick={comecar(loteDoTema(t))}>
            <span className="ini-tema__nome">{t.nome}</span>
            <span className="ini-tema__pct">{t.vistas>0?Math.max(1,pct)+"%":"Novo"}<span className="ini-so-leitor">{t.vistas>0?" visto":""}</span></span>
            <span className="ini-barra" aria-hidden="true"><span style={{width:Math.max(t.vistas>0?2:0,pct)+"%"}}/></span>
          </button></li>;
        })}</ul>
      </section>
      <MaisCobrados questoes={questoes}/>
      {!comData&&respondidas<30&&<AteAProva/>}
    </section>
  </>;
}
