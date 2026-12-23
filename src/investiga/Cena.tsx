import { useState } from "react";
const artes = import.meta.glob("../arte/investiga/{crianca,lactente,mapa}*.webp", {
  eager: true,
  import: "default",
}) as Record<string, string>;
export const arte = (nome: string) => artes["../arte/investiga/" + nome + ".webp"];
export function Figura({ nome, classe = "" }: { nome: string; classe?: string }) {
  const medidas: Record<string, number[]> = {
    crianca: [656, 1199],
    "crianca-febre": [656, 1199],
    lactente: [768, 1024],
    "lactente-febre": [768, 1024],
    mapa: [1500, 1000],
  };
  const [w, h] = medidas[nome] ?? [900, 900];
  return (
    <picture className={classe}>
      {arte(nome + "-800") && <source media="(max-width: 760px)" srcSet={arte(nome + "-800")} />}
      <img
        width={w}
        height={h}
        decoding="async"
        {...{ fetchpriority: "high" }}
        draggable={false}
        src={arte(nome)}
        alt=""
      />
    </picture>
  );
}
type Area = [string, number, number, number, number];
// Coordenadas sobre a pintura inteira, em porcentagem. Ver docs/ARTE-INVESTIGA.md.
const corpo = [
  ["Cérebro", 47, 5, 48, 10],
  ["Cabeça", 59, 10, 60, 18],
  ["Olhos", 44, 14.5, 45, 27],
  ["Ouvidos", 64, 17, 73, 32],
  ["Garganta", 50, 25, 52, 41],
  ["Peito", 55, 34, 57, 47],
  ["Pele", 26, 41, 16, 49],
  ["Barriga", 51, 47, 53, 55],
  ["Urina", 48, 58, 50, 66],
  ["Braços e pernas", 60, 74, 70, 75],
] as const;
const mapa: Area[] = [
  ["Casa", 3, 10, 27, 28],
  ["Creche", 33, 10, 30, 30],
  ["Cidade", 69, 1, 31, 38],
  ["Mata", 0, 42, 30, 58],
  ["Rio", 36, 46, 28, 54],
  ["Sítio", 67, 46, 32, 45],
];
export const tamanhos = [
  "Menos de 30 dias",
  "29 dias a 11 meses",
  "1 a 5 anos",
  "6 a 9 anos",
  "10 a 18 anos",
];
export const regioes = corpo.map((a) => a[0]);
export const locais = mapa.map((a) => a[0]);
export const filtros: Record<string, RegExp> = {
  Olhos: /olh|visao|pupila|fotofobia/,
  Ouvidos: /ouvid|orelh/,
  Garganta: /garganta|amigdala|palato|uvula|lingua|boca|labio/,
  Casa: /casa|contato|alcance|saneamento/,
  Creche: /creche|escola/,
  Rio: /rio|lagoa|enchente/,
  Mata: /area|picada|viagem/,
  Cidade: /area|saneamento|contato/,
  Sítio: /rural|animais|carrapato|picada/,
};
export function gruposDaRegiao(r: string) {
  if (locais.includes(r)) return ["lugar"];
  if (["Cabeça", "Olhos", "Garganta", "Ouvidos"].includes(r)) return ["cabeca"];
  return (
    (
      { Peito: ["respiratorio", "coracao"], Cérebro: ["nervoso"], "Braços e pernas": ["ossos"] } as Record<
        string,
        string[]
      >
    )[r] ?? [r.toLowerCase()]
  );
}

