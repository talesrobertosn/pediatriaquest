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

  const detalhe = cena==="leitura" ? {gigi:"brilho",pepe:"risada",tata:"sonho"}[quem] :
    cena==="consulta" ? "pulso" : "brilho";
  return <span className="momento" data-ator={quem} data-parado={pausa} data-reacao={segundo}>
    {[1,0].map(i=><img className="vinheta" key={i} alt="" draggable={false}
      src={imagens[`../arte/turma/${cena}-${quem}-${i}.webp`]} width={420} height={420} decoding="async" {...{fetchpriority:i===1?"high":"low"}}/>)}
    {/* A animação fica no span: em svg ela não vai para a placa de vídeo, e a página toda era refeita a cada quadro. */}
    <span aria-hidden="true" className={"detalhe-cena "+detalhe}><svg viewBox="0 0 48 48">
      {detalhe==="pulso" ? <path d="M24 41C18 35 3 25 4 15C5 3 20 2 24 13C29 2 43 3 44 15C45 24 32 35 24 41Z" fill="#fc8662"/> :
       detalhe==="risada" ? <path d="M6 27Q20 24 25 10M18 38Q36 35 40 21" fill="none" stroke="#ffeab3" strokeLinecap="round" strokeWidth="5"/> :
       detalhe==="sonho" ? <path d="M32 4Q14 32 46 32A21 21 0 1 1 32 4" fill="#ffe5a9"/> :
       <path d="M24 0Q26 21 46 23Q26 26 24 47Q21 26 1 23Q21 21 24 0" fill="#fff4b6"/>}
    </svg></span>
  </span>;
}
