import { useEffect, useState, type RefObject } from "react";
import { useBalao } from "./conversa";
import { poseDaFala, poses } from "./poseDaFala";
import folha from "../arte/animada/falas.webp";
import "./poseDaTurma.css";

let pintura: HTMLImageElement | undefined;

// Conserva o gesto anterior enquanto a folha do primeiro toque chega.
export function usePoseDaTurma(ref: RefObject<HTMLElement>, pausa: boolean) {
  const balao = useBalao();
  const pose = !pausa && balao?.gesticula && balao.ancora === ref.current
    ? poseDaFala(balao.fala) : null;
  const [pronta, mostrar] = useState(false);
  useEffect(() => {
    if (!pose || pronta) return;
    let ativo = true;
    if (!pintura) {
      pintura = new Image();
      pintura.src = folha;
    }
    const imagem = pintura;
    imagem.decode().then(() => {
      if (ativo) mostrar(true);
    }).catch(() => {
      if (pintura === imagem) pintura = undefined;
    });
    return () => { ativo = false; };
  }, [pose, pronta]);
  if (!pose || !pronta) return null;
  const i = poses.indexOf(pose);
  return <span key={balao?.vez} className="pose-fala" data-pose={pose} aria-hidden="true"
    style={{backgroundImage:"url("+folha+")",backgroundPosition:(i%3)*50+"% "+(i<3?0:100)+"%"}}/>;
}
