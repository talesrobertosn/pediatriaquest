import {equivalencias} from "../equivalencias";
import {estimada} from "../chaves";
/*
 * Cálculos da página de Desempenho, portados do Orto Questões (src/dados/desempenho.ts) para os dados do Ped.
 * Sem React, para testar (calculos.test.ts). Definições, as mesmas em toda a página:
 * - Primeira vez: a resposta mais antiga de uma questão. O Ped guarda o histórico inteiro, então ela sempre existe.
 * - Revisão: qualquer resposta depois da primeira.
 * - Retenção, para cada questão já errada: erro novo (a última resposta é erro e nunca acertou depois de errar),
 *   recuperada (acertou depois do erro, há menos de 7 dias), consolidada (acertou 7 dias ou mais depois do último
 *   erro), reincidente (errou de novo depois de já ter acertado a questão que tinha errado).
 * - Os dias são os de Brasília (src/util/dia.ts), como no resto do site.
 */
import type { Modo, Questao, Tentativa } from "../tipos";
import { chaveDoDia, diaDaSemana, inicioDaChave, somarDias } from "../../util/dia";

export type Confianca = "seguro" | "duvida" | "chute";
export interface Evento {
  id: string; em: number; correta: boolean | null;
  /** No treino, sem marcar vale certeza (como no Orto). No simulado ninguém pergunta: fica nulo. */
  confianca: Confianca | null;
  /** Primeira resposta da questão em todo o histórico. */
  primeira: boolean;
  /** Primeira questão nova e pontuada do assunto depois de um erro anterior. */
  novaAposErro?: boolean;
  tema: string; assunto: string; prova: string; segundos: number; modo: Modo;
}

export const DIA = 86_400_000;
export const DIAS_CONSOLIDAR = 7;
/** Abaixo disso, a porcentagem aparece como "poucos dados". */
export const MINIMO_LEITURA = 10;
/** Quanto o acerto geral "puxa" um tema com poucas respostas (respostas fictícias somadas). */
const ENCOLHER = 6;
/** Referência de estudo usada só para ordenar prioridades: quanto falta para 80% no tema. Não é nota de corte. */
export const META_TEMA = 0.8;
export const SEM_TEMA = "Sem classificação";

/** Todas as respostas (em ordem de data) com tema, assunto e a marca de primeira vez. */
/** Sem marcar, no treino, vale certeza (como no Orto). No simulado a confiança não é perguntada. */
export const confiancaDa = (t: Pick<Tentativa, "confianca" | "modo">): Confianca | null => t.confianca ?? (t.modo === "treino" ? "seguro" : null);

export function eventosDe(tentativas: Tentativa[], questoes: Map<string, Questao>): Evento[] {
  const vistos = new Set<string>();
  const grupos=equivalencias(questoes.values());
  const estudadas=new Set<string>();
  const pendencias=new Map<string,number>();
  const lista: Evento[] = [];
  for (const t of [...tentativas].sort((a, b) => a.data - b.data)) {
    const q = questoes.get(t.id);
    if (!q) continue;
    const correta=estimada(q)?null:t.certa;
    const identidade=grupos.get(q.id)??q.id;
    const assunto=JSON.stringify([q.tema,q.subtema]);
    const elegivel=correta!==null&&q.prova.tipo!=="discursiva"&&!!q.tema&&!!q.subtema&&
      q.tema!==SEM_TEMA&&q.subtema!=="Sem subtema"&&q.subtema!=="Outros"&&q.tema!=="Outros temas";
    // A repetição da mesma questão não encerra a espera por uma pergunta diferente.
    const novaAposErro=elegivel&&!estudadas.has(identidade)&&(pendencias.get(assunto)??Infinity)<t.data;
    if(novaAposErro)pendencias.delete(assunto);
    if(elegivel&&correta===false&&!pendencias.has(assunto))pendencias.set(assunto,t.data);
    estudadas.add(identidade);
    lista.push({
      id: t.id, em: t.data, correta, novaAposErro, confianca: confiancaDa(t), primeira: !vistos.has(t.id),
      tema: q.tema || SEM_TEMA, assunto: q.subtema || "Sem subtema", prova: q.prova.id,
      segundos: Number.isFinite(t.segundos) ? Math.max(0, t.segundos) : 0, modo: t.modo,
    });
    vistos.add(t.id);
  }
  return lista;
}

