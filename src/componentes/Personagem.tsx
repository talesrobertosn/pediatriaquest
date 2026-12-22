import { useEffect, useState } from "react";
import { useTurma } from "./Turma";
const arquivos = import.meta.glob("../arte/turma/{retrato,soneca,esconde,pensando,aceno,festa}-*.webp", { eager: true, import: "default" }) as Record<string, string>;
const poses = {aceno:"Acenar", festa:"Comemorar", pensando:"Pensar", esconde:"Esconder", soneca:"Cochilar", retrato:"Olhar"};
const descricoes = { pepe: "Pepê, o bebê", gigi: "Gigi, a girafa", tata: "Tatá, o tatu-bola" } as const;

export type Quem = keyof typeof descricoes;
export const movimentosDe = (quem: Quem) => Object.entries(poses).map(([id,nome]) => ({
  id,nome,url: arquivos[`../arte/turma/${id}-${quem}.webp`]
}));

export function Personagem({quem, movimento="retrato", tamanho=160, descrever=false, quieto=false}: {
  quem: Quem; movimento?: string; tamanho?: number; descrever?: boolean; quieto?: boolean
}) {
  const pausa = useTurma().pausa || quieto;
  const [descanso, descansar] = useState(false);
  useEffect(() => {
    descansar(false);
    if (pausa || movimento === "retrato") return;
    let timer: number;
    function alternar(repouso: boolean) {
      descansar(repouso);
      timer = window.setTimeout(() => alternar(!repouso), repouso ? 950 : 4800);
    }
    alternar(false);
    return () => clearTimeout(timer);
  }, [pausa, movimento, quem]);
  const gestos = movimentosDe(quem);
  const atual = gestos.find(g => g.id === (descanso ? "retrato" : movimento)) ?? gestos[0];
  return <img className="personagem" src={atual.url} width={tamanho} height={tamanho}
    alt={descrever ? descricoes[quem] : ""} draggable={false} decoding="async" loading="lazy"/>;
}
