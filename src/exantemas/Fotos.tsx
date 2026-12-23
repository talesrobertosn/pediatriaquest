import { useRef, useState } from "react";
import { X, ZoomIn } from "lucide-react";
import { Pintura } from "./Evolucao";
import type { Ficha } from "./modelo";

type Foto = NonNullable<Ficha["figuras"]>[number];
export const fotoDe = (f: Foto) => import.meta.env.BASE_URL + "figuras/" + f.arquivo;
/** Gráfico do livro (curva, linha do tempo): entra na galeria, mas não serve de miniatura da doença. */
export const grafico = (f: Foto) => /-(evolucao|fases|marcos)-/.test(f.arquivo);
export const capa = (d: Ficha) => d.figuras?.find((f) => !grafico(f));

/** Foto do livro; sem foto, a distribuição na pintura (cartão grande) ou a textura da lesão (lista). */
export function Miniatura({ d, grande }: { d: Ficha; grande?: boolean }) {
  const f = capa(d),
    corpo = !f && grande && !!d.corpo;
  return (
    <span className={"ex-mini" + (corpo ? " ex-mini-corpo" : f ? "" : " ex-mini-pele " + d.grupo)} aria-hidden="true">
      {f ? <img src={fotoDe(f)} alt="" width="84" height="104" loading="lazy" decoding="async" /> : corpo && <Pintura d={d} />}
    </span>
  );
}

export function Fotos({ figuras }: { figuras: Foto[] }) {
  const [n, escolher] = useState(0);
  const janela = useRef<HTMLDialogElement>(null);
  const f = figuras[n] ?? figuras[0];
  return (
    <div className="ex-fotos">
      <figure>
        <button className="ex-foto" aria-label="Ampliar a imagem" onClick={() => janela.current?.showModal()}>
          <img src={fotoDe(f)} alt={f.legenda} width="640" height="480" fetchPriority="high" decoding="async" />
          <span>
            <ZoomIn size={15} aria-hidden /> Ampliar
          </span>
        </button>
        <figcaption>{f.legenda}</figcaption>
      </figure>
      {figuras.length > 1 && (
        <div className="ex-tiras" role="group" aria-label="Imagens">
          {figuras.map((x, i) => (
            <button
              key={x.arquivo}
              aria-pressed={x === f}
              aria-label={"Imagem " + (i + 1) + ". " + x.legenda}
              onClick={() => escolher(i)}
            >
              <img src={fotoDe(x)} alt="" width="58" height="58" loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      )}
      <dialog ref={janela} className="ex-lupa" aria-label="Imagem ampliada" onClick={() => janela.current?.close()}>
        <button aria-label="Fechar">
          <X size={20} aria-hidden />
        </button>
        <img src={fotoDe(f)} alt={f.legenda} width="900" height="675" loading="lazy" decoding="async" />
        <p>{f.legenda}</p>
      </dialog>
    </div>
  );
}