export function porQuestao(eventos: Evento[]) {
  const mapa = new Map<string, Evento[]>();
  for (const e of eventos) { const l = mapa.get(e.id); if (l) l.push(e); else mapa.set(e.id, [e]); }
  return mapa;
}

/** Intervalo de Wilson (95%) de certas em n, em 0–1. Com poucas respostas, a faixa é larga. */
export function intervalo(certas: number, n: number, z = 1.96): [number, number] {
  if (!n) return [0, 1];
  const p = certas / n, z2 = z * z;
  const centro = (p + z2 / (2 * n)) / (1 + z2 / n);
  const meia = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  return [Math.max(0, centro - meia), Math.min(1, centro + meia)];
}

/* ───────────── Evolução ───────────── */

export type Escala = "dia" | "semana" | "mes";
export interface Balde { chave: string; inicio: number; fim: number; novas: { n: number; certas: number }; revisoes: { n: number; certas: number } }

/** Chave do primeiro dia do período (dia, semana que começa na segunda, ou mês) em que cai a data. */
export function inicioDe(dia: string, escala: Escala): string {
  if (escala === "mes") return dia.slice(0, 8) + "01";
  if (escala === "semana") return somarDias(dia, -((diaDaSemana(dia) + 6) % 7));
  return dia;
}
function proximo(chave: string, escala: Escala, passos = 1): string {
  if (escala !== "mes") return somarDias(chave, (escala === "semana" ? 7 : 1) * passos);
  const meses = Number(chave.slice(0, 4)) * 12 + Number(chave.slice(5, 7)) - 1 + passos;
  return Math.floor(meses / 12) + "-" + String(meses % 12 + 1).padStart(2, "0") + "-01";
}

/** Os últimos `quantos` períodos (o atual incluído), com novas e revisões separadas. */
export function serieEvolucao(eventos: Evento[], escala: Escala, quantos: number, agora = Date.now()): Balde[] {
  const atual = inicioDe(chaveDoDia(agora), escala);
  const baldes: Balde[] = [];
  for (let i = quantos - 1; i >= 0; i--) {
    const chave = proximo(atual, escala, -i);
    baldes.push({ chave, inicio: inicioDaChave(chave), fim: inicioDaChave(proximo(chave, escala)), novas: { n: 0, certas: 0 }, revisoes: { n: 0, certas: 0 } });
  }
  const primeiro = baldes[0]?.inicio ?? 0;
  for (const e of eventos) {
    if (e.correta === null || e.em < primeiro) continue;
    const b = baldes.find((x) => e.em >= x.inicio && e.em < x.fim);
    if (!b) continue;
    const alvo = e.primeira ? b.novas : b.revisoes;
    alvo.n++; if (e.correta) alvo.certas++;
  }
  return baldes;
}

/** Acerto de primeira e quantidade num intervalo de tempo. */
export function resumoJanela(eventos: Evento[], de: number, ate: number) {
  let n = 0, certas = 0, novas = 0, revisoes = 0;
  for (const e of eventos) {
    if (e.em < de || e.em >= ate || e.correta === null) continue;
    if (e.primeira) { novas++; n++; if (e.correta) certas++; } else revisoes++;
  }
  return { n, certas, acerto: n ? certas / n : null, novas, revisoes };
}

/** Este período contra o anterior, de mesmo tamanho (7, 28 ou 90 dias). */
export function compararPeriodos(eventos: Evento[], dias: number, agora = Date.now()) {
  const atual = resumoJanela(eventos, agora - dias * DIA, agora + 1);
  const anterior = resumoJanela(eventos, agora - 2 * dias * DIA, agora - dias * DIA);
  const diferenca = atual.acerto !== null && anterior.acerto !== null && atual.n >= MINIMO_LEITURA && anterior.n >= MINIMO_LEITURA
    ? Math.round((atual.acerto - anterior.acerto) * 100) : null;
  return { atual, anterior, diferenca };
}

