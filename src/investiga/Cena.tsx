import { useEffect, useRef, useState } from "react";
import { useTurma } from "../componentes/Turma";
import { Search, MapPin, Shirt, Files, Hand } from "lucide-react";

const artes = import.meta.glob("../arte/investiga/*.webp", { eager: true, import: "default" }) as Record<
  string,
  string
>;
export const arte = (nome: string) => artes["../arte/investiga/" + nome + ".webp"];
export function Figura({ nome, classe = "" }: { nome: string; classe?: string }) {
  const medidas: Record<string, number[]> = {
    "fundo-dia": [2400, 1350],
    "fundo-noite": [2400, 1350],
    mesa: [1500, 500],
    roupinhas: [1500, 500],
    mapa: [1500, 1000],
    "gigi-aponta": [823, 900],
    "gigi-comemora": [823, 900],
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
const corpo: Area[] = [
  ["Cérebro", 39, 3, 22, 16],
  ["Cabeça", 39, 33, 22, 10],
  ["Olhos", 34, 20, 32, 13],
  ["Ouvidos", 18, 5, 16, 19],
  ["Ouvidos", 66, 5, 16, 19],
  ["Garganta", 40, 43, 20, 9],
  ["Peito", 36, 52, 28, 10],
  ["Barriga", 36, 62, 28, 12],
  ["Urina", 41, 74, 18, 12],
  ["Pele", 26, 27, 8, 12],
  ["Pele", 66, 27, 8, 12],
  ["Braços e pernas", 10, 35, 16, 20],
  ["Braços e pernas", 74, 35, 16, 20],
  ["Braços e pernas", 10, 74, 29, 24],
  ["Braços e pernas", 61, 74, 29, 24],
];
const mapa: Area[] = [
  ["Casa", 3, 10, 27, 28],
  ["Creche", 33, 10, 30, 30],
  ["Cidade", 69, 1, 31, 38],
  ["Mata", 0, 42, 30, 58],
  ["Rio", 36, 46, 28, 54],
  ["Sítio", 67, 46, 32, 45],
];
const roupas: Area[] = [
  ["Menos de 30 dias", 8, 19, 13, 44],
  ["29 dias a 11 meses", 21, 19, 15, 57],
  ["1 a 5 anos", 36, 19, 15, 67],
  ["6 a 9 anos", 51, 19, 19, 58],
  ["10 a 18 anos", 70, 18, 23, 68],
];
export const regioes = [...new Set(corpo.map((a) => a[0]))];
export const locais = mapa.map((a) => a[0]);
export const tamanhos = roupas.map((a) => a[0]);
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

export function Camadas() {
  const { escuro, pausa } = useTurma();
  const po = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = po.current!,
      ctx = c.getContext("2d")!,
      raiz = c.parentElement!.parentElement!;
    if (pausa) return;
    let quadro = 0,
      visivel = false;
    function mover(x: number, y: number) {
      raiz.style.setProperty("--ix", Math.max(-1, Math.min(1, x)) * 9 + "px");
      raiz.style.setProperty("--iy", Math.max(-1, Math.min(1, y)) * 6 + "px");
    }
    const ponteiro = (e: PointerEvent) =>
      mover((2 * e.clientX) / innerWidth - 1, (2 * e.clientY) / innerHeight - 1);
    const inclinar = (e: DeviceOrientationEvent) => mover((e.gamma ?? 0) / 30, ((e.beta ?? 45) - 45) / 30);
    function pintar(t: number) {
      ctx.clearRect(0, 0, 800, 500);
      ctx.fillStyle = "#ffe897";
      for (let i = 0; i < 46; i++) {
        ctx.globalAlpha = 0.4 + 0.35 * Math.sin(i + t / 1100);
        ctx.beginPath();
        ctx.arc(
          12 + ((i * 71) % 410) + Math.sin(i + t / 2300) * 23,
          500 - ((t / 90 + i * 61) % 500),
          1 + (i % 3) * 0.5,
          0,
          7,
        );
        ctx.fill();
      }
      quadro = requestAnimationFrame(pintar);
    }
    const ajustar = () => {
      cancelAnimationFrame(quadro);
      if (visivel && !document.hidden) quadro = requestAnimationFrame(pintar);
    };
    const observador = new IntersectionObserver(([e]) => {
      visivel = e.isIntersecting;
      ajustar();
    });
    observador.observe(c);
    document.addEventListener("visibilitychange", ajustar);
    window.addEventListener("pointermove", ponteiro);
    window.addEventListener("deviceorientation", inclinar);
    return () => {
      observador.disconnect();
      cancelAnimationFrame(quadro);
      document.removeEventListener("visibilitychange", ajustar);
      window.removeEventListener("pointermove", ponteiro);
      window.removeEventListener("deviceorientation", inclinar);
      mover(0, 0);
    };
  }, [pausa]);
  return (
    <>
      <Figura nome={escuro ? "fundo-noite" : "fundo-dia"} classe="iv-fundo" />
      <canvas ref={po} aria-hidden width="800" height="500" className="iv-po" />
    </>
  );
}

