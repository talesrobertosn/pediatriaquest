import type { CSSProperties } from "react";
import { ArrowRight, BookOpen, Check, CircleCheck, CircleHelp, Dices, TriangleAlert } from "lucide-react";
import { DIAS_CONSOLIDAR, intervalo, MINIMO_LEITURA, type EstadoRetencao } from "./calculos";

/*
 * Erros e retenção (portado do Orto): "acertei uma vez depois de errar" diz pouco. Cada questão errada fica num de
 * quatro estados (erro novo, recuperada, consolidada, reincidente), mostrados como um funil; os erros marcados com
 * certeza ganham destaque próprio; e os resumos das áreas com mais erros em aberto vêm logo abaixo.
 */

const ESTADOS: Array<[Exclude<EstadoRetencao, "nunca_errou">, string, string]> = [
  ["erro_novo", "Erros novos", "Errou e ainda não acertou de novo."],
  ["recuperada", "Recuperadas", `Acertou depois do erro, há menos de ${DIAS_CONSOLIDAR} dias. Ainda pode escapar.`],
  ["consolidada", "Consolidadas", `Acertou de novo ${DIAS_CONSOLIDAR} dias ou mais depois do erro. Isso é aprendizado.`],
  ["reincidente", "Reincidentes", "Já tinha acertado e errou de novo. O ponto que mais engana."],
];
const n = (v: number) => v.toLocaleString("pt-BR");

export function Retencao({ conta, erradas, onRevisar }: { conta: Record<EstadoRetencao, number>; erradas: number; onRevisar: (estado: EstadoRetencao) => void }) {
  if (!erradas) return <section className="ds-cartao"><div className="ds-cartao__cabeca"><h3>O que você errou e já fixou</h3></div><p className="ds-vazio">Nenhum erro registrado ainda. Quando errar uma questão, ela aparece aqui até ficar consolidada.</p></section>;
  const taxa = Math.round((conta.consolidada / erradas) * 100);
  return (
    <section className="ds-cartao rt" aria-labelledby="rt-titulo">
      <div className="ds-cartao__cabeca">
        <h3 id="rt-titulo">O que você errou e já fixou</h3>
        <p>{erradas === 1 ? "Da questão que você já errou" : `Das ${n(erradas)} questões que você já errou alguma vez`}, <b>{taxa}%</b> {erradas === 1 ? "está consolidada" : "estão consolidadas"}: acertadas de novo {DIAS_CONSOLIDAR} dias ou mais depois do erro.</p>
      </div>
      <ol className="rt__funil">
        {ESTADOS.map(([estado, rotulo, ajuda]) => {
          const q = conta[estado];
          return <li key={estado} className={`rt__etapa rt__etapa--${estado}`} style={{ "--p": `${q ? Math.max(2, (q / erradas) * 100) : 0}%` } as CSSProperties}>
            <span className="rt__barra" aria-hidden="true"><i /></span>
            <span className="rt__texto"><strong><b>{n(q)}</b> {rotulo}</strong><small>{ajuda}</small></span>
            {q > 0 && estado !== "consolidada" && <button type="button" className="dp-botao dp-botao--pequeno" onClick={() => onRevisar(estado)} aria-label={`Refazer ${Math.min(20, q)}: ${rotulo}`}>Refazer {Math.min(20, q)} <ArrowRight size={15} /></button>}
          </li>;
        })}
      </ol>
    </section>
  );
}

