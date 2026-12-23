import { useEffect, useLayoutEffect, useRef, useState } from "react";

type Desenhar = (segundos: number) => void;
const ativos = new Set<Desenhar>();
let pedido = 0;
let ultimo = 0;
let proximo = 0;
const intervalo = 1000 / 30;

function quadro(agora: number) {
  pedido = 0;
  // Mantém a fase mesmo em monitores de 60, 90 ou 120 Hz.
  if (agora + 1 < proximo) return agendar();
  proximo = (proximo && agora - proximo < intervalo ? proximo : agora) + intervalo;
  const passo = ultimo ? Math.min(64, agora - ultimo) / 1000 : 0;
  ultimo = agora;
  ativos.forEach(desenhar => desenhar(passo));
  agendar();
}

function agendar() {
  if (document.hidden || !ativos.size) {
    cancelAnimationFrame(pedido);
    pedido = ultimo = proximo = 0;
  } else if (!pedido) pedido = requestAnimationFrame(quadro);
}

/** Cada ator guarda o próprio tempo. Voltar à aba ou rolar não pula o gesto. */
export function usePalco(pausa: boolean, desenhar: Desenhar) {
  const ref = useRef<HTMLSpanElement>(null);
  const [visivel, mostrar] = useState(false);
  // O que já nasce na tela pede o desenho na hora: o observador avisa tarde enquanto a página ainda monta.
  useLayoutEffect(() => {
    const {top, bottom} = ref.current!.getBoundingClientRect();
    if (bottom > 0 && top < innerHeight) mostrar(true);
  }, []);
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
