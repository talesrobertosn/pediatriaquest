import {useEffect, useRef, type ComponentPropsWithoutRef} from "react";
import {useTurma} from "./Turma";
import {repertorio, sortear, type Cena} from "./repertorio";

type Props = ComponentPropsWithoutRef<"img"> & {
  cena: Cena;
  quieto?: boolean;
  alt: string;
  width: number | string;
  height: number | string;
  fetchpriority?: string;
};

const daTurma=(src="")=>/(?:^|[-_/])(gigi|pepe|tata)(?=[-_.])/.exec(src.slice(src.lastIndexOf("/")+1))?.[1];

/** Só os recortes da turma passam por aqui. Sem relógio nem renderizações por quadro. */
export function Retrato({cena, quieto, ...imagem}: Props) {
  const ref = useRef<HTMLImageElement>(null);
  const pausa = (useTurma()?.pausa ?? true) || quieto;
  useEffect(() => {
    const foto = ref.current;
    if (!foto || pausa) return;
    const unico = foto.closest(".nav-link__guia,.navegacao-mobile__icone,.cota-topo,.resultado-topo,.pn-marca");
    let ultimo = "";
    let visivel = false;
    const proximo = () => {
      ultimo = sortear(repertorio[cena], ultimo);
      const base = unico ? 3.2 : cena === "descanso" ? 8 : cena === "leitura" ? 7 : 5;
      foto.style.setProperty("--turma-tempo", (base + Math.random() * 2) + "s");
      foto.style.setProperty("--turma-gesto", "turma-" + ultimo);
    };
    const atualizar = () => {
      const ativo = visivel && !document.hidden;
      if (ativo && !ultimo) proximo();
      foto.style.setProperty("--turma-estado", ativo ? "running" : "paused");
    };
    const terminou = (evento: AnimationEvent) => {
      if (!unico && evento.animationName === "turma-" + ultimo) proximo();
    };
    const observador = new IntersectionObserver(([entrada]) => {
      visivel = entrada.isIntersecting;
      atualizar();
    });
    observador.observe(foto);
    document.addEventListener("visibilitychange", atualizar);
    foto.addEventListener("animationend", terminou);
    return () => {
      observador.disconnect();
      document.removeEventListener("visibilitychange", atualizar);
      foto.removeEventListener("animationend", terminou);
      for (const chave of ["tempo","gesto","estado"]) foto.style.removeProperty("--turma-" + chave);
    };
  }, [cena, pausa, imagem.src]);
  return <img {...imagem} ref={ref} data-turma={daTurma(imagem.src)} data-retrato={pausa ? undefined : cena}
    alt={imagem.alt} width={imagem.width} height={imagem.height} decoding="async"
    loading={imagem.fetchpriority === "high" ? "eager" : "lazy"}/>;
}
