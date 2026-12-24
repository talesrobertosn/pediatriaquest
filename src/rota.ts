import { useEffect, useState } from "react";

export const rotaDoEndereco=()=>location.hash || "#/"+location.pathname.slice(import.meta.env.BASE_URL.length).replace(/(index\.html|\/)$/,"");

/** O que vem depois do "#", separado em caminho e consulta. Ex.: "#/treinar?situacao=erradas". */
const partes = (): [string, string] => {
  const hash = rotaDoEndereco().replace(/^#\/?/, "");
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
    // Voltar entre duas páginas sem fragmento não dispara hashchange.
    const aoVoltar=()=>{if(!location.hash)aoMudar()};
    window.addEventListener("popstate",aoVoltar);
    return () => {
      window.removeEventListener("hashchange",aoMudar);
      window.removeEventListener("popstate",aoVoltar);
    };
  }, []);
  return rota;
};

/** O login e o cadastro são o mesmo formulário. Desmontá-lo ao voltar apaga o recado de confirmação da Gigi. */
export const chaveDaPagina=(rota:string[])=>rota[0]==="conta"&&rota[1]==="criar"?"conta":rota.join("/");
