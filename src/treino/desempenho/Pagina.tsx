import { livros } from "../../inicio/livros";
import { usarBancoReal } from "../Percentuais";
import { mediasPorArea } from "../temas/dificuldade";
import {MetaSemanal} from "./MetaSemanal";
import {csvDesempenho} from "./exportar";
import {baixarCsv} from "../csv";
import {usarAcesso} from "../niveis";
import { startTransition, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowRight, BookOpen, CalendarDays, ChartNoAxesColumn, ChartSpline, Compass, Download, History, ListFilter, Map as Mapa, RotateCcw,
  Award, Sparkles, Target, Timer, Trophy, type LucideIcon,
} from "lucide-react";
import type { PainelProps, Questao, Tentativa } from "../tipos";
import {AVISO_PROVAVEL} from "../sessao/motor";
import { chaveDados, registros, rodadas, progresso, type Rodada } from "../historico";
import { lerPlano } from "../ritmo";
import { calcularStreak, META_STREAK_DIARIA } from "../../estado/streak";
import { escolherQuestaoDoDia } from "../../estado/questaoDoDia";
import { diasEntre, inicioDaChave, somarDias } from "../../util/dia";
import { Personagem } from "../../componentes/Personagem";
import { usarDiaAtual } from "../../util/usarDiaAtual";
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
import telescopio from "../../arte/turma/telescopio-turma.webp";
import "./pagina.css";