function Regua({ atual, escolher }: { atual: string; escolher: (r: string) => void }) {
  const [arrasto, mover] = useState<number | null>(null);
  const indice = arrasto ?? tamanhos.indexOf(atual);
  return (
    <div className="iv-regua">
      <div className="iv-marcos">
        {tamanhos.map((nome, i) => (
          <button key={nome} aria-pressed={i === indice} onClick={() => escolher(nome)}>
            {nome}
          </button>
        ))}
      </div>
      <input
        aria-label="Faixa de idade"
        type="range"
        min={0}
        max={tamanhos.length - 1}
        step={1}
        value={Math.max(0, indice)}
        aria-valuetext={tamanhos[indice] ?? "Faixa de idade"}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          mover(Math.max(0, indice));
        }}
        onChange={(e) => {
          const i = e.currentTarget.valueAsNumber;
          if (arrasto === null) escolher(tamanhos[i]);
          else mover(i);
        }}
        onPointerUp={(e) => {
          escolher(tamanhos[e.currentTarget.valueAsNumber]);
          mover(null);
        }}
        onPointerCancel={() => mover(null)}
      />
    </div>
  );
}

export function Cena({
  etapa,
  regiao,
  escolher,
  ativa,
  lactente,
  febre,
}: {
  etapa: string;
  regiao: string;
  escolher: (r: string) => void;
  ativa: (r: string) => boolean;
  lactente: boolean;
  febre: boolean;
}) {
  const caso = etapa === "Caso";
  const imagem = (lactente ? "lactente" : "crianca") + (febre ? "-febre" : "");
  return (
    <section className="iv-cena">
      <h2>{caso ? "Caso clínico" : "Regiões"}</h2>
      <div
        className="iv-atlas"
        onClick={(e) => {
          if (caso || (e.target as HTMLElement).closest("button")) return;
          // No rosto, dois círculos de 44 px podem se cruzar. Prevalece o ponto mais próximo.
          let distancia = 22;
          let alvo = "";
          e.currentTarget.querySelectorAll("circle").forEach((ponto, i) => {
            const caixa = ponto.getBoundingClientRect();
            const d = Math.hypot(
              e.clientX - caixa.x - caixa.width / 2,
              e.clientY - caixa.y - caixa.height / 2,
            );
            if (d <= distancia) {
              alvo = corpo[i][0];
              distancia = d;
            }
          });
          if (alvo) escolher(alvo);
        }}
      >
        <Figura nome={imagem} classe={lactente ? "iv-lactente" : "iv-crianca"} />
        {!caso &&
          corpo.map(([r, x, y, bx, by], i) => {
            const direita = i % 2 === 1;
            const altura = 10 + Math.floor(i / 2) * 20;
            const px = lactente ? bx : x;
            const py = lactente ? by : y;
            // A largura da pintura é proporcional à altura do atlas (cqh).
            const dx = (px - 50) * (lactente ? 0.75 : 656 / 1199);
            return (
              <div key={r} className={direita ? "iv-direita" : "iv-esquerda"}>
                <button
                  aria-pressed={ativa(r)}
                  data-atual={regiao === r}
                  style={{ top: altura + "%" }}
                  onClick={() => escolher(r)}
                >
                  {r}
                </button>
                <svg aria-hidden width="100%" height="100%">
                  <line
                    x1={direita ? "79%" : "21%"}
                    y1={altura + "%"}
                    x2={`calc(50% + ${dx}cqh)`}
                    y2={py + "%"}
                  />
                  <circle cx={`calc(50% + ${dx}cqh)`} cy={py + "%"} r="3" />
                </svg>
              </div>
            );
          })}
      </div>
    </section>
  );
}

export function FiltrosAtlas({
  etapa,
  regiao,
  faixa,
  escolher,
}: {
  etapa: string;
  regiao: string;
  faixa: string;
  escolher: (r: string) => void;
}) {
  return (
    <>
      {etapa === "Idade" && <Regua atual={regiao || faixa} escolher={escolher} />}
      {etapa === "Contexto" && (
        <div className="iv-mapa">
          <Figura nome="mapa" />
          {mapa.map(([r, x, y, w, h]) => (
            <button
              key={r}
              className="iv-alvo"
              aria-pressed={regiao === r}
              style={{ left: x + "%", top: y + "%", width: w + "%", height: h + "%" }}
              onClick={() => escolher(r)}
            >
              <i>{r}</i>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
