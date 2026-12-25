import rioDia from "../arte/cenarios/rio-dia.webp";
import rioNoite from "../arte/cenarios/rio-noite.webp";
import marDia from "../arte/cenarios/aquario-dia.webp";
import marNoite from "../arte/cenarios/aquario-noite.webp";
import rioDiaMini from "../arte/cenarios/mini/rio-dia.webp";
import rioNoiteMini from "../arte/cenarios/mini/rio-noite.webp";
import marDiaMini from "../arte/cenarios/mini/aquario-dia.webp";
import marNoiteMini from "../arte/cenarios/mini/aquario-noite.webp";
import rioDiaCel from "../arte/cenarios/rio-dia-cel.webp";
import rioNoiteCel from "../arte/cenarios/rio-noite-cel.webp";
import marDiaCel from "../arte/cenarios/aquario-dia-cel.webp";
import marNoiteCel from "../arte/cenarios/aquario-noite-cel.webp";
import { larguraViagem, tamanhosViagem } from "./cenarioInicio";
import { useEffect, useRef, useState } from "react";
import "./viagem.css";

export function Viagem({rio, escuro}: {rio: boolean; escuro: boolean}) {
  const ref = useRef<HTMLDivElement>(null);
  const [ativa, ativar] = useState(false);
  useEffect(() => {
    const obs = new IntersectionObserver(([entrada]) => ativar(entrada.isIntersecting));
    obs.observe(ref.current!);
    return () => obs.disconnect();
  }, []);
  const fundo = rio ? (escuro ? rioNoite : rioDia) : (escuro ? marNoite : marDia);
  const cel = rio ? (escuro ? rioNoiteCel : rioDiaCel) : (escuro ? marNoiteCel : marDiaCel);
  const mini = rio ? (escuro ? rioNoiteMini : rioDiaMini) : (escuro ? marNoiteMini : marDiaMini);
  return <div ref={ref} className="viagem" aria-hidden="true" data-ativa={ativa}>
    <div className="viagem-pintura">
      <img decoding="async" srcSet={`${cel} ${larguraViagem}w, ${fundo} 1664w`} sizes={tamanhosViagem} src={fundo} style={{background: `url("${mini}") 0 0 / 100% 100% no-repeat`}} width="1664" height="936" alt="" draggable={false} {...{fetchpriority:"high"}}/>
      <span className="viagem-luz"/>
      {Array.from({length: 16}, (_, i) => <span key={i} className={rio ? "cintilacao" : "bolha"}
        style={{left: (rio ? 43 + i*17%45 : 52 + i*13%37)+"%", top:(rio ? 42 + i*7%6 : 45 - i%4)+"%",
          animationDelay: -i*1.37+"s", animationDuration: (rio ? 2.4+i%4*.45 : 4+i%5*.63)+"s"}}/>)}
    </div>
  </div>;
}