/*
 * Seu desempenho (rota #/desempenho), a partir da página de Desempenho do Orto Questões (src/paginas/Desempenho.tsx, rota
 * /dados). No topo, os números de um lado e o que fazer agora do outro; depois ritmo, onde estudar, evolução, erros e
 * calendário. Tudo é calculado no aparelho, com o histórico que já existe (calculos.ts).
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
  const hoje = usarDiaAtual();
  // Uma hora só por dia e por mudança no histórico: o relógio não refaz a conta do acervo inteiro a cada minuto.
  const agora = useMemo(() => Date.now(), [hoje, dados]);
  const pessoal = usarAcesso("painel")==="livre";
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
  const linhas = useMemo(() => linhasAssuntos(questoes, todos, eventos, agora), [questoes, todos, eventos, agora]);
  const sugestao=useMemo(()=>pessoal?proximoAssunto(linhas.assuntos,mapa,historico):null,[pessoal,linhas,mapa,historico]);
  const pendentes = useMemo(() => errosPendentes(historico), [historico]);
  const duvidas = useMemo(() => incertas(historico), [historico]);
  const diaria = useMemo(() => escolherQuestaoDoDia(questoes), [questoes]);

  const indicados = useMemo(() => {
    const lista: ResumoIndicado[] = [];
    for (const l of [...linhas.temas].filter((t) => t.pendentes.length && t.nome !== SEM_TEMA).sort((a, b) => b.pendentes.length - a.pendentes.length).slice(0, 2)) {
      for (const livro of livros.filter((x) => mesmaArea(x.area, l.tema)).slice(0, 2)) lista.push({ id: livro.id, titulo: livro.titulo, area: l.nome, erros: l.pendentes.length });
    }
    return lista;
  }, [linhas]);

  const pct = pctDe(d.certas, d.total);
  const avaliados = linhas.temas.filter((t) => t.n >= 5 && t.nome !== SEM_TEMA);
  const forte = [...avaliados].sort((a, b) => b.certas / b.n - a.certas / a.n)[0];
  const fragil = [...avaliados].sort((a, b) => a.certas / a.n - b.certas / b.n)[0];
  const temDestaques = Boolean(forte && fragil && forte.nome !== fragil.nome);
  const vazio = todos.length === 0;

  // O corpo entra logo depois do primeiro quadro, em pedaços: o topo aparece e responde sem esperar os gráficos.
  const [corpo, mostrarCorpo] = useState(typeof window === "undefined");
  useEffect(() => startTransition(() => mostrarCorpo(true)), []);

  const passos: Passo[] = [];
  if (vazio && diaria) passos.push({ titulo: "Responder a questão do dia", texto: "Uma questão comentada para começar.", rotulo: "Responder", acao: () => comecar([diaria.id]) });
  if (vazio) passos.push({ titulo: "Ver os temas que mais caem", texto: "Para saber por onde o TEP costuma ir.", rotulo: "Ver", acao: "#/temas" },
    { titulo: "Montar o cronograma", texto: "O que estudar em cada dia até a prova.", rotulo: "Montar", acao: "#/cronograma" });
  if (fila.length) passos.push({ titulo: "Fazer a revisão de hoje", texto: `${plural(fila.length, "questão espera", "questões esperam")} por você. Os erros vêm primeiro.`, rotulo: `Revisar ${Math.min(10, fila.length)}`, acao: () => comecar(fila, 10) });
  if (sugestao) passos.push({
    titulo: `Treinar ${sugestao.linha.nome}`, rotulo: `Treinar ${sugestao.questoes.length}`, acao: () => comecar(sugestao.questoes.map((q) => q.id)),
    texto: `${sugestao.linha.tema}. Você acertou ${n(sugestao.linha.certas)} de ${n(sugestao.linha.n)} de primeira${sugestao.linha.n < MINIMO_LEITURA ? ", ainda uma amostra pequena" : ""}.`,
    extra: <details>
      <summary>Por que este assunto?</summary>
      <p>Ele junta a frequência no TEP com a distância até 80% de acerto. Com poucas respostas, sua média geral também pesa. São questões que você ainda não respondeu:</p>
      <ul>{sugestao.questoes.map((q) => <li key={q.id}>{q.prova.nome} · Questão {q.numero}</li>)}</ul>
    </details>,
  });
  if (fragil && temDestaques && fragil.pendentes.length) passos.push({ titulo: `Refazer os erros de ${fragil.nome}`, texto: "É a área em que você menos acerta.", rotulo: `Refazer ${Math.min(10, fragil.pendentes.length)}`, acao: () => comecar(fragil.pendentes, 10) });
  const leitura = indicados.find((r) => r.area !== "Outros temas");
  if (leitura) passos.push({ titulo: `Ler ${leitura.titulo}`, texto: `Resumo de ${leitura.area}, área com ${plural(leitura.erros, "erro em aberto", "erros em aberto")}.`, rotulo: "Ler", acao: "#/resumos/" + encodeURIComponent(leitura.id) });
  if (duvidas.length) passos.push({ titulo: "Refazer o que ficou em dúvida", texto: `${plural(duvidas.length, "questão marcada", "questões marcadas")} como dúvida ou chute.`, rotulo: `Treinar ${Math.min(20, duvidas.length)}`, acao: () => comecar(duvidas) });
  if (!passos.length) passos.push({ titulo: "Seguir com questões novas", texto: "Sem revisões, erros nem dúvidas guardados.", rotulo: "Montar", acao: "#/treinar" });

  const festa = streak.metaHojeAtingida && !vazio;
  return (
    <article className={"dpg" + (vazio ? " dpg--vazio" : "")}>
      {/* ---------- Topo: os números de um lado, o que fazer agora do outro ---------- */}
      <section className="dp-topo" aria-labelledby="dp-titulo">
        <header className="dp-topo__titulo">
          <div>
            <p className="dp-rotulo"><ChartNoAxesColumn size={14} /> Observatório da turma</p>
            <h1 id="dp-titulo">Seu desempenho</h1>
          </div>
          {!vazio && <div className="ds-seg dp-periodo" role="group" aria-label="Período do desempenho" title="Sequência, retenção e calendário contam sempre o total.">
            {PERIODOS.map(([p, r]) => <button key={p} type="button" aria-pressed={periodo === p} onClick={() => definirPeriodo(p)}>{r}</button>)}
          </div>}
        </header>
        <div className="dp-topo__painel">
          <div className="dp-topo__mensagem">
            <Mensagem respondidas={historico.size} pct={pctDe(todos.filter((e) => e.correta).length, todos.filter((e) => e.correta !== null).length)}
              contadas={todos.filter((e) => e.correta !== null).length} forte={temDestaques && forte.certas / forte.n >= 0.5 ? forte.nome : null} />
            {vazio ? <img className="dp-turma" src={telescopio} alt="" width={280} height={210} decoding="async" draggable={false} {...{fetchpriority:"high"}}/> : <>
              <dl className="dp-numeros" aria-live="polite">
                <div className="dp-numero dp-numero--acerto">
                  <dt>{periodo === "tudo" ? "Acerto geral" : "Acerto no período"}</dt>
                  <dd><b>{pct === null ? "–" : `${pct}%`}</b>{pct !== null && <Medidor valor={pct} rotulo={`${pct}% de acerto`} />}<small>{d.total ? `${n(d.certas)} certas em ${plural(d.total, "resposta", "respostas")}` : "Sem respostas corrigidas"}</small></dd>
                </div>
                <div className="dp-numero">
                  <dt>{periodo === "tudo" ? "Questões feitas" : "No período"}</dt>
                  <dd><b>{n(d.distintas)}</b><small>questões diferentes</small></dd>
                </div>
                <div className="dp-numero">
                  <dt>Sequência</dt>
                  <dd><b>{streak.atual}<i> {streak.atual === 1 ? "dia" : "dias"}</i></b><small>recorde de {plural(streak.recorde, "dia", "dias")}</small></dd>
                </div>
              </dl>
              <ul className="dp-atalhos">
                <li><a href="#/erros"><BookOpen size={15} /><span>Caderno de erros</span><b>{n(pendentes.length)}</b></a></li>
                <li><a href="#/favoritas"><span>Favoritas</span><b>{n(dados.favoritas.length)}</b></a></li>
                <li><a href="#/temas"><span>Temas que mais caem</span></a></li>
                <li><a href="#/conquistas"><Award size={15} /><span>Conquistas</span></a></li>
                <li><a href="#/ranking"><Trophy size={15} /><span>Ranking</span></a></li>
              </ul>
            </>}
          </div>
          <aside className="dp-agora" aria-labelledby="dp-agora-titulo">
            <header>
              {!vazio && <Personagem quem={festa ? "pepe" : fila.length ? "gigi" : "tata"} movimento={festa ? "festa" : fila.length ? "pensando" : "aceno"} tamanho={76} />}
              <div>
                <h2 id="dp-agora-titulo">{vazio ? "Vamos começar?" : "O que fazer agora"}</h2>
                {!vazio && <p>{festa ? "Meta de hoje alcançada. Se quiser seguir, esta é a ordem." : streak.emRisco ? "Responda hoje para manter a sequência." : `Faltam ${numero(META_STREAK_DIARIA - streak.hojeContagem)} para a meta de hoje.`}</p>}
              </div>
            </header>
            <ol className="dp-passos">
              {passos.slice(0, 4).map((p, i) => {
                const classe = "dp-botao dp-botao--pequeno" + (i ? "" : " dp-botao--principal");
                return <li className="dp-passo" key={p.titulo}>
                  <span className="dp-passo__n" aria-hidden="true">{i + 1}</span>
                  <div><strong>{p.titulo}</strong><span>{p.texto}</span>{p.extra}</div>
                  {typeof p.acao === "string" ? <a className={classe} href={p.acao} aria-label={`${p.rotulo}: ${p.titulo}`}>{p.rotulo}</a>
                    : <button type="button" className={classe} onClick={p.acao} aria-label={`${p.rotulo}: ${p.titulo}`}>{p.rotulo}</button>}
                </li>;
              })}
            </ol>
            <a className="dp-agora__montar" href="#/treinar"><ListFilter size={16} /> Montar um treino do seu jeito</a>
          </aside>
        </div>
      </section>

      {vazio ? <Vazio /> : !corpo ? <div className="dp-espera" aria-hidden="true" /> :
        <Corpo {...{ questoes, dados, d, eventos, todos, historico, linhas, indicados, mapa, streak, tentativas, hoje, agora, pessoal, comecar }} />}
      <footer className="dp-fim">
        <p className="dp-legenda">Seu histórico fica neste navegador e, quando você entra, na sua conta. Os dias seguem o horário de Brasília.</p>
        {pessoal && d.distintas > 0 && <button type="button" className="dp-botao dp-botao--pequeno dp-csv" onClick={() =>
          baixarCsv("ped-desempenho-" + hoje + ".csv", csvDesempenho(tentativas, mapa, limite))}><Download size={15} /> Baixar {periodo === "tudo" ? "tudo" : "o período"} em CSV</button>}
      </footer>
    </article>
  );
}

