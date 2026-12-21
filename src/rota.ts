import { useEffect, useState } from "react";

/** Rota atual, lida do endereço depois do "#". Ex.: "#/calculadoras/apgar" vira ["calculadoras", "apgar"]. */
const ler = (): string[] => window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);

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
