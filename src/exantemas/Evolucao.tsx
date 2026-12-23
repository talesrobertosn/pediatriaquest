import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { Fonte } from "../../nucleo/investiga";
import { faixas, limites, noDia, proximoDia, type Ficha } from "./modelo";

export function Citacao({ f }: { f: Fonte }) {
  return (
    <small>
      {f.obra}, p. {f.pagina}
    </small>
  );
}
const rotulos: Record<string, string> = {
  "atras-da-orelha": "atrás da orelha",
  "couro-cabeludo": "couro cabeludo",
  boca: "dentro da boca",
  pescoco: "pescoço",
  nadegas: "nádegas",
  bracos: "braços",
  maos: "mãos",
  pes: "pés",
};
/** O caminho da lesão pelo corpo, em ordem. A etapa já alcançada no dia fica acesa. */
export function Caminho({ d, dia = Infinity }: { d: Ficha; dia?: number }) {
  const c = d.corpo;
  if (!c) return null;
  const { regioes } = noDia(d, dia);
  const nome = (r: string) => rotulos[r] ?? r;
  return (
    <div className="ex-caminho">
      <ol aria-label="Por onde a lesão passa">
        {c.passos.map((p, i) => (
          <li key={i} data-acesa={p.some((r) => regioes.includes(r))}>
            {p.map(nome).join(", ")}
          </li>
        ))}
      </ol>
      {!!c.reforca?.length && (
        <p>
          <b>Mais intensa em</b> {c.reforca.map(nome).join(", ")}
        </p>
      )}
      {!!c.poupa?.length && (
        <p>
          <b>Poupa</b> {c.poupa.map(nome).join(", ")}
        </p>
      )}
    </div>
  );
}
type Eixo = ReturnType<typeof limites>;
const pos = (dia: number, e: Eixo) => (e.max === e.min ? 50 : (100 * (dia - e.min)) / (e.max - e.min));
export function Cursor({
  e,
  dia,
  mudar,
  ds,
}: {
  e: Eixo;
  dia: number;
  mudar: (v: number) => void;
  ds: Ficha[];
}) {
  const [ativo, tocar] = useState(false);
  const seguinte = proximoDia(ds, e, dia);
  useEffect(() => {
    if (!ativo) return;
    if (dia >= e.max) {
      tocar(false);
      return;
    }
    const id = setTimeout(() => mudar(seguinte), 1250);
    return () => clearTimeout(id);
  }, [ativo, dia, seguinte, e.max, mudar]);
  if (e.min === e.max) return null;
  return (
    <div className="ex-cursor">
      <div className="ex-linha">
        <strong aria-live="polite">Dia {dia}</strong>
        <button
          onClick={() => {
            if (!ativo && dia === e.max) mudar(e.min);
            tocar(!ativo);
          }}
        >
          {ativo ? (
            <>
              <Pause size={16} /> Pausar
            </>
          ) : (
            <>
              <Play size={16} /> Tocar
            </>
          )}
        </button>
      </div>
      <input
        aria-label="Dia da evolução"
        aria-valuetext={"Dia " + dia}
        type="range"
        min={e.min}
        max={e.max}
        value={dia}
        onChange={(ev) => {
          tocar(false);
          mudar(+ev.target.value);
        }}
      />
      <div className="ex-linha">
        <span>Dia {e.min}</span>
        <span>Dia {e.max}</span>
      </div>
    </div>
  );
}
export function Faixas({
  d,
  e,
  dia,
  completa = false,
}: {
  d: Ficha;
  e: Eixo;
  dia: number;
  completa?: boolean;
}) {
  const t = d.tempo;
  if (!t) return null;
  return (
    <div className="ex-faixas">
      {(Object.keys(faixas) as (keyof typeof faixas)[]).map((k) => {
        const a = t[k];
        if (!a && !completa) return null;
        return (
          <div key={k} style={a ? undefined : { visibility: "hidden" }}>
            <div className="ex-linha">
              <b>{faixas[k]}</b>
              {a && (
                <span>
                  {a[0]} a {a[1]}
                </span>
              )}
            </div>
            <div className="ex-trilho">
              {a && (
                <span className={k} style={{ left: pos(a[0], e) + "%", right: 100 - pos(a[1], e) + "%" }} />
              )}
              <i style={{ left: pos(dia, e) + "%" }} />
            </div>
          </div>
        );
      })}
      <div aria-live="polite">
        {noDia(d, dia).marcos.map((m) => (
          <strong key={m.texto}>
            Dia {dia} · {m.texto}
          </strong>
        ))}
      </div>
      <Citacao f={t.fonte} />
    </div>
  );
}
export function Evolucao({ d }: { d: Ficha }) {
  const [dia, mudar] = useState(0),
    e = limites([d]);
  return (
    <div className="ex-evolucao">
      {d.tempo && <Cursor {...{ e, dia, mudar }} ds={[d]} />}
      <Caminho {...{ d, dia }} />
      {d.tempo && <Faixas {...{ d, e, dia }} />}
      {d.tempo && d.corpo && d.corpo.passos.length > 1 && (
        <small>
          Sequência ilustrativa de regiões alcançadas. A ordem das etapas não indica datas exatas.
        </small>
      )}
    </div>
  );
}
