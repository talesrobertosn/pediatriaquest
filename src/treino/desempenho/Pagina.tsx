import {Retrato} from "../../componentes/Retrato";
import { livros } from "../../inicio/livros";
import { usarBancoReal } from "../Percentuais";
import { mediasPorArea } from "../temas/dificuldade";
import {MetaSemanal} from "./MetaSemanal";
import {csvDesempenho} from "./exportar";
import {baixarCsv} from "../csv";
import {usarAcesso} from "../niveis";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowRight, BookOpen, CalendarDays, ChartNoAxesColumn, ChartSpline, Compass, Flame, History, ListFilter, Map as Mapa, RotateCcw,
  Sparkles, Target, Timer, Trophy, type LucideIcon,
  Award,
} from "lucide-react";
import type { PainelProps } from "../tipos";
import {AVISO_PROVAVEL} from "../sessao/motor";
import { chaveDados, registros, rodadas, progresso, type Rodada } from "../historico";
import { lerPlano } from "../ritmo";
import { calcularStreak, META_STREAK_DIARIA } from "../../estado/streak";
import { escolherQuestaoDoDia } from "../../estado/questaoDoDia";
import { chaveDoDia, diasEntre, inicioDaChave, somarDias } from "../../util/dia";
import { Personagem } from "../../componentes/Personagem";
import { useTurma } from "../../componentes/Turma";
import { analisar, ordenarRevisao, tempo } from "./metricas";
import {
  acertoPorConfianca, calendario, constancia, contarRetencao, errosComCerteza, errosPendentes, eventosDe, incertas, linhasAssuntos,
  numeros, porProva, porQuestao, proximoAssunto, MINIMO_LEITURA, SEM_TEMA, type EstadoRetencao, type Evento, type LinhaAssunto,
} from "./calculos";
import { GraficoColunas, Medidor } from "./graficos";
import { Evolucao } from "./Evolucao";
import { Assuntos, type Resumo } from "./Assuntos";
import { ErrosComCerteza, ResumosIndicados, Retencao, type ResumoIndicado } from "./Retencao";
import { lerVistos, marcarVistos } from "./vistos";
import { Calendario } from "./Calendario";
import cenaDia from "../../arte/casa/desempenho-mesa-dia.webp";
import cenaNoite from "../../arte/casa/desempenho-mesa-noite.webp";
import telescopio from "../../arte/turma/telescopio-turma.webp";
import "./pagina.css";

/*
 * Seu desempenho (rota #/desempenho), refeito a partir da página de Desempenho do Orto Questões, que é o padrão de
 * design das telas: uma coluna só, sem menu lateral, o topo com a mensagem e os números numa peça, e seções com
 * rótulo, pergunta e uma linha de apoio. Tudo é calculado no aparelho, com o histórico que já existe (calculos.ts).
 * A nota estimada do Orto ficou de fora: a classificação do acervo do Ped é parcial e não há base para uma régua.
 */

type Periodo = "tudo" | "7" | "30" | "90";
const PERIODOS: Array<[Periodo, string]> = [["tudo", "Tudo"], ["7", "7 dias"], ["30", "30 dias"], ["90", "90 dias"]];
const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const n = (v: number) => v.toLocaleString("pt-BR");
const pctDe = (parte: number, todo: number) => (todo ? Math.round((100 * parte) / todo) : null);
const EXTENSO = ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez"];
const numero = (v: number) => (v >= 0 && v <= 10 ? EXTENSO[v] : n(v));
const plural = (v: number, um: string, varios: string) => `${n(v)} ${v === 1 ? um : varios}`;
const semAcento = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** "Hemato-onco" na biblioteca é "Hemato-oncologia" no acervo: casa pelo começo do nome. */
const mesmaArea = (livro: string, tema: string) => { const a = semAcento(livro), b = semAcento(tema); return a.startsWith(b) || b.startsWith(a); };