type Passo = { titulo: string; texto: string; rotulo: string; acao: (() => void) | string; extra?: ReactNode };

/** Tudo o que vem depois do topo, com as contas que só ele usa. */
function Corpo({ questoes, d, eventos, todos, historico, linhas, indicados, mapa, streak, tentativas, hoje, agora, pessoal, comecar }: Pick<PainelProps, "questoes" | "dados"> & {
  d: D; eventos: Evento[]; todos: Evento[]; historico: Map<string, Evento[]>; linhas: ReturnType<typeof linhasAssuntos>; indicados: ResumoIndicado[];
  mapa: Map<string, Questao>; streak: ReturnType<typeof calcularStreak>; tentativas: Tentativa[]; hoje: string; agora: number; pessoal: boolean;
  comecar: (ids: string[], maximo?: number) => void;
}) {
  const banco = usarBancoReal(pessoal);
  const medias = useMemo(() => pessoal && banco ? mediasPorArea(questoes, banco) : new Map<string, number | null>(), [questoes, banco, pessoal]);
  const chaveMeta = "ped:ritmo:semana:" + chaveDados;
  const plano = useMemo(lerPlano, []);
  const retencao = useMemo(() => contarRetencao(historico), [historico]);
  const certeza = useMemo(() => errosComCerteza(historico), [historico]);
  const [vistos, verCerteza] = useState(lerVistos);
  const novasDeCerteza = certeza.filter((id) => (historico.get(id)?.at(-1)?.em ?? 0) > (vistos[id] ?? 0)).length;
  const porConfianca = useMemo(() => acertoPorConfianca(eventos), [eventos]);
  const temConfianca = porConfianca.seguro.total + porConfianca.duvida.total + porConfianca.chute.total > 0;
  const diasCalendario = useMemo(() => calendario(todos, 364, agora), [todos, agora]);
  const provas = useMemo(() => porProva(questoes, eventos, todos), [questoes, eventos, todos]);
  const ritmo = useMemo(() => constancia(todos, META_STREAK_DIARIA, plano.folgas, agora), [todos, plano, agora]);
  const sessoes = useMemo(() => rodadas().filter((r) => r.ids.some((id) => mapa.has(id))), [mapa]);
  const resumoPorTema = useMemo(() => {
    const m = new Map<string, Resumo>();
    for (const l of linhas.temas) { const livro = livros.find((x) => mesmaArea(x.area, l.tema)); if (livro) m.set(l.tema, livro); }
    return m;
  }, [linhas]);

  /** Dez questões de uma área ou assunto: primeiro os erros em aberto, depois as inéditas, depois as demais. */
  const treinar = (l: LinhaAssunto) => {
    const aberto = new Set(l.pendentes);
    const ordem = (id: string) => (aberto.has(id) ? 0 : historico.has(id) ? 2 : 1);
    comecar([...l.ids].sort((a, b) => ordem(a) - ordem(b)), 10);
  };
  const treinarTema = (tema: string) => { const l = linhas.temas.find((t) => t.tema === tema); if (l) treinar(l); };
  const faltam = plano.dataProva ? diasEntre(hoje, plano.dataProva) : -1;

  return <>
    <Secao id="ritmo" rotulo="Ritmo e metas" Icone={CalendarDays} titulo="Seu estudo está em dia?"
      acao={<a className="dp-botao dp-botao--pequeno" href="#/cronograma"><CalendarDays size={16} /> {faltam > 0 ? `${plural(faltam, "dia", "dias")} até a prova` : faltam === 0 ? "Hoje é o dia da prova" : "Abrir o cronograma"}</a>}>
      <div className="rc__grade">
        <div className="rc__bloco">
          <span className="rc__rotulo">Meta de hoje</span>
          <span className="rc__valor">{n(streak.hojeContagem)} <small>de {META_STREAK_DIARIA} respostas</small></span>
          <Medidor valor={(100 * Math.min(streak.hojeContagem, META_STREAK_DIARIA)) / META_STREAK_DIARIA} />
        </div>
        {pessoal && <MetaSemanal key={chaveMeta} chave={chaveMeta} tentativas={tentativas} hoje={hoje} />}
        <div className="rc__bloco">
          <span className="rc__rotulo">Constância · 14 dias</span>
          <span className="rc__valor">{ritmo.aderencia === null ? "–" : `${ritmo.aderencia}%`} <small>dos dias cumpridos</small></span>
          <span className="rc__dias" role="img" aria-label={`${ritmo.cumpridos} de ${ritmo.validos} dias com a meta cumprida nas duas últimas semanas`}>
            {ritmo.ultimos.map((x) => <i key={x.chave} className={`rc__dia rc__dia--${x.estado}` + (x.hoje ? " rc__dia--hoje" : "")} title={`${x.chave.slice(8)}/${x.chave.slice(5, 7)}: ${plural(x.n, "resposta", "respostas")}${x.estado === "folga" ? " (folga)" : ""}`} />)}
          </span>
          <span className="rc__nota">cheio: meta cumprida · claro: parte dela{plano.folgas.length ? " · riscado: folga" : ""}</span>
        </div>
        <div className="rc__bloco">
          <span className="rc__rotulo">Ritmo · 4 semanas</span>
          <span className="rc__valor">{d.dias28 ? n(Math.round(d.respostas28 / d.dias28)) : 0} <small>por dia de estudo</small></span>
          <span className="rc__nota">{plural(d.respostas28, "resposta", "respostas")} em {plural(d.dias28, "dia", "dias")}</span>
        </div>
      </div>
    </Secao>

    <Secao id="areas" rotulo="Áreas e assuntos" Icone={Mapa} titulo="Onde estudar?">
      <Assuntos medias={medias} temas={linhas.temas} assuntos={linhas.assuntos} resumos={resumoPorTema} treinar={treinar} refazer={(ids) => comecar(ids)} />
      <Provas provas={provas} comecar={(ids) => comecar(ids, 10)} historico={historico} />
    </Secao>

    <Secao id="evolucao" rotulo="Evolução" Icone={ChartSpline} titulo="Estou melhorando?">
      <div className="dp-par dp-par--largo">
        <Evolucao eventos={eventos} agora={agora} />
        <Numeros d={d} />
      </div>
    </Secao>

    <Secao id="erros" rotulo="Erros e retenção" Icone={Target} titulo="O que eu realmente fixei?">
      <div className="dp-par">
        <Retencao conta={retencao.conta} erradas={retencao.erradas} onRevisar={(estado: EstadoRetencao) => comecar(retencao.ids[estado])} />
        {temConfianca && <ErrosComCerteza ids={certeza} novas={novasDeCerteza} onVistos={() => verCerteza(marcarVistos(historico, certeza))} porConfianca={porConfianca} onRevisar={() => comecar(certeza)} />}
      </div>
      <ResumosIndicados lista={indicados} />
    </Secao>

    <Secao id="calendario" rotulo="Calendário" Icone={CalendarDays} titulo="Quanto e quando eu estudei?">
      <Calendario dias={diasCalendario} eventos={todos} sessoes={sessoes} treinarTema={treinarTema} />
      <div className="dp-par">
        <DiaSemana d={d} />
        <Sessoes sessoes={sessoes} eventos={todos} />
      </div>
    </Secao>
  </>;
}

