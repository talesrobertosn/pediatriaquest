import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Clock3 } from "lucide-react";
import { niveisCalendario, type DiaCalendario, type Evento } from "./calculos";
import type { Rodada } from "../historico";
import { diaDaSemana } from "../../util/dia";
import { tempo } from "./metricas";

/*
 * Calendário do ano (portado do Orto): 52 semanas em quadradinhos, a cor pela quantidade de respostas (quartis dos
 * seus próprios dias). Tocar num dia mostra as áreas estudadas, o acerto, novas e revisões e as sessões abertas.
 */

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const SEMANA = ["seg", "", "qua", "", "sex", "", ""];
const LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
/** "quarta-feira, 23 de dezembro", à mão: são 364 quadrados, e o formatador do navegador pesa no celular. */
const dataLonga = (chave: string) => `${DIAS[diaDaSemana(chave)]}, ${Number(chave.slice(8))} de ${LONGOS[Number(chave.slice(5, 7)) - 1]}`;

export function Calendario({ dias, eventos, sessoes, treinarTema }: { dias: DiaCalendario[]; eventos: Evento[]; sessoes: Rodada[]; treinarTema: (tema: string) => void }) {
  const nivel = useMemo(() => niveisCalendario(dias), [dias]);
  // No celular a grade rola de lado: começa mostrando as semanas mais recentes.
  const rolagem = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = rolagem.current; if (el) el.scrollLeft = el.scrollWidth; }, []);
  const hoje = dias[dias.length - 1];
  const [escolhido, definirEscolhido] = useState<string>(() => [...dias].reverse().find((d) => d.n > 0)?.chave ?? hoje.chave);
  // Colunas de segunda a domingo: o primeiro dia da grade é a segunda da semana mais antiga.
  const vazio = (diaDaSemana(dias[0].chave) + 6) % 7;
  const celulas: Array<DiaCalendario | null> = [...Array(vazio).fill(null), ...dias];
  const colunas = Math.ceil(celulas.length / 7);
  const rotulosMes: Array<{ col: number; nome: string }> = [];
  for (let c = 0; c < colunas; c++) {
    const d = celulas[c * 7] ?? celulas[c * 7 + 6];
    if (!d) continue;
    const nome = MESES[Number(d.chave.slice(5, 7)) - 1];
    if (!rotulosMes.length || nome !== rotulosMes[rotulosMes.length - 1].nome) rotulosMes.push({ col: c, nome });
  }
  const ativos = dias.filter((d) => d.n > 0);
  const total = ativos.reduce((t, d) => t + d.n, 0);
  const melhor = ativos.reduce<DiaCalendario | null>((m, d) => (!m || d.n > m.n ? d : m), null);

  const dia = dias.find((d) => d.chave === escolhido) ?? hoje;
  const doDia = useMemo(() => {
    const fim = dia.inicio + 86_400_000;
    const temas = new Map<string, { n: number; certas: number; corrigidas: number }>();
    for (const e of eventos) {
      if (e.em < dia.inicio || e.em >= fim) continue;
      const x = temas.get(e.tema) ?? { n: 0, certas: 0, corrigidas: 0 };
      x.n++; if (e.correta !== null) { x.corrigidas++; if (e.correta) x.certas++; }
      temas.set(e.tema, x);
    }
    return { temas: [...temas].sort((a, b) => b[1].n - a[1].n), sessoes: sessoes.filter((s) => s.inicio >= dia.inicio && s.inicio < fim) };
  }, [dia, eventos, sessoes]);

  const mover = (e: KeyboardEvent, i: number) => {
    const passo = e.key === "ArrowRight" ? 7 : e.key === "ArrowLeft" ? -7 : e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!passo) return;
    e.preventDefault();
    const alvo = celulas[i + passo];
    if (alvo) { definirEscolhido(alvo.chave); (rolagem.current?.querySelector(`[data-dia="${alvo.chave}"]`) as HTMLElement | null)?.focus(); }
  };

  return (
    <section className="ds-cartao cal" aria-labelledby="cal-titulo">
      <div className="ds-cartao__cabeca">
        <h3 id="cal-titulo">Seu ano de estudo</h3>
        <p>{total.toLocaleString("pt-BR")} {total === 1 ? "resposta" : "respostas"} em {ativos.length} {ativos.length === 1 ? "dia" : "dias"} de estudo em 52 semanas{melhor && ativos.length > 1 ? `. O mais forte foi ${dataLonga(melhor.chave)}, com ${melhor.n}` : ""}.</p>
      </div>
      <div className="cal__rolagem" ref={rolagem} tabIndex={-1}>
        <div className="cal__grade" style={{ gridTemplateColumns: `2rem repeat(${colunas}, var(--cal-q))` }}>
          <span />
          {Array.from({ length: colunas }, (_, c) => <span key={`m${c}`} className="cal__mes">{rotulosMes.find((r) => r.col === c)?.nome ?? ""}</span>)}
          {Array.from({ length: 7 }, (_, linha) => <div key={`l${linha}`} style={{ display: "contents" }}>
            <span className="cal__semana">{SEMANA[linha]}</span>
            {Array.from({ length: colunas }, (_, c) => {
              const i = c * 7 + linha;
              const d = celulas[i];
              if (!d) return <span key={i} />;
              const pct = d.corrigidas ? Math.round((d.certas / d.corrigidas) * 100) : null;
              return <button key={i} type="button" data-dia={d.chave} className={`cal__dia cal__dia--${nivel(d.n)}` + (d.chave === escolhido ? " cal__dia--escolhido" : "") + (d.chave === hoje.chave ? " cal__dia--hoje" : "")}
                aria-label={`${dataLonga(d.chave)}: ${d.n} ${d.n === 1 ? "resposta" : "respostas"}${pct !== null ? `, ${pct}% de acerto` : ""}`}
                title={`${dataLonga(d.chave)}: ${d.n} ${d.n === 1 ? "resposta" : "respostas"}`}
                aria-pressed={d.chave === escolhido} tabIndex={d.chave === escolhido ? 0 : -1}
                onClick={() => definirEscolhido(d.chave)} onKeyDown={(e) => mover(e, i)} />;
            })}
          </div>)}
        </div>
      </div>
      <div className="cal__legenda" aria-hidden="true">menos {[0, 1, 2, 3, 4].map((q) => <i key={q} className={`cal__dia cal__dia--${q}`} />)} mais</div>

      <div className="cal__detalhe" aria-live="polite">
        <h4>{dataLonga(dia.chave)}</h4>
        {dia.n === 0 ? <p className="ds-vazio">Nenhuma resposta neste dia.</p> : <>
          <dl className="cal__numeros">
            <div><dt>Respostas</dt><dd>{dia.n}</dd></div>
            <div><dt>Acerto</dt><dd>{dia.corrigidas ? Math.round((dia.certas / dia.corrigidas) * 100) + "%" : "–"}</dd></div>
            <div><dt>Novas</dt><dd>{dia.novas}</dd></div>
            <div><dt>Revisões</dt><dd>{dia.revisoes}</dd></div>
            <div><dt>Tempo</dt><dd>{dia.segundos ? tempo(dia.segundos) : "–"}</dd></div>
          </dl>
          {doDia.temas.length > 0 && <ul className="cal__temas">{doDia.temas.map(([tema, x]) => <li key={tema}>
            <button type="button" onClick={() => treinarTema(tema)} aria-label={`Treinar ${tema}: ${x.n} ${x.n === 1 ? "resposta" : "respostas"} neste dia`}><span>{tema}</span><b>{x.n}</b>{x.corrigidas > 0 && <small>{Math.round((x.certas / x.corrigidas) * 100)}%</small>}</button>
          </li>)}</ul>}
          {doDia.sessoes.length > 0 && <ul className="cal__sessoes">{doDia.sessoes.map((s) => <li key={s.chave}><Clock3 size={14} /> {s.titulo} · {s.modo} · {s.ids.length} {s.ids.length === 1 ? "questão" : "questões"}</li>)}</ul>}
        </>}
      </div>
    </section>
  );
}
