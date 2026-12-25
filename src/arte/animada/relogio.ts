import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { aoDescansar, descansando, rolando } from "./descanso";

type Desenhar = (segundos: number) => void;
const ativos = new Set<Desenhar>();
let pedido = 0, espera = 0;
let ultimo = 0;
// Pedir quadro sem desenhar também refaz a página: entre um desenho e outro o relógio dorme.
// Os gestos são lentos: 24 quadros bastam. Aparelho que não acompanha passa a desenhar metade.
const normal = 1000 / 24, economico = 1000 / 12;
let intervalo = normal;
let combinado = 0, atrasos = 0;

/** Um quadro que atrasa mais de 34 ms é sinal de aparelho apertado. A conta esquece aos poucos. */
export const pesar = (soma: number, demora: number) => demora > 34 ? Math.min(40, soma + 1) : Math.max(0, soma - .25);

function quadro(agora: number) {
  pedido = 0;
  if (combinado) atrasos = pesar(atrasos, performance.now() - combinado);
  combinado = 0;
  if (atrasos >= 20) intervalo = economico;
  else if (!atrasos) intervalo = normal;
  // Durante a rolagem o aparelho cuida só da rolagem.
  if (rolando()) { ultimo = 0; return agendar(); }
  const passo = ultimo ? Math.min(120, agora - ultimo) / 1000 : 0;
  ultimo = agora;
  ativos.forEach(desenhar => desenhar(passo));
  agendar();
}

function agendar() {
  if (document.hidden || !ativos.size || descansando()) {
    clearTimeout(espera);
    cancelAnimationFrame(pedido);
    pedido = espera = ultimo = combinado = 0;
  } else if (!pedido && !espera) {
    // O pedido sai um pouco antes: a tela ainda demora até um quadro para chamar.
    const prazo = Math.max(0, intervalo - 8);
    const hora = performance.now() + prazo;
    espera = window.setTimeout(() => {
      espera = 0;
      combinado = hora;
      pedido = requestAnimationFrame(quadro);
    }, prazo);
  }
}

aoDescansar(agendar);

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
