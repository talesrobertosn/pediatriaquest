import { useEffect, useState } from "react";

/** O que vem depois do "#", separado em caminho e consulta. Ex.: "#/treinar?situacao=erradas". */
const partes = (): [string, string] => {
  const hash = window.location.hash.replace(/^#\/?/, "");
  const corte = hash.indexOf("?");
  // O atlas lê a própria consulta e recomeça quando ela muda: para ele o endereço fica inteiro.
  return corte < 0 || hash.startsWith("atlas?") ? [hash, ""] : [hash.slice(0, corte), hash.slice(corte + 1)];
};
const decodificar = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

/** Rota atual, lida do endereço depois do "#". Ex.: "#/calculadoras/apgar" vira ["calculadoras", "apgar"]. */
const ler = (): string[] => partes()[0].split("/").filter(Boolean).map(decodificar);
/** A consulta do endereço (depois do "?"): filtros que chegam prontos por um link. */
export const lerConsulta = () => new URLSearchParams(partes()[1]);
/** Troca só a consulta, sem criar página nova no histórico nem mexer na rolagem. */
export function trocarConsulta(consulta: string) {
  const alvo = "#/" + partes()[0].replace(/\/+$/, "") + (consulta ? "?" + consulta : "");
  if (window.location.hash !== alvo) window.history.replaceState(window.history.state, "", alvo);
}

export const useRota = (): string[] => {
  const [rota, setRota] = useState<string[]>(ler);
  useEffect(() => {
    const aoMudar = () => {
      setRota(ler());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", aoMudar);
    return () => window.removeEventListener("hashchange", aoMudar);
  }, []);
  return rota;
};