/** Cabeça de seção: rótulo, a pergunta que ela responde e, se houver, uma ação. */
function Secao({ id, rotulo, Icone, titulo, acao, children }: { id: string; rotulo: string; Icone: LucideIcon; titulo: string; acao?: ReactNode; children: ReactNode }) {
  return (
    <section className="dp-secao" id={`dp-${id}`} aria-labelledby={`dp-${id}-titulo`}>
      <header className="dp-secao__cabeca">
        <div><p className="dp-rotulo"><Icone size={14} /> {rotulo}</p>
          <h2 id={`dp-${id}-titulo`}>{titulo}</h2></div>
        {acao}
      </header>
      {children}
    </section>
  );
}

/** A mensagem do topo, com os números em destaque: dado real, sem número desanimador. */
function Mensagem({ respondidas, pct, contadas, forte }: { respondidas: number; pct: number | null; contadas: number; forte: string | null }) {
  if (!respondidas) return <p className="dp-mensagem">Aqui fica o retrato do seu estudo para o <b>TEP</b>: acerto por área, evolução, erros que já viraram acerto e o calendário do ano. Ele começa a aparecer com a <b>primeira resposta</b>.</p>;
  if (respondidas < 10) return <p className="dp-mensagem">Você está nos <b>primeiros passos</b>. Cada resposta entra aqui e vai mostrando o que vale estudar a seguir.</p>;
  const tom = pct === null || contadas < 30 ? <>, e o retrato fica mais nítido a cada sessão.</>
    : pct >= 80 ? <>. Você já domina boa parte do que respondeu.</>
      : pct >= 60 ? <>. Algumas revisões e o seu acerto sobe mais.</>
        : pct >= 50 ? <>. É a fase em que mais dá para crescer.</>
          : <>. Cada uma já ensinou alguma coisa.</>;
  return (
    <p className="dp-mensagem">
      São <b>{n(respondidas)} questões</b> feitas até aqui{tom}
      {forte && <> Seu terreno mais firme é <b>{forte}</b>.</>}
    </p>
  );
}

