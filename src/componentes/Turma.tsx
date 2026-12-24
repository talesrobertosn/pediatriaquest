import "./gestos.css";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Quem } from "./Personagem";

export const nomes = { pepe: "Pepê", gigi: "Gigi", tata: "Tatá" };
export const amigos: Quem[] = ["gigi", "pepe", "tata"];

function usePreferencias() {
  const [escuro, mudarLuz] = useState(() => {
    const tema = localStorage.getItem("ped-tema");
    return tema === "escuro";
  });
  useEffect(() => {
    const sincronizar = (evento: StorageEvent) => {
      if (evento.key === "ped-tema" || evento.key === null) mudarLuz(evento.newValue === "escuro");
    };
    window.addEventListener("storage", sincronizar);
    return () => window.removeEventListener("storage", sincronizar);
  }, []);
  const [pausa, pausar] = useState(() => localStorage.getItem("ped-pausa") === "sim" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [guia, escolher] = useState<Quem>(() =>
    amigos.find(a => a === localStorage.getItem("ped-guia")) ?? "gigi");

  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const reduzir = () => { if (media.matches) pausar(true); };
    media.addEventListener("change", reduzir);
    return () => media.removeEventListener("change", reduzir);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.tema = escuro ? "escuro" : "claro";
    document.documentElement.dataset.pausa = String(pausa);
  }, [escuro, pausa]);
  return { escuro, pausa, guia, sossego: false,
    trocar() {
      localStorage.setItem("ped-tema", escuro ? "claro" : "escuro");
      mudarLuz(!escuro);
    },
    parar(valor: boolean) {
      localStorage.setItem("ped-pausa", valor ? "sim" : "nao");
      pausar(valor || matchMedia("(prefers-reduced-motion: reduce)").matches);
    },
    acompanhar(quem: Quem) {
      localStorage.setItem("ped-guia", quem);
      escolher(quem);
    }
  };
}

const Contexto = createContext<ReturnType<typeof usePreferencias> | null>(null);
export function Turma({ children }: { children: ReactNode }) {
  const estado = usePreferencias();
  return <Contexto.Provider value={estado}>{children}</Contexto.Provider>;
}
export const useTurma = () => useContext(Contexto)!;
/** Sossega a turma num trecho da página (durante uma questão), sem mexer na preferência guardada. */
export function Sossego({ ativo, children }: { ativo: boolean; children: ReactNode }) {
  const estado = useTurma();
  return <Contexto.Provider value={ativo ? { ...estado, pausa: true, sossego: true } : estado}>{children}</Contexto.Provider>;
}
