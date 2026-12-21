const objetos = ["treinar", "resumos", "cronograma", "desempenho", "calculadoras", "emergencia",
  "vacinas", "sobre", "creditos", "hidratacao", "apgar", "pecarn", "taxa", "crescimento", "plantao", "livro"];

export function Objeto({id}: {id: string}) {
  const icones:Record<string,string> = {"minha-pagina":"sobre",conquistas:"desempenho",revisao:"cronograma",favoritas:"livro",erros:"resumos",temas:"desempenho"};
  const i = objetos.findIndex(k => (icones[id] ?? id).startsWith(k));
  const n = i < 0 ? 14 : i;
  return <span aria-hidden="true" className="objeto" style={{
    backgroundPosition: (n % 4) * 100 / 3 + "% " + Math.floor(n / 4) * 100 / 3 + "%"
  }} />;
}
