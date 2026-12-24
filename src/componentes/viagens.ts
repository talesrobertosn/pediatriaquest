import { faixaInicio } from "./cenarioInicio";

/** A abertura em vite.config.ts lê esta mesma lista para adiantar a pintura certa. */
export const ciclo = ["observatorio", "rio", "quarto", "aquario"] as const;
export type LugarInicio = typeof ciclo[number];

export function viagem(agora: number, busca = "") {
  const { proxima } = faixaInicio(agora);
  const previa = new URLSearchParams(busca).get("cenario");
  const indice = Math.floor((agora - Date.UTC(2026, 0, 1, 3)) / 7_200_000);
  const cenario = ciclo.find(nome => nome === previa) ?? ciclo[(indice % 4 + 4) % 4];
  return { cenario, proxima };
}
