import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { href } from "../componentes/portal/rotas";
import { novidades, novo } from "./novidades";

export function FaixaNovidades() {
  const faixa = useRef<HTMLDivElement>(null);
  function mover(sentido: number) {
    const el = faixa.current!;
    const passo = el.children[1].getBoundingClientRect().left - el.children[0].getBoundingClientRect().left;
    const fim = el.scrollWidth - el.clientWidth;
    el.scrollLeft = sentido > 0 && el.scrollLeft >= fim - 1 ? 0 :
      sentido < 0 && el.scrollLeft <= 1 ? fim : el.scrollLeft + sentido * passo;
  }
  return <section className="ini-novidades" aria-labelledby="titulo-novidades">
    <header>
      <h2 id="titulo-novidades">Novidades</h2>
      <button aria-label="Novidade anterior" onClick={() => mover(-1)}><ChevronLeft/></button>
      <button aria-label="Próxima novidade" onClick={() => mover(1)}><ChevronRight/></button>
    </header>
    <div ref={faixa}>
      {novidades.map(n => <a key={n.titulo} href={href(n.destino)}>
        <span className="ini-capa"><img src={n.capa} alt="" decoding="async" loading="lazy" width="612" height="304"/></span>
        <span><small>{n.categoria}</small>{novo(n.data) && <b>Novo</b>}</span>
        <strong>{n.titulo}</strong>
        {n.frase}
      </a>)}
    </div>
  </section>;
}
