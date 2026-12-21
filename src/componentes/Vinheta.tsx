import { useEffect, useState } from "react";
import type { Quem } from "./Personagem";

export type Cena = "leitura" | "consulta" | "jardim";
const imagens = import.meta.glob("../arte/turma/{leitura,consulta,jardim}-*.webp", {
  eager: true, import: "default"
}) as Record<string, string>;

export function Vinheta({ quem, cena, pausa, reacao = 0 }: {
  quem: Quem; cena: Cena; pausa: boolean; reacao?: number
}) {
  const [segundo, trocar] = useState(false);
  useEffect(() => {
    let timer: number;
    const expressao = () => {
      trocar(true);
      timer = window.setTimeout(() => {
        trocar(false);
        timer = window.setTimeout(expressao, 4200 + Math.random() * 5200);
      }, quem === "tata" ? 2100 : 1400);
    };
    trocar(false);
    if (pausa) return;
    if (reacao) expressao();
    else timer = window.setTimeout(expressao, {gigi:2300, pepe:3100, tata:4900}[quem]);
    return () => clearTimeout(timer);
  }, [quem, cena, pausa, reacao]);

  return <img className="vinheta" alt="" draggable={false}
    src={imagens[`../arte/turma/${cena}-${quem}-${Number(!segundo)}.webp`]} />;
}
