const itens: Array<[string, string]> = [
  ["", "Início"],
  ["treinar", "Treinar"],
  ["calculadoras", "Calculadoras"],
  ["resumos", "Resumos"],
  ["menu", "Menu"]
];

export const BarraCelular = ({ atual }: { atual: string }) => (
  <nav className="barra-celular" aria-label="Principal, celular">
    {itens.map(([id, nome]) => (
      <a key={id} href={"#/" + id} aria-current={atual === id ? "page" : undefined}>{nome}</a>
    ))}
  </nav>
);