export function Cena({
  etapa,
  regiao,
  escolher,
  ativa,
  feliz,
  febre,
}: {
  etapa: string;
  regiao: string;
  escolher: (r: string) => void;
  ativa: (r: string) => boolean;
  feliz: boolean;
  febre: boolean;
}) {
  const areas = etapa === "Idade" ? roupas : etapa === "Mapa" ? mapa : corpo;
  const alvo = areas.find((a) => a[0] === regiao);
  const [toque, setToque] = useState("");
  const jogo = etapa === "Caso";
  const imagem =
    areas === mapa
      ? "mapa"
      : areas === roupas
        ? "roupinhas"
        : feliz
          ? "urso-melhor"
          : febre
            ? "urso-febre"
            : "urso";
  const Icone = areas === mapa ? MapPin : areas === roupas ? Shirt : etapa === "Exames" ? Files : Search;
  return (
    <section className="iv-cena" aria-label="Quarto da turma">
      <div className="iv-fala">
        <Icone />
        {jogo
          ? "Caso surpresa"
          : etapa === "Mural"
            ? "Mural de pistas"
            : areas === mapa
              ? "Explore o mapa"
              : areas === roupas
                ? "Escolha uma roupinha"
                : etapa === "Exames"
                  ? "Abra a gaveta de laudos"
                  : toque || regiao || "Toque no Bento"}
      </div>
      <Figura nome={feliz ? "gigi-comemora" : etapa === "Mural" ? "gigi-aponta" : "gigi-lupa"} classe="iv-gigi" />
      <div
        className={"iv-objeto " + (areas === corpo ? "iv-bento" : areas === mapa ? "iv-mapa" : "iv-roupas")}
        style={{
          transformOrigin: alvo ? alvo[1] + alvo[3] / 2 + "% " + (alvo[2] + alvo[4] / 2) + "%" : "center",
          transform: alvo && areas === corpo ? "scale(1.24)" : "none",
        }}
      >
        <Figura nome={imagem} />
        {!jogo &&
          etapa !== "Mural" &&
          areas.map(([r, x, y, w, h], i) => (
            <button
              key={r + i}
              aria-label={r}
              title={r}
              className="iv-alvo"
              aria-pressed={ativa(r)}
              style={{ left: x + "%", top: y + "%", width: w + "%", height: h + "%" }}
              onPointerEnter={() => setToque(r)}
              onPointerLeave={() => setToque("")}
              onFocus={() => setToque(r)}
              onBlur={() => setToque("")}
              onClick={() => {
                setToque("");
                escolher(r);
              }}
            >
              {areas !== roupas && <i>{areas === mapa ? r : ativa(r) ? "✓" : ""}</i>}
            </button>
          ))}
      </div>
      <div className="iv-mesa">
        <Figura nome="mesa" />
        {!jogo && (
          <button aria-label="Abrir gaveta de laudos" onClick={() => escolher("Exames")}>
            <Hand size={18} /> Laudos
          </button>
        )}
      </div>
    </section>
  );
}
