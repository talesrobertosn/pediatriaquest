import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { Fonte } from "../../nucleo/investiga";
import { Figura } from "../investiga/Cena";
import { faixas, limites, noDia, proximoDia, type Ficha } from "./modelo";

export function Citacao({ f }: { f: Fonte }) {
  return (
    <small>
      {f.obra}, p. {f.pagina}
    </small>
  );
}
// Centro, largura, altura e rotação em relação à pintura completa.
type Area = [number, number, number, number, number?];
const crianca: Record<string, Area[]> = {
  "couro-cabeludo": [[50, 6, 31, 9]],
  "atras-da-orelha": [
    [36, 15, 6, 8],
    [64, 15, 6, 8],
  ],
  rosto: [[50, 16, 25, 13]],
  olhos: [
    [44, 14.5, 7, 4],
    [56, 14.5, 7, 4],
  ],
  pescoco: [[50, 25, 14, 5]],
  tronco: [[50, 39, 30, 26]],
  axilas: [
    [34, 35, 6, 5],
    [66, 35, 6, 5],
  ],
  virilha: [[50, 59, 21, 6]],
  bracos: [
    [30, 35, 8, 14, 8],
    [70, 35, 8, 14, -8],
    [22, 47, 8, 14, 24],
    [78, 47, 8, 14, -24],
  ],
  maos: [
    [14, 57, 11, 9, 23],
    [86, 57, 11, 9, -23],
  ],
  pernas: [
    [39, 79, 11, 25, 4],
    [61, 79, 11, 25, -4],
  ],
  pes: [
    [35, 95, 13, 6],
    [65, 95, 13, 6],
  ],
};
const bebe: Record<string, Area[]> = {
  "couro-cabeludo": [[52, 9, 40, 10]],
  "atras-da-orelha": [
    [30, 27, 7, 11],
    [74, 27, 7, 11],
  ],
  rosto: [[52, 25, 36, 26]],
  olhos: [
    [44, 27, 10, 7],
    [63, 27, 10, 7],
  ],
  pescoco: [[52, 41, 12, 3]],
  tronco: [[52, 50, 29, 15]],
  axilas: [
    [36, 49, 6, 5],
    [68, 49, 6, 5],
  ],
  virilha: [[52, 68, 21, 9]],
  bracos: [
    [30, 49, 16, 8, -14],
    [74, 49, 16, 8, 14],
  ],
  maos: [
    [16, 50, 12, 8],
    [88, 50, 12, 8],
  ],
  pernas: [
    [33, 72, 18, 15],
    [71, 72, 18, 15],
    [35, 82, 16, 9, 42],
    [69, 82, 16, 9, -42],
  ],
  pes: [
    [41, 91, 11, 10],
    [62, 91, 11, 10],
  ],
};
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
export function Corpo({ d, dia }: { d: Ficha; dia: number }) {
  const c = d.corpo;
  if (!c) return null;
  const { febre, regioes } = noDia(d, dia);
  const pequeno =
    ["rn", "lactente", "um-dois"].some((i) => d.idades[i] === 3) &&
    !["pre-escolar", "escolar", "adolescente"].some((i) => d.idades[i] === 3);
  const mapa = pequeno ? bebe : crianca;
  const areas = [...new Set([...regioes, ...(c.poupa ?? [])])];
  return (
    <div className="ex-corpo">
      <div
        aria-hidden="true"
        className="ex-pintura"
        style={{ aspectRatio: pequeno ? "768/1024" : "656/1199" }}
      >
        <Figura nome={(pequeno ? "lactente" : "crianca") + (febre ? "-febre" : "")} />
        {areas.flatMap((r) =>
          mapa[r]?.map(([x, y, w, h, a], i) => (
            <i
              key={r + i}
              className={c.poupa?.includes(r) ? "poupa" : d.grupo}
              style={{
                left: x + "%",
                top: y + "%",
                width: w + "%",
                height: h + "%",
                transform: "translate(-50%,-50%) rotate(" + (a ?? 0) + "deg)",
                opacity: c.reforca?.includes(r) ? 1 : undefined,
              }}
            />
          )),
        )}
      </div>
      <div aria-live="polite">
        {febre && <b>Com febre</b>}
        {areas.map((r) => (
          <span key={r}>
            {c.poupa?.includes(r) ? "Poupa " : c.reforca?.includes(r) ? "Reforça " : ""}
            {rotulos[r] ?? r}
          </span>
        ))}
      </div>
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
  if (!d.tempo && !d.corpo) return null;
  return (
    <section className="ex-caixa">
      <h2>{d.tempo ? "Linha do tempo" : "Distribuição"}</h2>
      <div className={d.corpo && d.tempo ? "ex-evolucao" : ""}>
        {d.tempo && (
          <div>
            <Cursor {...{ e, dia, mudar }} ds={[d]} />
            <Faixas {...{ d, e, dia }} />
          </div>
        )}
        <Corpo {...{ d, dia }} />
      </div>
      {d.tempo?.leitura && (
        <p>
          {d.tempo.leitura} <Citacao f={d.tempo.fonte} />
        </p>
      )}
      {d.corpo && (
        <p>
          {d.corpo.leitura} <Citacao f={d.corpo.fonte} />
        </p>
      )}
      {d.tempo && d.corpo && d.corpo.passos.length > 1 && (
        <small>
          Sequência ilustrativa de regiões alcançadas. A ordem das etapas não indica datas exatas.
        </small>
      )}
    </section>
  );
}