type D = ReturnType<typeof numeros>;

/** Os números de estudo e o tempo, numa lista só ao lado do gráfico. */
function Numeros({ d }: { d: D }) {
  const primeira = pctDe(d.primeiras.certas, d.primeiras.total), revisao = pctDe(d.repetidas.certas, d.repetidas.total);
  const visto = pctDe(d.vistas, d.acervo) ?? 0, t = d.tempo;
  // Por questão a conta é em segundos: "48 s", "1 min 12 s".
  const seg = (v: number | null) => { if (v === null) return "–"; const s = Math.round(v); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ""}`; };
  const linhas: Array<[string, string, string]> = [
    ["Acerto na 1ª tentativa", primeira === null ? "–" : `${primeira}%`, "o que mais se parece com a prova"],
    ["Acerto nas revisões", revisao === null ? "–" : `${revisao}%`, revisao !== null && primeira !== null ? `${revisao >= primeira ? "+" : "−"}${Math.abs(revisao - primeira)} pontos sobre a 1ª vez` : "sem revisões ainda"],
    ["Erros recuperados", d.comErro ? `${pctDe(d.recuperadas, d.comErro)}%` : "–", d.comErro ? `${n(d.recuperadas)} de ${plural(d.comErro, "questão errada", "questões erradas")}` : "nenhum erro registrado"],
    ["Questão nova após um erro", d.novasAposErro.total ? `${n(d.novasAposErro.certas)} de ${n(d.novasAposErro.total)}` : "–", "acertos na inédita seguinte do mesmo assunto"],
    ["Acervo visto", `${visto}%`, plural(d.vistas, "questão vista", "questões vistas")],
    ...(t.media === null ? [] : [
      ["Tempo por questão", seg(t.media), `${seg(t.certas)} nas certas, ${seg(t.erradas)} nas erradas`],
      ...(t.simulado === null ? [] : [["Tempo no simulado", seg(t.simulado), `no treino, ${seg(t.treino)}`]]),
      ["Tempo de estudo", tempo(t.total), "respostas cronometradas no período"],
    ] as Array<[string, string, string]>),
  ];
  return (
    <section className="ds-cartao" aria-labelledby="ds-numeros-titulo">
      <div className="ds-cartao__cabeca"><h3 id="ds-numeros-titulo">Seus números</h3></div>
      <dl className="ds-numeros">{linhas.map(([nome, valor, nota]) => <div key={nome}><dt>{nome}<small>{nota}</small></dt><dd>{valor}</dd></div>)}</dl>
    </section>
  );
}

/** Resultado por caderno de prova: acerto no período e quanto do caderno já foi visto. */
function Provas({ provas, comecar, historico }: { provas: ReturnType<typeof porProva>; comecar: (ids: string[]) => void; historico: Map<string, Evento[]> }) {
  const [todas, mostrar] = useState(false);
  if (!provas.length) return null;
  const lista = todas ? provas : provas.slice(0, 4);
  return (
    <section className="ds-cartao" aria-labelledby="ds-provas-titulo">
      <div className="ds-cartao__cabeca">
        <h3 id="ds-provas-titulo">Por prova e por ano</h3>
        <p>Os cadernos em que você respondeu no período. A barra mostra quanto de cada um você já viu.</p>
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
            <div className="ds-prova__pe"><small>{visto}% visto</small>
                        {novas.length > 0 && <button type="button" className="dp-botao dp-botao--pequeno" onClick={() => comecar(novas)} aria-label={`Continuar ${p.nome} com questões inéditas`}>Continuar <ArrowRight size={14} /></button>}</div>
          </li>;
        })}
      </ul>
      {provas.length > 4 && <button type="button" className="dp-botao dp-botao--pequeno ds-mais" aria-expanded={todas} onClick={() => mostrar(!todas)}>{todas ? "Mostrar menos" : `Mostrar os ${provas.length} cadernos`}</button>}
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
        <p>A altura é quanto você responde; embaixo, o acerto do dia.</p>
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
  const lista = useMemo(() => sessoes.slice(0, 5).map((r) => {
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
    [ChartSpline, "Evolução", "O acerto de primeira vez e o das revisões, semana a semana."],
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
        <p>Dez questões já bastam para as primeiras áreas aparecerem.</p>
      </header>
      <ul className="dp-previa">
        {itens.map(([Icone, titulo, texto]) => <li key={titulo}><span aria-hidden="true"><Icone size={20} /></span><strong>{titulo}</strong><p>{texto}</p></li>)}
      </ul>
    </section>
  );
}
