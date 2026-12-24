import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Undo2, X } from "lucide-react";
import type { investigar, Grupo } from "../../nucleo/investiga";
import { Forca } from "../componentes/Forca";
import gigi from "../arte/investiga/gigi-lupa.webp";
import type { Abertura, Rotulos } from "./Dossie";
import { Mural, porForca } from "./Mural";
import { Pistas, queixas, type Escolhas, type Resposta } from "./Pistas";

/** A investigação livre. No computador, achados de um lado e hipóteses do outro; no celular, um passo de cada vez. */
export function Mesa({
  grupos,
  nomes,
  estado,
  responder,
  limpar,
  desfazer,
  pergunta,
  r,
  abrir,
}: {
  grupos: Grupo[];
  nomes: Rotulos;
  estado: Escolhas;
  responder: (id: string, v: Resposta) => void;
  limpar: () => void;
  desfazer?: () => void;
  pergunta?: string;
  r: ReturnType<typeof investigar>;
  abrir: (a: Abertura) => void;
}) {
  const [passo, irPara] = useState<"achados" | "hipoteses">("achados");
  const topo = useRef<HTMLDivElement>(null);
  const trocou = useRef(false);
  const idades = grupos.find((g) => g.id === "idade")!.itens;
  const marcados = Object.keys(estado).filter((id) => estado[id] !== "Não sei");
  const melhor = porForca(r).flatMap((x) => x.hs)[0];
  const faltam = r.faltam === 1 ? "Falta 1 resposta" : `Faltam ${r.faltam} respostas`;
  useEffect(() => {
    if (!trocou.current) return;
    window.scrollTo(0, 0);
    topo.current?.focus({ preventScroll: true });
  }, [passo]);
  const mudar = () => {
    trocou.current = true;
    irPara(passo === "achados" ? "hipoteses" : "achados");
  };
  return (
    <div className="iv-mesa" data-passo={passo} ref={topo} tabIndex={-1} role="group" aria-label="Mesa de investigação">
      <section className="iv-folha iv-entrada" aria-label="Achados">
        <h2>Idade</h2>
        <div className="iv-idades">
          {idades.map((i) => (
            <button
              type="button"
              key={i.id}
              aria-pressed={!!estado[i.id]}
              onClick={() => responder(i.id, "Tem")}
            >
              {i.rotulo}
            </button>
          ))}
        </div>
        <h2>Queixa principal</h2>
        <div className="iv-chips">
          {queixas
            .filter(([id]) => nomes[id])
            .map(([id, nome]) => (
              <button
                type="button"
                key={id}
                aria-pressed={estado[id] === "Tem"}
                onClick={() => responder(id, "Tem")}
              >
                {nome}
              </button>
            ))}
        </div>
        <h2>Outros achados</h2>
        <Pistas {...{ grupos, estado, responder }} />
      </section>

      <section className="iv-folha iv-saida" aria-label="Hipóteses e próxima pergunta">
        {pergunta ? (
          <div className="iv-pergunta">
            <div aria-live="polite">
              <small>Próxima pergunta</small>
              <strong>{nomes[pergunta]}?</strong>
            </div>
            <div role="group" aria-label={nomes[pergunta]}>
              {(["Tem", "Não tem", "Não sei"] as const).map((v) => (
                <button type="button" key={v} onClick={() => responder(pergunta, v)}>
                  {v}
                </button>
              ))}
            </div>
          </div>
        ) : (
          !marcados.length && (
            <div className="iv-vazio">
              <img src={gigi} alt="" width="104" height="104" loading="lazy" decoding="async" />
              <div>
                <h2>Comece pela idade e pela queixa</h2>
                <p>
                  Cada pergunta seguinte é escolhida para separar as hipóteses que sobraram. Com três
                  respostas, elas aparecem aqui com o porquê.
                </p>
              </div>
            </div>
          )
        )}
        {(!!Object.keys(estado).length || desfazer) && (
          <div className="iv-quadro">
            <ul aria-label="Achados marcados">
              {marcados.map((id) => (
                <li key={id}>
                  <button
                    type="button"
                    data-resposta={estado[id]}
                    aria-label={"Remover " + (estado[id] === "Tem" ? "" : "ausência de ") + nomes[id]}
                    onClick={() => responder(id, estado[id])}
                  >
                    {estado[id] === "Não tem" && "Sem: "}
                    {nomes[id]} <X size={14} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
            <div>
              {desfazer && (
                <button type="button" className="iv-link" onClick={desfazer}>
                  <Undo2 size={16} aria-hidden /> Desfazer
                </button>
              )}
              {!!Object.keys(estado).length && (
                <button type="button" className="iv-link" onClick={limpar}>
                  Limpar tudo
                </button>
              )}
            </div>
          </div>
        )}
        {!!marcados.length && (
          <>
            <h2>Hipóteses</h2>
            {r.faltam ? (
              <p className="iv-nota" role="status">
                {faltam} para comparar as hipóteses.
              </p>
            ) : (
              <Mural {...{ r, nomes, abrir }} />
            )}
          </>
        )}
      </section>

      <div className="iv-barra">
        <span aria-live="polite">
          {!r.faltam && melhor ? (
            <>
              <b>{melhor.doenca.nome}</b>
              <Forca faixa={melhor.faixa} />
            </>
          ) : (
            <>
              <b>{marcados.length ? (r.faltam ? faltam : "Nenhuma hipótese combina") : "Marque idade e queixa"}</b>
              <small>
                {!marcados.length ? "para começar" : r.faltam ? "para comparar as hipóteses" : "Marque outros achados"}
              </small>
            </>
          )}
        </span>
        <button type="button" className={passo === "achados" ? "iv-principal" : "iv-pedir"} onClick={mudar}>
          {passo === "achados" ? (
            <>
              {r.faltam && pergunta ? "Perguntas" : "Hipóteses"} <ArrowRight size={17} aria-hidden />
            </>
          ) : (
            <>
              <ArrowLeft size={17} aria-hidden /> Achados
            </>
          )}
        </button>
      </div>
    </div>
  );
}