export function PaginaDesempenho({ questoes, dados, iniciar }: PainelProps) {
  const [agora, atualizar] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => atualizar(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const { escuro } = useTurma();
  const hoje = chaveDoDia(agora);
  const pessoal = usarAcesso("painel")==="livre";
  const banco = usarBancoReal(pessoal);
  const medias = useMemo(() => pessoal && banco ? mediasPorArea(questoes,banco) : new Map<string,number|null>(), [questoes,banco,pessoal]);
  const chaveMeta = "ped:ritmo:semana:"+chaveDados;
  const mapa = useMemo(() => new Map(questoes.map((q) => [q.id, q])), [questoes]);
  const { itens, tentativas } = useMemo(() => analisar(questoes, dados.historico, registros(dados), agora), [questoes, dados, agora]);
  const fila = useMemo(() => itens.filter((i) => i.devida).sort(ordenarRevisao).map((i) => i.q.id), [itens]);
  const todos = useMemo(() => eventosDe(tentativas, mapa), [tentativas, mapa]);
  const [periodo, definirPeriodo] = useState<Periodo>("tudo");
  const limite = periodo === "tudo" ? 0 : inicioDaChave(somarDias(hoje, 1 - Number(periodo)));
  const eventos = useMemo(() => (limite ? todos.filter((e) => e.em >= limite) : todos), [todos, limite]);
  const historico = useMemo(() => porQuestao(todos), [todos]);
  const comecar = (ids: string[], maximo = 20) => { if (ids.length) iniciar(ids.slice(0, maximo), "treino"); };

  const d = useMemo(() => numeros(eventos, todos, questoes.length, agora), [eventos, todos, questoes.length, agora]);
  // O histórico local é integral: cada resposta conta para a sequência.
  const streak = useMemo(() => calcularStreak(Object.fromEntries(tentativas.map((t, i) => [i, { q: t.data }])), agora), [tentativas, agora]);
  const plano = useMemo(lerPlano, []);
  const linhas = useMemo(() => linhasAssuntos(questoes, todos, eventos, agora), [questoes, todos, eventos, agora]);
  const sugestao=useMemo(()=>pessoal?proximoAssunto(linhas.assuntos,mapa,historico):null,[pessoal,linhas,mapa,historico]);
  const retencao = useMemo(() => contarRetencao(historico), [historico]);
  const certeza = useMemo(() => errosComCerteza(historico), [historico]);
  const [vistos, verCerteza] = useState(lerVistos);
  const novasDeCerteza = certeza.filter((id) => (historico.get(id)?.at(-1)?.em ?? 0) > (vistos[id] ?? 0)).length;
  const pendentes = useMemo(() => errosPendentes(historico), [historico]);
  const duvidas = useMemo(() => incertas(historico), [historico]);
  const porConfianca = useMemo(() => acertoPorConfianca(eventos), [eventos]);
  const temConfianca = porConfianca.seguro.total + porConfianca.duvida.total + porConfianca.chute.total > 0;
  const diasCalendario = useMemo(() => calendario(todos, 364, agora), [todos, agora]);
  const provas = useMemo(() => porProva(questoes, eventos, todos), [questoes, eventos, todos]);
  const ritmo = useMemo(() => constancia(todos, META_STREAK_DIARIA, plano.folgas, agora), [todos, plano, agora]);
  const sessoes = useMemo(() => rodadas().filter((r) => r.ids.some((id) => mapa.has(id))), [mapa]);
  const diaria = useMemo(() => escolherQuestaoDoDia(questoes), [questoes]);

  const resumoPorTema = useMemo(() => {
    const m = new Map<string, Resumo>();
    for (const l of linhas.temas) { const livro = livros.find((x) => mesmaArea(x.area, l.tema)); if (livro) m.set(l.tema, livro); }
    return m;
  }, [linhas]);
  const indicados = useMemo(() => {
    const lista: ResumoIndicado[] = [];
    for (const l of [...linhas.temas].filter((t) => t.pendentes.length && t.nome !== SEM_TEMA).sort((a, b) => b.pendentes.length - a.pendentes.length).slice(0, 2)) {
      for (const livro of livros.filter((x) => mesmaArea(x.area, l.tema)).slice(0, 2)) lista.push({ id: livro.id, titulo: livro.titulo, area: l.nome, erros: l.pendentes.length });
    }
    return lista;
  }, [linhas]);

  /** Dez questões de uma área ou assunto: primeiro os erros em aberto, depois as inéditas, depois as demais. */
  const treinar = (l: LinhaAssunto) => {
    const aberto = new Set(l.pendentes);
    const ordem = (id: string) => (aberto.has(id) ? 0 : historico.has(id) ? 2 : 1);
    comecar([...l.ids].sort((a, b) => ordem(a) - ordem(b)), 10);
  };
  const treinarTema = (tema: string) => { const l = linhas.temas.find((t) => t.tema === tema); if (l) treinar(l); };

  const pct = pctDe(d.certas, d.total);
  const avaliados = linhas.temas.filter((t) => t.n >= 5 && t.nome !== SEM_TEMA);
  const forte = [...avaliados].sort((a, b) => b.certas / b.n - a.certas / a.n)[0];
  const fragil = [...avaliados].sort((a, b) => a.certas / a.n - b.certas / b.n)[0];
  const temDestaques = Boolean(forte && fragil && forte.nome !== fragil.nome);
  const vazio = todos.length === 0;

  const hojeCartao = (
    <aside className="dp-hoje" aria-labelledby="dp-hoje-titulo">
      {vazio
        ? <Retrato cena="curiosidade" className="dp-hoje__turma" src={telescopio} alt="" width={280} height={210} decoding="async" draggable={false} {...{fetchpriority:"high"}}/>
        : <Personagem quem={streak.metaHojeAtingida ? "pepe" : fila.length ? "gigi" : "tata"} movimento={streak.metaHojeAtingida ? "festa" : fila.length ? "pensando" : "aceno"} tamanho={132} />}
      <p className="dp-rotulo"><Flame size={14} /> Hoje</p>
      <h2 id="dp-hoje-titulo">{vazio ? "Vamos começar?" : streak.metaHojeAtingida ? "Meta de hoje alcançada" : fila.length ? `${plural(fila.length, "revisão", "revisões")} para hoje` : "Seu treino de hoje"}</h2>
      <p>{vazio ? "Responda a primeira questão e esta página começa a contar a sua história de estudo."
        : <>{plural(streak.hojeContagem, "resposta", "respostas")} hoje. A sequência conta os dias com {META_STREAK_DIARIA} respostas ou mais.</>}</p>
      {!vazio && <Medidor valor={(100 * Math.min(streak.hojeContagem, META_STREAK_DIARIA)) / META_STREAK_DIARIA} rotulo={`${Math.min(streak.hojeContagem, META_STREAK_DIARIA)} de ${META_STREAK_DIARIA} respostas da meta de hoje`} />}
      <div className="dp-hoje__acoes">
        {vazio && diaria ? <button type="button" className="dp-botao dp-botao--principal" onClick={() => comecar([diaria.id])}>Responder a questão do dia <ArrowRight size={16} /></button>
          : fila.length ? <button type="button" className="dp-botao dp-botao--principal" onClick={() => comecar(fila, 10)}>Revisar {Math.min(10, fila.length)} agora <ArrowRight size={16} /></button> : null}
        <a className={"dp-botao" + (fila.length || (vazio && diaria) ? "" : " dp-botao--principal")} href="#/treinar"><ListFilter size={16} /> Montar um treino</a>
      </div>
    </aside>
  );

  return (
    <article className={"dpg" + (vazio ? " dpg--vazio" : "")}>
      {/* ---------- Topo: quem é, a mensagem, os números e o dia de hoje, numa peça só ---------- */}
      <section className="dp-topo" aria-labelledby="dp-titulo">
        <header className="dp-topo__titulo">
          <div>
            <p className="dp-rotulo"><ChartNoAxesColumn size={14} /> Observatório da turma</p>
            <h1 id="dp-titulo">Seu desempenho</h1>
          </div>
          {!vazio && <div className="dp-periodo">
            <div className="ds-seg" role="group" aria-label="Período do desempenho">
              {PERIODOS.map(([p, r]) => <button key={p} type="button" aria-pressed={periodo === p} onClick={() => definirPeriodo(p)}>{r}</button>)}
            </div>
            {pessoal && d.distintas>0 && <button className="dp-botao dp-csv" onClick={()=>
              baixarCsv("ped-desempenho-"+hoje+".csv",csvDesempenho(tentativas,mapa,limite))}>Baixar período em CSV</button>}
            <small>Sequência, retenção e calendário contam sempre o total.</small>
          </div>}
        </header>
        <div className="dp-topo__painel">
          <div className="dp-topo__mensagem">
            <Mensagem respondidas={historico.size} pct={pctDe(todos.filter((e) => e.correta).length, todos.filter((e) => e.correta !== null).length)}
              contadas={todos.filter((e) => e.correta !== null).length} forte={temDestaques && forte.certas / forte.n >= 0.5 ? forte.nome : null} sequencia={streak.atual} />
            {!vazio && <>
              <dl className="dp-numeros" aria-live="polite">
                <div className="dp-numero dp-numero--acerto">
                  <dt>{periodo === "tudo" ? "Acerto geral" : "Acerto no período"}</dt>
                  <dd><b>{pct === null ? "–" : `${pct}%`}</b>{pct !== null && <Medidor valor={pct} rotulo={`${pct}% de acerto`} />}<small>{d.total ? `${n(d.certas)} certas em ${plural(d.total, "resposta corrigida", "respostas corrigidas")}` : "Sem respostas corrigidas"}</small></dd>
                </div>
                <div className="dp-numero">
                  <dt>{periodo === "tudo" ? "Questões feitas" : "Questões no período"}</dt>
                  <dd><b>{n(d.distintas)}</b><small>questões diferentes</small></dd>
                </div>
                <div className="dp-numero">
                  <dt>Sequência</dt>
                  <dd><b>{streak.atual}<i> {streak.atual === 1 ? "dia" : "dias"}</i></b><small>recorde de {plural(streak.recorde, "dia", "dias")}</small></dd>
                </div>
              </dl>
              <ul className="dp-atalhos">
                <li><a href="#/revisao"><span>Revisão de hoje</span><b>{n(fila.length)}</b></a></li>
                <li><a href="#/erros"><span>Erros em aberto</span><b>{n(pendentes.length)}</b></a></li>
                <li><a href="#/favoritas"><span>Favoritas</span><b>{n(dados.favoritas.length)}</b></a></li>
                <li><a href="#/temas"><span>Temas que mais caem</span></a></li>
                <li><a href="#/conquistas"><Award size={15} /><span>Conquistas</span></a></li>
                <li><a href="#/ranking"><Trophy size={15} /><span>Ranking da turma</span></a></li>
              </ul>
            </>}
            {vazio && <ul className="dp-atalhos">
              <li><a href="#/temas"><span>Temas que mais caem</span></a></li>
              <li><a href="#/cronograma"><CalendarDays size={15} /><span>Cronograma</span></a></li>
              <li><a href="#/resumos"><BookOpen size={15} /><span>Resumos</span></a></li>
            </ul>}
          </div>
          {hojeCartao}
        </div>
      </section>

      {sugestao&&<section className="dp-sugestao" aria-labelledby="dp-proximo">
        <div>
          <p className="dp-rotulo"><Target size={16} aria-hidden="true"/> Próximo assunto · {sugestao.linha.tema}</p>
          <h2 id="dp-proximo">{sugestao.linha.nome}</h2>
          <p>Você acertou <strong>{n(sugestao.linha.certas)} de {n(sugestao.linha.n)}</strong> na primeira tentativa no período selecionado.
            {sugestao.linha.incidencia>0&&" O assunto já apareceu nas objetivas do TEP."}
            {sugestao.linha.n<MINIMO_LEITURA&&" A amostra ainda é pequena."}</p>
          <details>
            <summary>Por que este assunto? Ver questões</summary>
            <p>A sugestão combina a frequência no TEP com a distância até 80% de acerto. Quando há poucas respostas, sua média geral também pesa. O treino usa questões com gabarito que você ainda não respondeu.</p>
            <ul>{sugestao.questoes.map(q=><li key={q.id}>{q.prova.nome} · Questão {q.numero}</li>)}</ul>
          </details>
        </div>
        <button type="button" className="dp-botao dp-botao--principal" onClick={()=>comecar(sugestao.questoes.map(q=>q.id))}>
          Treinar {plural(sugestao.questoes.length,"questão nova","questões novas")} <ArrowRight size={16} aria-hidden="true"/>
        </button>
      </section>}
      {pessoal && <MetaSemanal key={chaveMeta} chave={chaveMeta} tentativas={tentativas} hoje={hoje}/>}
      {vazio ? <Vazio /> : <>
        <Secao id="ritmo" rotulo="Ritmo e metas" Icone={CalendarDays} titulo="Seu estudo está dando resultado?" texto="A meta de hoje, a constância das duas últimas semanas e o que o seu cronograma espera de você.">
          <section className="ds-cartao rc" aria-labelledby="rc-titulo">
            <div className="ds-cartao__cabeca ds-cartao__cabeca--linha">
              <div>
                <h3 id="rc-titulo">{plano.dataProva && diasEntre(hoje, plano.dataProva) >= 0 ? (diasEntre(hoje, plano.dataProva) === 0 ? "Hoje é o dia da sua prova" : `${plural(diasEntre(hoje, plano.dataProva), "dia", "dias")} até a data que você marcou para a prova`) : "Seu ritmo nas duas últimas semanas"}</h3>
                <p>{plano.dataProva ? "A data vem do seu cronograma." : "Marque a data da sua prova no cronograma para ver a contagem aqui."} Meta de {META_STREAK_DIARIA} respostas por dia{plano.folgas.length ? `, com ${plural(plano.folgas.length, "dia de folga", "dias de folga")} na semana` : ""}.</p>
              </div>
              <a className="dp-botao dp-botao--principal" href="#/cronograma"><CalendarDays size={16} /> Abrir o cronograma</a>
            </div>
            <div className="rc__grade">
              <div className="rc__bloco">
                <span className="rc__rotulo">Meta de hoje</span>
                <span className="rc__valor">{n(streak.hojeContagem)} <small>de {META_STREAK_DIARIA} respostas</small></span>
                <Medidor valor={(100 * Math.min(streak.hojeContagem, META_STREAK_DIARIA)) / META_STREAK_DIARIA} />
                <span className="rc__nota">{streak.metaHojeAtingida ? "meta alcançada" : streak.emRisco ? "responda hoje para manter a sequência" : `faltam ${numero(META_STREAK_DIARIA - streak.hojeContagem)}`}</span>
              </div>
              <div className="rc__bloco">
                <span className="rc__rotulo">Constância · 14 dias</span>
                <span className="rc__valor">{ritmo.aderencia === null ? "–" : `${ritmo.aderencia}%`} <small>dos dias cumpridos</small></span>
                <span className="rc__dias" role="img" aria-label={`${ritmo.cumpridos} de ${ritmo.validos} dias com a meta cumprida nas duas últimas semanas`}>
                  {ritmo.ultimos.map((x) => <i key={x.chave} className={`rc__dia rc__dia--${x.estado}` + (x.hoje ? " rc__dia--hoje" : "")} title={`${x.chave.slice(8)}/${x.chave.slice(5, 7)}: ${plural(x.n, "resposta", "respostas")}${x.estado === "folga" ? " (folga)" : ""}`} />)}
                </span>
                <span className="rc__nota">sequência de {plural(streak.atual, "dia", "dias")}</span>
              </div>
              <div className="rc__bloco">
                <span className="rc__rotulo">Ritmo · 4 semanas</span>
                <span className="rc__valor">{d.dias28 ? n(Math.round(d.respostas28 / d.dias28)) : 0} <small>respostas por dia de estudo</small></span>
                <span className="rc__nota">{plural(d.respostas28, "resposta", "respostas")} em {plural(d.dias28, "dia", "dias")}</span>
              </div>
              <div className="rc__bloco">
                <span className="rc__rotulo">Pendências</span>
                <span className="rc__valor">{n(fila.length)} <small>{fila.length === 1 ? "revisão para hoje" : "revisões para hoje"}</small></span>
                <span className="rc__nota">{plural(pendentes.length, "erro em aberto", "erros em aberto")}</span>
              </div>
            </div>
            <ul className="rc__legenda" aria-hidden="true">
              <li><i className="rc__dia rc__dia--cumprido" /> meta cumprida</li><li><i className="rc__dia rc__dia--parcial" /> estudou, abaixo da meta</li>
              <li><i className="rc__dia rc__dia--vazio" /> sem estudo</li><li><i className="rc__dia rc__dia--folga" /> folga</li>
            </ul>
          </section>
        </Secao>

        <Secao id="evolucao" rotulo="Evolução" Icone={ChartSpline} titulo="Estou melhorando?" texto="Acerto de primeira vez (o que mais se parece com a prova) e o das revisões, o volume e o tempo por questão.">
          <Numeros d={d} />
          <Evolucao eventos={eventos} agora={agora} />
          <Tempo d={d} />
        </Secao>

        <Secao id="areas" rotulo="Áreas e assuntos" Icone={Mapa} titulo="Onde estudar?" texto="Cada área e cada assunto, com quanto aparece nas provas do TEP do acervo. Comece pelos de prioridade.">
          <Assuntos medias={medias} temas={linhas.temas} assuntos={linhas.assuntos} resumos={resumoPorTema} treinar={treinar} refazer={(ids) => comecar(ids)} />
          <Provas provas={provas} comecar={(ids) => comecar(ids, 10)} historico={historico} />
        </Secao>

        <Secao id="erros" rotulo="Erros e retenção" Icone={Target} titulo="O que eu realmente fixei?" texto="Cada questão que você errou, do erro novo até a consolidada, e o que ler antes de refazer.">
          <Retencao conta={retencao.conta} erradas={retencao.erradas} onRevisar={(estado: EstadoRetencao) => comecar(retencao.ids[estado])} />
          <ResumosIndicados lista={indicados} />
          {temConfianca && <ErrosComCerteza ids={certeza} novas={novasDeCerteza} onVistos={() => verCerteza(marcarVistos(historico, certeza))} porConfianca={porConfianca} onRevisar={() => comecar(certeza)} />}
        </Secao>

        <Secao id="calendario" rotulo="Calendário" Icone={CalendarDays} titulo="Quanto e quando eu estudei?" texto="Cada quadrado é um dia. Toque num dia para ver o que você estudou.">
          <Calendario dias={diasCalendario} eventos={todos} sessoes={sessoes} treinarTema={treinarTema} />
          <DiaSemana d={d} />
          <Sessoes sessoes={sessoes} eventos={todos} />
        </Secao>

        <Secao id="agora" rotulo="O que fazer agora" Icone={Compass} titulo="Sua próxima sessão" texto="Do que mais rende para o que mantém.">
          <div className="dp-agora">
            <figure className="dp-agora__arte" aria-hidden="true">
              <img src={escuro ? cenaNoite : cenaDia} alt="" width={760} height={760} loading="lazy" decoding="async" draggable={false}/>
            </figure>
            <ol className="dp-passos">
              {(() => {
                const passos: ReactNode[] = [];
                const passo = (titulo: string, texto: string, rotulo: string, acao: (() => void) | string) => passos.push(
                  <li className="dp-passo" key={titulo}>
                    <span className="dp-passo__n" aria-hidden="true">{passos.length + 1}</span>
                    <div><strong>{titulo}</strong><span>{texto}</span></div>
                    {typeof acao === "string" ? <a className="dp-botao" href={acao}><BookOpen size={15} /> {rotulo} <ArrowRight size={15} /></a>
                      : <button type="button" className="dp-botao dp-botao--principal" onClick={acao}>{rotulo} <ArrowRight size={15} /></button>}
                  </li>);
                if (fila.length) passo(`Fazer a revisão de hoje`, `${plural(fila.length, "questão espera", "questões esperam")} por você. Os erros vêm primeiro.`, `Revisar ${Math.min(10, fila.length)}`, () => comecar(fila, 10));
                if (fragil && temDestaques && fragil.pendentes.length) passo(`Refazer os erros de ${fragil.nome}`, "É onde mais dá para crescer agora. Com calma, lendo os comentários.", `Refazer ${Math.min(10, fragil.pendentes.length)}`, () => comecar(fragil.pendentes, 10));
                if (indicados[0]) passo(`Ler ${indicados[0].titulo}`, `Um resumo de ${indicados[0].area}, a área em que você tem mais erros em aberto.`, "Ler o resumo", "#/resumos/" + encodeURIComponent(indicados[0].id));
                if (duvidas.length) passo(`Refazer ${numero(duvidas.length)} ${duvidas.length === 1 ? "questão com dúvida ou chute" : "questões com dúvida ou chute"}`, "Uma passada rápida transforma o que ficou incerto em certeza.", `Treinar ${Math.min(20, duvidas.length)}`, () => comecar(duvidas));
                if (!passos.length) passo("Seguir com uma sessão nova", "Sem revisões, erros nem dúvidas guardados. Questões novas mantêm o ritmo.", "Montar um treino", () => { location.hash = "#/treinar"; });
                return passos;
              })()}
              <li className="dp-passos__fim">
                <a className="dp-botao dp-botao--principal dp-botao--grande" href="#/treinar"><ListFilter size={18} /> Montar uma sessão</a>
                {pendentes.length > 0 && <a className="dp-botao" href="#/erros"><BookOpen size={16} /> Caderno de erros ({n(pendentes.length)})</a>}
              </li>
            </ol>
          </div>
        </Secao>
      </>}
      <p className="dp-legenda">Seu histórico, suas favoritas e suas anotações ficam neste navegador. Os dias seguem o horário de Brasília.</p>
    </article>
  );
}

/** Cabeça de seção: rótulo, a pergunta que ela responde e uma linha de apoio. */
function Secao({ id, rotulo, Icone, titulo, texto, children }: { id: string; rotulo: string; Icone: LucideIcon; titulo: string; texto: string; children: ReactNode }) {
  return (
    <section className="dp-secao" id={`dp-${id}`} aria-labelledby={`dp-${id}-titulo`}>
      <header className="dp-secao__cabeca">
        <p className="dp-rotulo"><Icone size={14} /> {rotulo}</p>
        <h2 id={`dp-${id}-titulo`}>{titulo}</h2>
        <p>{texto}</p>
      </header>
      {children}
    </section>
  );
}

/** A mensagem do topo, com os números em destaque: dado real, sem número desanimador. */
function Mensagem({ respondidas, pct, contadas, forte, sequencia }: { respondidas: number; pct: number | null; contadas: number; forte: string | null; sequencia: number }) {
  if (!respondidas) return <p className="dp-mensagem">Aqui fica o retrato do seu estudo para o <b>TEP</b>: acerto por área, evolução, erros que já viraram acerto e o calendário do ano. Ele começa a aparecer com a <b>primeira resposta</b>.</p>;
  if (respondidas < 10) return <p className="dp-mensagem">Você está nos <b>primeiros passos</b>. Cada resposta entra aqui e vai mostrando o que vale estudar a seguir.</p>;
  const tom = pct === null || contadas < 30 ? <>, e o retrato fica mais nítido a cada sessão.</>
    : pct >= 80 ? <>, com <b>{pct}% de acerto</b>: de quem já domina boa parte do que respondeu.</>
      : pct >= 60 ? <>, com <b>{pct}% de acerto</b>. Mais algumas revisões e essa porcentagem sobe.</>
        : pct >= 50 ? <>, com <b>{pct}% de acerto</b>: a fase em que mais dá para crescer.</>
          : <>. Cada uma já ensinou alguma coisa, e todo mundo começa assim.</>;
  return (
    <p className="dp-mensagem">
      São <b>{n(respondidas)} questões</b> feitas até aqui{tom}
      {forte && <> Seu terreno mais firme é <b>{forte}</b>.</>}
      {sequencia >= 2 && <> E já são <b>{numero(sequencia)} dias seguidos</b> de estudo, o que é de quem senta e faz.</>}
    </p>
  );
}

type D = ReturnType<typeof numeros>;

/** Os números de estudo: primeira tentativa, revisão, recuperação, acervo visto e os dias da semana. */
function Numeros({ d }: { d: D }) {
  const primeira = pctDe(d.primeiras.certas, d.primeiras.total), revisao = pctDe(d.repetidas.certas, d.repetidas.total);
  const dias = d.porDia.map((g, i) => ({ ...g, i }));
  const melhor = dias.filter((g) => g.total >= 10).sort((a, b) => b.certas / b.total - a.certas / a.total)[0];
  const ativo = [...dias].sort((a, b) => b.total - a.total)[0];
  const visto = pctDe(d.vistas, d.acervo) ?? 0;
  return (
    <section aria-labelledby="ds-numeros-titulo">
      <h3 id="ds-numeros-titulo" className="so-leitor">Seus números</h3>
      <dl className="ds-numeros__lista">
        <div className="ds-numero"><dt>Acerto na 1ª tentativa</dt><dd>{primeira === null ? "–" : `${primeira}%`}</dd><small>{plural(d.primeiras.total, "questão corrigida", "questões corrigidas")} pela primeira vez</small></div>
        <div className="ds-numero"><dt>Acerto nas revisões</dt><dd>{revisao === null ? "–" : `${revisao}%`}</dd><small>{revisao !== null && primeira !== null ? `${revisao >= primeira ? "+" : "−"}${Math.abs(revisao - primeira)} pontos sobre a 1ª vez` : `${plural(d.repetidas.total, "resposta repetida", "respostas repetidas")}`}</small></div>
        <div className="ds-numero"><dt>Erros recuperados</dt><dd>{d.comErro ? `${pctDe(d.recuperadas, d.comErro)}%` : "–"}</dd><small>{d.comErro ? `${n(d.recuperadas)} de ${plural(d.comErro, "questão errada", "questões erradas")} já acertadas depois` : "nenhum erro registrado"}</small></div>
        <div className="ds-numero"><dt>Questão nova após um erro</dt>
          <dd>{d.novasAposErro.total ? n(d.novasAposErro.certas)+" de "+n(d.novasAposErro.total) : "–"}</dd>
          <small>Acertos na primeira questão inédita com nota do mesmo assunto após um erro. Refazer a questão original não conta aqui.</small>
        </div>
        <div className="ds-numero"><dt>Acervo visto</dt><dd>{visto}%</dd><small>{plural(d.vistas, "questão vista", "questões vistas")}</small><Medidor valor={visto} fina /></div>
        {ativo?.total > 0 && <div className="ds-numero"><dt>Dia que mais estuda</dt><dd>{DIAS[ativo.i]}</dd><small>{pctDe(ativo.total, d.total)}% das suas respostas corrigidas</small></div>}
        {melhor && <div className="ds-numero"><dt>Dia de melhor acerto</dt><dd>{DIAS[melhor.i]}</dd><small>{pctDe(melhor.certas, melhor.total)}% de acerto em {n(melhor.total)} respostas</small></div>}
      </dl>
    </section>
  );
}

/** Tempo por questão: a média, nas certas e nas erradas, no treino e no simulado. */
function Tempo({ d }: { d: D }) {
  const t = d.tempo;
  if (t.media === null) return null;
  // Por questão a conta é em segundos: "48 s", "1 min 12 s".
  const valor = (v: number | null) => { if (v === null) return "–"; const t = Math.round(v); return t < 60 ? `${t} s` : `${Math.floor(t / 60)} min${t % 60 ? ` ${t % 60} s` : ""}`; };
  return (
    <section className="ds-cartao" aria-labelledby="tp-titulo">
      <div className="ds-cartao__cabeca">
        <h3 id="tp-titulo"><Timer size={19} /> Tempo por questão</h3>
        <p>Média das respostas cronometradas no período. Demorar mais nas erradas costuma ser sinal de dúvida, não de pressa.</p>
      </div>
      <dl className="tp__lista">
        <div className="tp__item tp__item--destaque"><dt>Média por resposta</dt><dd>{valor(t.media)}</dd></div>
        <div className="tp__item"><dt>Nas certas</dt><dd>{valor(t.certas)}</dd></div>
        <div className="tp__item"><dt>Nas erradas</dt><dd>{valor(t.erradas)}</dd></div>
        <div className="tp__item"><dt>No treino</dt><dd>{valor(t.treino)}</dd></div>
        <div className="tp__item"><dt>No simulado</dt><dd>{valor(t.simulado)}</dd></div>
        <div className="tp__item"><dt>Tempo de estudo</dt><dd>{tempo(t.total)}</dd></div>
      </dl>
    </section>
  );
}

/** Resultado por caderno de prova: acerto no período e quanto do caderno já foi visto. */
function Provas({ provas, comecar, historico }: { provas: ReturnType<typeof porProva>; comecar: (ids: string[]) => void; historico: Map<string, Evento[]> }) {
  const [todas, mostrar] = useState(false);
  if (!provas.length) return null;
  const lista = todas ? provas : provas.slice(0, 6);
  return (
    <section className="ds-cartao" aria-labelledby="ds-provas-titulo">
      <div className="ds-cartao__cabeca">
        <h3 id="ds-provas-titulo">Por prova e por ano</h3>
        <p>Os cadernos em que você respondeu no período, do mais recente ao mais antigo. A barra mostra quanto do caderno você já viu.</p>
      </div>
      <ul className="ds-provas">
        {lista.map((p) => {
          const acerto = pctDe(p.certas, p.total), visto = pctDe(p.vistas, p.ids.length) ?? 0;
          const novas = p.ids.filter((id) => !historico.has(id));
          return <li key={p.id} className="ds-prova">
            <div className="ds-prova__topo">
              <strong>{p.nome}</strong>
              <span>{acerto === null ? "sem correção" : <><b>{acerto}%</b> de acerto</>}</span>
            </div>
            {p.provavel&&<small>{AVISO_PROVAVEL}</small>}
            <Medidor valor={visto} fina />
            <small>{visto}% do caderno visto · {plural(p.respostas, "resposta", "respostas")} no período</small>
            {novas.length > 0 && <button type="button" className="dp-botao dp-botao--pequeno" onClick={() => comecar(novas)} aria-label={`Continuar ${p.nome} com ${Math.min(10, novas.length)} inéditas`}>Continuar · {Math.min(10, novas.length)} inéditas <ArrowRight size={14} /></button>}
          </li>;
        })}
      </ul>
      {provas.length > 6 && <button type="button" className="dp-botao dp-botao--pequeno ds-mais" aria-expanded={todas} onClick={() => mostrar(!todas)}>{todas ? "Mostrar menos" : `Mostrar os ${provas.length} cadernos`}</button>}
    </section>
  );
}

/** Quanto você responde em cada dia da semana (altura) e o acerto do dia (embaixo). */
function DiaSemana({ d }: { d: D }) {
  if (!d.total) return null;
  const ordem = [1, 2, 3, 4, 5, 6, 0];
  const colunas = ordem.map((i) => {
    const g = d.porDia[i], p = pctDe(g.certas, g.total);
    return { chave: DIAS[i], valor: g.total, eixo: DIAS[i].slice(0, 3), eixo2: p === null ? "–" : `${p}%`, descricao: `${DIAS[i]}: ${plural(g.total, "resposta corrigida", "respostas corrigidas")}${p === null ? "" : `, ${p}% de acerto`}.` };
  });
  const maisAtivo = colunas.reduce((m, c, i) => (c.valor > colunas[m].valor ? i : m), 0);
  return (
    <section className="ds-cartao" aria-labelledby="ds-dias-titulo">
      <div className="ds-cartao__cabeca">
        <h3 id="ds-dias-titulo">Dia da semana</h3>
        <p>A altura é quanto você responde no período escolhido; embaixo do dia, o acerto dele.</p>
      </div>
      <GraficoColunas colunas={colunas} rotulo="Respostas e acerto por dia da semana" altura={110} padrao={maisAtivo} />
      <details className="ds-tabela">
        <summary>Ver em tabela</summary>
        <div className="ds-rolagem"><table>
          <thead><tr><th scope="col">Dia</th><th scope="col">Respostas corrigidas</th><th scope="col">Acerto</th></tr></thead>
          <tbody>{colunas.map((c) => <tr key={c.chave}><th scope="row">{c.chave}</th><td>{n(c.valor)}</td><td>{c.eixo2}</td></tr>)}</tbody>
        </table></div>
      </details>
    </section>
  );
}

/** As últimas sessões e simulados abertos neste navegador, com o resultado tirado do histórico. */
function Sessoes({ sessoes, eventos }: { sessoes: Rodada[]; eventos: Evento[] }) {
  const lista = useMemo(() => sessoes.slice(0, 8).map((r) => {
    const ids = new Set(r.ids), vistos = new Set<string>();
    let certas = 0, corrigidas = 0;
    // A primeira resposta de cada questão depois da abertura da sessão, no mesmo modo.
    for (const e of eventos) {
      if (e.em < r.inicio || e.modo !== r.modo || !ids.has(e.id) || vistos.has(e.id)) continue;
      vistos.add(e.id);
      if (e.correta !== null) { corrigidas++; if (e.correta) certas++; }
    }
    return { r, fim: !!progresso(r).fim, respondidas: vistos.size, certas, corrigidas };
  }), [sessoes, eventos]);
  if (!lista.length) return null;
  const data = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  return (
    <section className="ds-cartao" aria-labelledby="ss-titulo">
      <div className="ds-cartao__cabeca ds-cartao__cabeca--linha">
        <div>
          <h3 id="ss-titulo"><History size={19} /> Sessões e simulados</h3>
          <p>As últimas sessões montadas neste navegador. Abra uma para continuar ou rever o resultado.</p>
        </div>
        <a className="dp-botao dp-botao--pequeno" href="#/treinar/historico">Ver todas <ArrowRight size={14} /></a>
      </div>
      <ul className="ss__lista">
        {lista.map(({ r, fim, respondidas, certas, corrigidas }) => <li key={r.chave}>
          <a href={"#/sessao/" + r.chave}>
            <span className={"ss__modo ss__modo--" + r.modo}>{r.modo === "simulado" ? <Timer size={16} /> : <RotateCcw size={16} />}{r.modo === "simulado" ? "Simulado" : "Treino"}</span>
            <span className="ss__texto"><strong>{r.titulo}</strong><small>{data.format(r.inicio)} · {plural(r.ids.length, "questão", "questões")} · {fim ? "concluída" : plural(respondidas, "respondida", "respondidas")}</small></span>
            <span className="ss__nota">{corrigidas ? <><b>{pctDe(certas, corrigidas)}%</b><small>{certas} de {corrigidas}</small></> : <small>sem correção</small>}</span>
          </a>
        </li>)}
      </ul>
    </section>
  );
}

/** Quem ainda não respondeu nada: o que cada parte da página vai mostrar. */
function Vazio() {
  const itens: Array<[LucideIcon, string, string]> = [
    [ChartSpline, "Evolução", "O acerto de primeira vez e o das revisões, por dia, semana ou mês."],
    [Mapa, "Áreas e assuntos", "Onde você acerta e onde erra, com quanto cada área aparece no TEP."],
    [Target, "Erros e retenção", "Cada erro, do novo ao consolidado, e os que você marcou com certeza."],
    [CalendarDays, "Calendário", "Um quadrado por dia de estudo, com as áreas e o tempo de cada um."],
    [Timer, "Tempo por questão", "Quanto você leva nas certas, nas erradas, no treino e no simulado."],
    [Sparkles, "O que fazer agora", "Os próximos passos, do que mais rende para o que mantém."],
  ];
  return (
    <section className="dp-secao" aria-labelledby="dp-vazio-titulo">
      <header className="dp-secao__cabeca">
        <p className="dp-rotulo"><Compass size={14} /> O que você vai ver aqui</p>
        <h2 id="dp-vazio-titulo">Um retrato que cresce a cada resposta</h2>
        <p>Dez questões já bastam para as primeiras áreas aparecerem. Nada sai deste navegador.</p>
      </header>
      <ul className="dp-previa">
        {itens.map(([Icone, titulo, texto]) => <li key={titulo}><span aria-hidden="true"><Icone size={20} /></span><strong>{titulo}</strong><p>{texto}</p></li>)}
      </ul>
      <div className="dp-previa__acoes">
        <a className="dp-botao dp-botao--principal dp-botao--grande" href="#/treinar"><ListFilter size={18} /> Montar o primeiro treino</a>
        <a className="dp-botao dp-botao--grande" href="#/temas">Ver os temas que mais caem <ArrowRight size={16} /></a>
      </div>
    </section>
  );
}