/* ───────────── Retenção ───────────── */

export type EstadoRetencao = "nunca_errou" | "erro_novo" | "recuperada" | "consolidada" | "reincidente";

export function estadoRetencao(tentativas: Pick<Evento, "em" | "correta">[]): EstadoRetencao {
  const ts = tentativas.filter((t) => t.correta !== null);
  const primeiroErro = ts.findIndex((t) => t.correta === false);
  if (primeiroErro < 0) return "nunca_errou";
  const depois = ts.slice(primeiroErro);
  const ultima = depois[depois.length - 1];
  const recuperouAntes = depois.some((t, i) => t.correta && depois.slice(0, i).some((x) => x.correta === false));
  if (ultima.correta === false) return recuperouAntes ? "reincidente" : "erro_novo";
  const ultimoErro = [...depois].reverse().find((t) => t.correta === false)!;
  return depois.some((t) => t.correta && t.em - ultimoErro.em >= DIAS_CONSOLIDAR * DIA) ? "consolidada" : "recuperada";
}

export function contarRetencao(questoes: Map<string, Evento[]>) {
  const conta: Record<EstadoRetencao, number> = { nunca_errou: 0, erro_novo: 0, recuperada: 0, consolidada: 0, reincidente: 0 };
  const ids: Record<EstadoRetencao, string[]> = { nunca_errou: [], erro_novo: [], recuperada: [], consolidada: [], reincidente: [] };
  for (const [id, ts] of questoes) { const e = estadoRetencao(ts); conta[e]++; ids[e].push(id); }
  return { conta, ids, erradas: conta.erro_novo + conta.recuperada + conta.consolidada + conta.reincidente };
}

const ultimaCorrigida = (ts: Evento[]) => [...ts].reverse().find((t) => t.correta !== null);

