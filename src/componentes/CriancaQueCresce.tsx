import { useEffect, useRef, useState } from "react";
import { faseDaCrianca, fases } from "../arte/criancas/vacinas";
import { useTurma } from "./Turma";
import "./CriancaQueCresce.css";

export function CriancaQueCresce({ idadeMeses }: { idadeMeses: number }) {
  const atual = faseDaCrianca(idadeMeses);
  const pausa = useTurma()?.pausa;
  const ref = useRef<HTMLSpanElement>(null);
  const [visivel, mostrar] = useState(false);
  useEffect(() => {
    const observador = new IntersectionObserver(([item]) => mostrar(item.isIntersecting));
    observador.observe(ref.current!);
    return () => observador.disconnect();
  }, []);

  return <span ref={ref} className="crianca-cresce" aria-hidden="true" data-animar={visivel && !pausa}>
    {fases.map(f => <span key={f.meses} data-atual={f.meses === atual}>
      <img src={f.imagem} alt="" width="360" height="660" decoding="async" loading="lazy" />
      {f.olhos.map(([x,y]) => <i key={x} style={{
        left: x / 360 * 100 + "%", top: y / 660 * 100 + "%",
        width: f.largura / 360 * 100 + "%", rotate: f.angulo + "deg",
      }} />)}
    </span>)}
  </span>;
}
