import { useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import type { investigar, Hipotese } from "../../nucleo/investiga";
import { Forca, forcas } from "../componentes/Forca";
import { Razao, type Abertura, type Rotulos } from "./Dossie";

type Resultado = ReturnType<typeof investigar>;
export const todasAsHipoteses = (r: Resultado) => [...new Set([...r.hipoteses, ...r.alertas])];
/** Da que mais combina à que só vale lembrar. Dentro de cada força, as que não podem passar vêm antes. */
export const porForca = (r: Resultado) =>
  forcas.map((f) => ({
    f,
    hs: todasAsHipoteses(r)
      .filter((h) => h.faixa === f)
      .sort((a, b) => Number(r.alertas.includes(b)) - Number(r.alertas.includes(a))),
  }));

function Linha({
  h,
  alerta,
  aberta,
  alternar,
  nomes,
  abrir,
}: {
  h: Hipotese;
  alerta: boolean;
  aberta: boolean;
  alternar: () => void;
  nomes: Rotulos;
  abrir: (a: Abertura) => void;
}) {
  const id = "iv-porque-" + h.doenca.id;
  return (
    <li className="iv-hipotese" data-ficha={h.doenca.id}>
      <button type="button" aria-expanded={aberta} aria-controls={id} onClick={alternar}>
        <span>
          <b>{h.doenca.nome}</b> {alerta && <em>Não perder</em>}
          {!aberta && (
            <small>
              {h.somou
                .slice(0, 4)
                .map((m) => nomes[m.id])
                .join(", ")}
              {!!h.contra.length && (
                <i>
                  {h.contra.length === 1 ? "1 ponto contra" : h.contra.length + " pontos contra"}
                </i>
              )}
            </small>
          )}
        </span>
        <ChevronDown size={18} aria-hidden />
      </button>
      <div id={id} hidden={!aberta}>
        {aberta && (
          <>
            <h4>A favor</h4>
            <ul>
              {h.somou.map((m) => (
                <Razao key={m.id} m={m} nomes={nomes} />
              ))}
            </ul>
            {!!h.contra.length && (
              <>
                <h4>Contra</h4>
                <ul>
                  {h.contra.map((m) => (
                    <Razao key={m.id + m.forca} m={m} nomes={nomes} />
                  ))}
                </ul>
              </>
            )}
            <button type="button" className="iv-link" onClick={() => abrir({ h })}>
              Ficha completa, fontes e comparação <ArrowRight size={16} aria-hidden />
            </button>
          </>
        )}
      </div>
    </li>
  );
}

/** As hipóteses e o porquê de cada uma. A primeira já vem aberta, salvo quando o caso acabou de explicá-la. */
export function Mural({
  r,
  nomes,
  abrir,
  fechado,
}: {
  r: Resultado;
  nomes: Rotulos;
  abrir: (a: Abertura) => void;
  fechado?: boolean;
}) {
  const [todos, expandir] = useState(false);
  const [escolhida, escolher] = useState<string>();
  const faixas = porForca(r).filter((x) => x.hs.length);
  if (!faixas.length)
    return <p className="iv-nota">Nenhuma hipótese combina ainda. Marque outros achados.</p>;
  const primeira = faixas[0].hs[0].doenca.id;
  const aberta = escolhida ?? (fechado ? "" : primeira);
  return (
    <>
      {faixas.map(({ f, hs }) => {
        const limite = f === "vale lembrar" && !todos ? 4 : hs.length;
        const resto = hs.slice(limite);
        const graves = resto.filter((h) => r.alertas.includes(h)).length;
        return (
          <section key={f} className="iv-faixa">
            <h3>
              <Forca faixa={f} />
            </h3>
            <ul>
              {hs.slice(0, limite).map((h) => (
                <Linha
                  key={h.doenca.id}
                  {...{ h, nomes, abrir }}
                  alerta={r.alertas.includes(h)}
                  aberta={aberta === h.doenca.id}
                  alternar={() => escolher(aberta === h.doenca.id ? "" : h.doenca.id)}
                />
              ))}
            </ul>
            {f === "vale lembrar" && hs.length > 4 && (
              <button type="button" className="iv-link" onClick={() => expandir(!todos)}>
                {todos
                  ? "Mostrar menos"
                  : `Mostrar mais ${resto.length}` + (graves ? `, ${graves} para não perder` : "")}
              </button>
            )}
          </section>
        );
      })}
      <p className="iv-nota">A ordem segue o peso dos achados e a idade. Não é uma probabilidade.</p>
    </>
  );
}