/** Questões cuja última resposta corrigida foi erro marcado com certeza, das mais recentes para as mais antigas. */
export function errosComCerteza(questoes: Map<string, Evento[]>): string[] {
  const lista: Array<[string, number]> = [];
  for (const [id, ts] of questoes) {
    const u = ultimaCorrigida(ts);
    if (u && u.correta === false && u.confianca === "seguro") lista.push([id, u.em]);
  }
  return lista.sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

/** Questões com erro em aberto (a última resposta corrigida é erro). */
export function errosPendentes(questoes: Map<string, Evento[]>): string[] {
  return [...questoes].filter(([, ts]) => ultimaCorrigida(ts)?.correta === false).map(([id]) => id);
}

/** Questões cuja última resposta foi marcada como dúvida ou chute. */
export function incertas(questoes: Map<string, Evento[]>): string[] {
  return [...questoes].filter(([, ts]) => { const c = ts[ts.length - 1].confianca; return c === "duvida" || c === "chute"; }).map(([id]) => id);
}

export function acertoPorConfianca(eventos: Evento[]) {
  const g = { seguro: { certas: 0, total: 0 }, duvida: { certas: 0, total: 0 }, chute: { certas: 0, total: 0 } };
  for (const e of eventos) {
    if (e.correta === null || !e.confianca) continue;
    g[e.confianca].total++; if (e.correta) g[e.confianca].certas++;
  }
  return g;
}

/* ───────────── Áreas, assuntos e prioridades ───────────── */

export interface LinhaAssunto {
  chave: string; tema: string; nome: string;
  /** Questões objetivas do TEP no acervo com esta área (ou este assunto). */
  incidencia: number;
  respondidas: number; noAcervo: number; certas: number; n: number;
  /** Acerto nos últimos 30 dias menos o de antes (em pontos), quando os dois têm respostas suficientes. */
  tendencia: number | null;
  pendentes: string[]; ids: string[]; prioridade: number;
}

const doTep = (q: Questao) => q.prova.tipo === "objetiva" && q.prova.id.startsWith("tep-");

/**
 * Uma linha por área e uma por assunto. O acerto é o de primeira vez no período; "visto" e "erros a refazer" contam o
 * histórico inteiro. Prioridade = quanto a área aparece nas objetivas do TEP do acervo × o quanto falta para 80%,
 * puxado para a média quando há poucas respostas. Questões sem classificação não entram na prioridade.
 */
export function linhasAssuntos(questoes: Questao[], todos: Evento[], periodo: Evento[], agora = Date.now()) {
  const temas = new Map<string, LinhaAssunto>(), assuntos = new Map<string, LinhaAssunto>();
  const nova = (chave: string, tema: string, nome: string): LinhaAssunto =>
    ({ chave, tema, nome, incidencia: 0, respondidas: 0, noAcervo: 0, certas: 0, n: 0, tendencia: null, pendentes: [], ids: [], prioridade: 0 });
  const linhas = (tema: string, assunto: string) => {
    const k = tema + "\n" + assunto;
    if (!temas.has(tema)) temas.set(tema, nova(tema, tema, tema));
    if (!assuntos.has(k)) assuntos.set(k, nova(k, tema, assunto));
    return [temas.get(tema)!, assuntos.get(k)!];
  };
  const classificada = (tema: string) => tema !== SEM_TEMA;
  for (const q of questoes) {
    for (const l of linhas(q.tema || SEM_TEMA, q.subtema || "Sem subtema")) {
      l.noAcervo++; l.ids.push(q.id);
      if (doTep(q) && classificada(l.tema)) l.incidencia++;
    }
  }
  const historico = porQuestao(todos);
  const pend = new Set(errosPendentes(historico));
  for (const [id, ts] of historico) for (const l of linhas(ts[0].tema, ts[0].assunto)) { l.respondidas++; if (pend.has(id)) l.pendentes.push(id); }
  const corte = agora - 30 * DIA;
  const recente = new Map<string, { n: number; c: number }>(), antigo = new Map<string, { n: number; c: number }>();
  for (const e of periodo) {
    if (!e.primeira || e.correta === null) continue;
    for (const l of linhas(e.tema, e.assunto)) {
      l.n++; if (e.correta) l.certas++;
      const alvo = e.em >= corte ? recente : antigo;
      const x = alvo.get(l.chave) ?? { n: 0, c: 0 }; x.n++; if (e.correta) x.c++; alvo.set(l.chave, x);
    }
  }
  const total = [...temas.values()].reduce((t, l) => ({ n: t.n + l.n, c: t.c + l.certas }), { n: 0, c: 0 });
  const media = total.n ? total.c / total.n : 0.6;
  const fechar = (l: LinhaAssunto, max: number) => {
    const r = recente.get(l.chave), a = antigo.get(l.chave);
    l.tendencia = r && a && r.n >= 5 && a.n >= 5 ? Math.round((r.c / r.n - a.c / a.n) * 100) : null;
    const p = (l.certas + ENCOLHER * media) / (l.n + ENCOLHER);
    l.prioridade = Math.round((l.incidencia / max) * Math.max(0, META_TEMA - p) * 1000) / 10;
    return l;
  };
  const maior = (m: Map<string, LinhaAssunto>) => Math.max(1, ...[...m.values()].map((l) => l.incidencia));
  const maxT = maior(temas), maxA = maior(assuntos);
  return { temas: [...temas.values()].map((l) => fechar(l, maxT)), assuntos: [...assuntos.values()].map((l) => fechar(l, maxA)) };
}

/** Seleciona um assunto já tentado com erro no período e questões do TEP ainda não vistas.
 * A prioridade segue a tabela de assuntos. A amostra descreve as mesmas primeiras tentativas.
 */
export function proximoAssunto(assuntos:LinhaAssunto[],mapa:Map<string,Questao>,historico:Map<string,Evento[]>){
  const candidatos=assuntos.filter(l=>l.prioridade>0&&l.n>l.certas&&l.tema!==SEM_TEMA&&
    l.tema!=="Outros temas"&&l.nome!=="Outros"&&l.nome!=="Sem subtema"&&l.nome!==SEM_TEMA);
  candidatos.sort((a,b)=>b.prioridade-a.prioridade||b.incidencia-a.incidencia||a.chave.localeCompare(b.chave,"pt-BR"));
  for(const linha of candidatos){
    const novas:Questao[]=[];
    for(const id of linha.ids){
      const q=mapa.get(id);
      if(q&&doTep(q)&&!historico.has(id)&&q.gabarito&&!estimada(q))novas.push(q);
    }
    if(!novas.length)continue;
    novas.sort((a,b)=>b.prova.ano-a.prova.ano||a.numero-b.numero);
    return {linha,questoes:novas.slice(0,5)};
  }
  return null;
}

/* ───────────── Calendário ───────────── */

export interface DiaCalendario { chave: string; inicio: number; n: number; certas: number; corrigidas: number; novas: number; revisoes: number; segundos: number }

/** Os últimos `dias` dias (hoje incluído), com respostas, acertos, novas e revisões. */
export function calendario(eventos: Evento[], dias = 364, agora = Date.now()): DiaCalendario[] {
  const hoje = chaveDoDia(agora);
  const mapa = new Map<string, DiaCalendario>();
  const lista: DiaCalendario[] = [];
  for (let i = dias - 1; i >= 0; i--) {
    const chave = somarDias(hoje, -i);
    const x = { chave, inicio: inicioDaChave(chave), n: 0, certas: 0, corrigidas: 0, novas: 0, revisoes: 0, segundos: 0 };
    mapa.set(chave, x); lista.push(x);
  }
  const de = lista[0]?.inicio ?? 0;
  for (const e of eventos) {
    if (e.em < de) continue;
    const x = mapa.get(chaveDoDia(e.em)); if (!x) continue;
    x.n++; x.segundos += e.segundos;
    if (e.correta !== null) { x.corrigidas++; if (e.correta) x.certas++; }
    if (e.primeira) x.novas++; else x.revisoes++;
  }
  return lista;
}

/** Nível de 0 a 4 da intensidade do dia, pelos quartis dos dias com estudo. */
export function niveisCalendario(dias: DiaCalendario[]): (n: number) => 0 | 1 | 2 | 3 | 4 {
  const ativos = dias.map((d) => d.n).filter((n) => n > 0).sort((a, b) => a - b);
  const q = (f: number) => ativos[Math.min(ativos.length - 1, Math.floor(f * ativos.length))] ?? 1;
  const [a, b, c] = [q(0.25), q(0.5), q(0.75)];
  return (n) => (n <= 0 ? 0 : n <= a ? 1 : n <= b ? 2 : n <= c ? 3 : 4);
}

/* ───────────── Números de estudo ───────────── */

const soma = (lista: Evento[]) => { const c = lista.filter((e) => e.correta !== null); return { total: c.length, certas: c.filter((e) => e.correta).length }; };

/** Primeira vez contra revisão, erros recuperados, acervo visto, ritmo, dia da semana e tempo por resposta. */
export function numeros(periodo: Evento[], todos: Evento[], acervo: number, agora = Date.now()) {
  const contadas = periodo.filter((e) => e.correta !== null);
  const historico = porQuestao(todos);
  let comErro = 0, recuperadas = 0;
  for (const ts of historico.values()) {
    const i = ts.findIndex((t) => t.correta === false);
    if (i >= 0) { comErro++; if (ts.slice(i + 1).some((t) => t.correta === true)) recuperadas++; }
  }
  const porDia = Array.from({ length: 7 }, () => ({ total: 0, certas: 0 }));
  for (const e of contadas) { const g = porDia[diaDaSemana(e.em)]; g.total++; if (e.correta) g.certas++; }
  const inicio28 = inicioDaChave(somarDias(chaveDoDia(agora), -27));
  const ultimas = todos.filter((e) => e.em >= inicio28);
  const cronometradas = periodo.filter((e) => e.segundos > 0);
  const media = (l: Evento[]) => (l.length ? l.reduce((s, e) => s + e.segundos, 0) / l.length : null);
  return {
    total: contadas.length, certas: contadas.filter((e) => e.correta).length, respostas: periodo.length,
    distintas: new Set(periodo.map((e) => e.id)).size,
    primeiras: soma(periodo.filter((e) => e.primeira)), repetidas: soma(periodo.filter((e) => !e.primeira)),
    novasAposErro:soma(contadas.filter(e=>e.novaAposErro)),
    comErro, recuperadas, vistas: historico.size, acervo, porDia,
    dias28: new Set(ultimas.map((e) => chaveDoDia(e.em))).size, respostas28: ultimas.length,
    tempo: {
      total: periodo.reduce((s, e) => s + e.segundos, 0), media: media(cronometradas),
      certas: media(cronometradas.filter((e) => e.correta === true)), erradas: media(cronometradas.filter((e) => e.correta === false)),
      treino: media(cronometradas.filter((e) => e.modo === "treino")), simulado: media(cronometradas.filter((e) => e.modo === "simulado")),
    },
  };
}

/** Resultado por caderno de prova: respostas e acerto no período, e quanto do caderno já foi visto no histórico. */
export function porProva(questoes: Questao[], periodo: Evento[], todos: Evento[]) {
  const provaveis = new Set(questoes.filter(q=>!q.gabarito&&q.provavel).map(q=>q.id));
  const vistas = new Map<string, Set<string>>();
  for (const e of todos) { const s = vistas.get(e.prova) ?? new Set(); s.add(e.id); vistas.set(e.prova, s); }
  const provas = new Map<string, { id: string; nome: string; ano: number; tipo: string; total: number; ids: string[] }>();
  for (const q of questoes) {
    const p = provas.get(q.prova.id) ?? { id: q.prova.id, nome: q.prova.nome, ano: q.prova.ano, tipo: q.prova.tipo, total: 0, ids: [] };
    p.total++; p.ids.push(q.id); provas.set(q.prova.id, p);
  }
  const porCaderno = new Map<string, Evento[]>();
  for (const e of periodo) { const l = porCaderno.get(e.prova); if (l) l.push(e); else porCaderno.set(e.prova, [e]); }
  return [...provas.values()].filter((p) => porCaderno.has(p.id)).map((p) => {
    const ev = porCaderno.get(p.id)!;
    return { ...p, provavel:ev.some(e=>provaveis.has(e.id)), vistas: vistas.get(p.id)?.size ?? 0, respostas: ev.length, ...soma(ev) };
  }).sort((a, b) => b.ano - a.ano || b.respostas - a.respostas);
}

/* ───────────── Constância ───────────── */

export type EstadoDia = "cumprido" | "parcial" | "vazio" | "folga";

/** Os últimos 14 dias contra a meta diária de respostas. Dia de folga sem estudo não conta contra. */
export function constancia(eventos: Evento[], meta: number, folgas: number[], agora = Date.now()) {
  const hoje = chaveDoDia(agora);
  const de = inicioDaChave(somarDias(hoje, -13));
  const conta = new Map<string, number>();
  for (const e of eventos) if (e.em >= de) { const k = chaveDoDia(e.em); conta.set(k, (conta.get(k) ?? 0) + 1); }
  const ultimos = Array.from({ length: 14 }, (_, i) => {
    const chave = somarDias(hoje, i - 13), n = conta.get(chave) ?? 0;
    const estado: EstadoDia = n >= meta ? "cumprido" : n > 0 ? "parcial" : folgas.includes(diaDaSemana(chave)) ? "folga" : "vazio";
    return { chave, n, estado, hoje: chave === hoje };
  });
  // Hoje só entra na conta depois de cumprido: o dia ainda não acabou.
  const validos = ultimos.filter((d) => d.estado !== "folga" && (!d.hoje || d.estado === "cumprido"));
  const cumpridos = validos.filter((d) => d.estado === "cumprido").length;
  return { ultimos, cumpridos, validos: validos.length, aderencia: validos.length ? Math.round((100 * cumpridos) / validos.length) : null };
}