/** Calibração da confiança e os erros com certeza: a última resposta foi erro e a pessoa marcou "Tenho certeza". */
export function ErrosComCerteza({ ids, novas, porConfianca, onRevisar, onVistos }: {
  ids: string[]; novas: number; onVistos: () => void; porConfianca: Record<"seguro" | "duvida" | "chute", { certas: number; total: number }>; onRevisar: () => void
}) {
  const linhas = [["seguro", "Certeza", CircleCheck], ["duvida", "Dúvida", CircleHelp], ["chute", "Chute", Dices]] as const;
  return (
    <section className="ds-cartao cf" aria-labelledby="cf-titulo">
      <div className="ds-cartao__cabeca">
        <h3 id="cf-titulo">Sua sensação combina com o resultado?</h3>
        <p>Acerto pelo que você marcou ao responder. Com menos de {MINIMO_LEITURA} respostas, a porcentagem ainda não diz muito. No treino, sem trocar a marca, vale certeza. O simulado fica de fora: ali a confiança não é perguntada.</p>
      </div>
      {ids.length > 0 && <div className="cf__alarme">
        <span className="cf__icone" aria-hidden="true"><TriangleAlert size={20} /></span>
        <div>
          <strong>{ids.length} {ids.length === 1 ? "questão errada com certeza" : "questões erradas com certeza"}{novas > 0 && novas < ids.length && ` · ${novas} ${novas === 1 ? "nova" : "novas"}`}</strong>
          <span>{novas ? "É o erro mais perigoso: você tinha certeza e o gabarito diz o contrário. Vale ler o comentário com calma." : "Você já marcou estas como vistas. Elas saem daqui quando você acertar."}</span>
        </div>
        <span className="cf__acoes">
          <button type="button" className="dp-botao dp-botao--principal" onClick={onRevisar}>Revisar {Math.min(20, ids.length)} <ArrowRight size={16} /></button>
          {novas > 0 && <button type="button" className="dp-botao" onClick={onVistos}><Check size={16} /> Marcar {ids.length === 1 ? "como vista" : "todas como vistas"}</button>}
        </span>
      </div>}
      <div className="cf__linhas">
        {linhas.map(([tipo, rotulo, Icone]) => {
          const g = porConfianca[tipo];
          const p = g.total ? Math.round((g.certas / g.total) * 100) : null;
          const [lo, hi] = intervalo(g.certas, g.total);
          const pouco = g.total < MINIMO_LEITURA;
          return <div className={"cf__linha" + (pouco ? " cf__linha--pouco" : "")} key={tipo}>
            <span className="cf__rotulo"><Icone size={17} /> {rotulo}</span>
            <span className="as-barra__trilho" aria-hidden="true">
              {g.total > 0 && <i className="as-barra__margem" style={{ left: `${lo * 100}%`, width: `${(hi - lo) * 100}%` }} />}
              <i className="as-barra__valor" style={{ width: `${p ?? 0}%` }} />
            </span>
            <span className="cf__valor"><strong>{p === null ? "–" : `${p}%`}</strong> <small>{g.total} {g.total === 1 ? "resposta" : "respostas"}{pouco && g.total ? " · poucos dados" : ""}</small></span>
          </div>;
        })}
      </div>
    </section>
  );
}

export type ResumoIndicado = { id: string; titulo: string; area: string; erros: number };

/** Resumos da biblioteca das áreas em que você tem mais erros em aberto. */
export function ResumosIndicados({ lista }: { lista: ResumoIndicado[] }) {
  if (!lista.length) return null;
  return (
    <section className="ds-cartao ri" aria-labelledby="ri-titulo">
      <div className="ds-cartao__cabeca">
        <h3 id="ri-titulo"><BookOpen size={19} /> Leia antes de refazer</h3>
        <p>Resumos da biblioteca nas áreas em que você tem mais erros em aberto. Os resumos ainda estão em revisão clínica.</p>
      </div>
      <ul className="ri__lista">
        {lista.map((r) => <li key={r.id}>
          <a className="ri__livro" href={"#/resumos/" + encodeURIComponent(r.id)}>
            <span className="ri__lombada" aria-hidden="true" />
            <span className="ri__texto">
              <small>{r.area}</small>
              <strong>{r.titulo}</strong>
              <span><b>{r.erros}</b> {r.erros === 1 ? "erro em aberto nesta área" : "erros em aberto nesta área"}</span>
            </span>
            <span className="ri__ler"><BookOpen size={15} /> Ler o resumo</span>
          </a>
        </li>)}
      </ul>
    </section>
  );
}
