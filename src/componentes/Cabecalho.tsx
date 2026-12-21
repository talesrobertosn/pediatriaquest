import { useEffect, useState } from "react";

const itens: Array<[string, string]> = [
  ["treinar", "Treinar"],
  ["calculadoras", "Calculadoras"],
  ["resumos", "Resumos"],
  ["cronograma", "Cronograma"],
  ["desempenho", "Desempenho"],
  ["menu", "Menu"]
];

const temaInicial = (): "claro" | "escuro" => {
  const salvo = window.localStorage.getItem("ped-tema");
  if (salvo === "claro" || salvo === "escuro") return salvo;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro";
};

export const Cabecalho = ({ atual }: { atual: string }) => {
  const [tema, setTema] = useState<"claro" | "escuro">(temaInicial);
  useEffect(() => {
    document.documentElement.dataset.tema = tema;
  }, [tema]);
  const trocar = () => {
    const novo = tema === "claro" ? "escuro" : "claro";
    window.localStorage.setItem("ped-tema", novo);
    setTema(novo);
  };
  return (
    <header className="cabecalho">
      <div className="cabecalho-dentro">
        <a className="marca" href="#/">Ped <span>Questões</span></a>
        <nav className="nav-topo" aria-label="Principal">
          {itens.map(([id, nome]) => (
            <a key={id} href={"#/" + id} aria-current={atual === id ? "page" : undefined}>{nome}</a>
          ))}
        </nav>
        <button type="button" className="botao-tema" onClick={trocar} aria-pressed={tema === "escuro"}>
          {tema === "claro" ? "Modo noite" : "Modo dia"}
        </button>
      </div>
    </header>
  );
};
