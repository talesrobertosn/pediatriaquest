import type { Fala } from "./conversa";

// Ordem das células da folha falas.webp, da esquerda para a direita.
export const poses = ["bola","resmungo","bocejo","oculos","meia","ambulancia"] as const;
export function poseDaFala(fala: Fala): typeof poses[number] | null {
  if (fala.quem === "tata") {
    if (fala.dorme) return "bola";
    if (fala.gesto === "surpresa") return "bocejo";
    return "resmungo";
  }
  if (fala.quem === "gigi") return fala.dica ? "oculos" : null;
  if (/\bmeias?\b/i.test(fala.texto)) return "meia";
  if (/ambulância|sirene|\buiu\b|\bpi, pi/i.test(fala.texto)) return "ambulancia";
  return null;
}
