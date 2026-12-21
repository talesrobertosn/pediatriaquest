import { useLayoutEffect, useRef } from "react";
import { BookOpen, CalendarDays, ChartNoAxesColumn, ClipboardList, House, LayoutGrid, Calculator, HeartPulse, Syringe, Info, LibraryBig, type LucideIcon } from "lucide-react";
import { Personagem } from "./Personagem";
import { useTurma } from "./Turma";

const icones: Record<string, LucideIcon> = {
  "": House, treinar: ClipboardList, calculadoras: Calculator, resumos: BookOpen,
  cronograma: CalendarDays, desempenho: ChartNoAxesColumn, menu: LayoutGrid,
  emergencia: HeartPulse, vacinas: Syringe, sobre: Info, creditos: LibraryBig
};

export function Icone({ id }: { id: string }) {
  const Desenho = icones[id] ?? BookOpen;
  return <Desenho size={21} aria-hidden="true" strokeWidth={2.1} />;
}

export function Navegacao({ atual, celular = false }: { atual: string; celular?: boolean }) {
  const itens = celular ? ["", "treinar", "calculadoras", "resumos", "menu"] :
    ["treinar", "calculadoras", "resumos", "cronograma", "desempenho", "menu"];
  const nomes = celular ? ["Início", "Treinar", "Cálculos", "Resumos", "Menu"] :
    ["Treinar", "Calculadoras", "Resumos", "Cronograma", "Desempenho", "Menu"];
  const nav = useRef<HTMLElement>(null);
  const guiaRef = useRef<HTMLSpanElement>(null);
  const { guia, pausa } = useTurma();
  const selecionado = atual && !itens.includes(atual) ? "menu" : atual;
  useLayoutEffect(() => {
    const barra = nav.current!;
    const ator = guiaRef.current!;
    const situar = () => {
      const link = barra.querySelector<HTMLElement>("[aria-current]");
      if (!link) { ator.style.visibility = "hidden"; return; }
      const novo = link.offsetLeft + link.offsetWidth / 2;
      ator.style.left = novo + "px";
      ator.style.visibility = "visible";
    };
    situar();
    const observer = new ResizeObserver(situar);
    observer.observe(barra);
    return () => observer.disconnect();
  }, [selecionado]);
  return <nav ref={nav} className={celular ? "barra-celular" : "nav-topo"} aria-label={celular ? "Principal, celular" : "Principal"}>
    {itens.map((id,i) => <a key={id} href={"#/" + id} aria-current={selecionado === id ? "page" : undefined}>
      {celular && <Icone id={id} />}{nomes[i]}
    </a>)}
    <span className="guia-nav" ref={guiaRef}><Personagem quem={guia} tamanho={34} quieto={pausa} movimento="retrato" /></span>
  </nav>;
}
