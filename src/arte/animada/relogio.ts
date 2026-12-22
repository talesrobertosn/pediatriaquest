import { useEffect, useRef, useState } from "react";

type Desenhar = (segundos: number) => void;
const ativos = new Set<Desenhar>();
let pedido = 0;
let ultimo = 0;

function quadro(agora: number) {
  pedido = 0;
  const passo = ultimo ? Math.min(64, agora - ultimo) / 1000 : 0;
  ultimo = agora;
  ativos.forEach(desenhar => desenhar(passo));
  agendar();
}

function agendar() {
  if (document.hidden || !ativos.size) {
    cancelAnimationFrame(pedido);
    pedido = ultimo = 0;
  } else if (!pedido) pedido = requestAnimationFrame(quadro);
}

/** Cada ator guarda o próprio tempo. Voltar à aba ou rolar não pula o gesto. */
export function usePalco(pausa: boolean, desenhar: Desenhar) {
  const ref = useRef<HTMLSpanElement>(null);
  const [visivel, mostrar] = useState(false);
  useEffect(() => {
    const observador = new IntersectionObserver(([item]) => mostrar(item.isIntersecting));
    observador.observe(ref.current!);
    return () => observador.disconnect();
  }, []);
  useEffect(() => {
    if (!visivel || pausa || ref.current?.closest(".iv-jogo .iv-cena")) return;
    ativos.add(desenhar);
    document.addEventListener("visibilitychange", agendar);
    agendar();
    return () => {
      ativos.delete(desenhar);
      if (!ativos.size) document.removeEventListener("visibilitychange", agendar);
      agendar();
    };
  }, [pausa, visivel, desenhar]);
  return { ref, visivel };
}
