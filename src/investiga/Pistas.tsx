import { Check, X } from "lucide-react";
import { classificar, pesos, type Doenca, type Grupo } from "../../nucleo/investiga";

export type Resposta = "Tem" | "Não tem" | "Não sei";
export type Escolhas = Record<string, Resposta>;
export const normal = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Nomes curtos dos grupos, na ordem em que o exame costuma andar. */
export const sistemas: Record<string, string> = {
  geral: "Estado geral",
  tempo: "Tempo",
  respiratorio: "Respiração",
  cabeca: "Cabeça e pescoço",
  coracao: "Circulação",
  barriga: "Abdome",
  urina: "Urina e genitais",
  pele: "Pele",
  ossos: "Ossos e juntas",
  nervoso: "Neurológico",
  inicio: "Antecedentes",
  lugar: "Onde vive",
  familia: "Família",
  exame: "Exames",
};
export const queixas: [string, string][] = [
  ["febre", "Febre"],
  ["tosse", "Tosse"],
  ["esforco-para-respirar", "Falta de ar"],
  ["chiado", "Chiado"],
  ["dor-de-garganta", "Dor de garganta"],
  ["dor-de-ouvido", "Dor de ouvido"],
  ["vomitos", "Vômitos"],
  ["diarreia", "Diarreia"],
  ["dor-abdominal", "Dor abdominal"],
  ["exantema-vermelho-com-manchas-e-papulas", "Manchas na pele"],
  ["manchas-roxas", "Manchas roxas"],
  ["ictericia", "Icterícia"],
  ["palidez", "Palidez"],
  ["dor-de-cabeca", "Dor de cabeça"],
  ["convulsao-com-febre", "Convulsão com febre"],
  ["convulsao-sem-febre", "Convulsão sem febre"],
  ["dor-ou-ardor-para-urinar", "Ardor ao urinar"],
  ["edema-generalizado", "Edema"],
  ["manca-ou-nao-apoia-a-perna", "Manca"],
  ["nao-ganha-peso", "Não ganha peso"],
];

/** Antes dos três achados o motor ainda não pergunta: aqui vale o que mais aparece nas doenças que já combinam. */
export function primeirasPerguntas(banco: Doenca[], estado: Escolhas, idades: string[]) {
  const sim = Object.keys(estado).filter((i) => estado[i] === "Tem");
  const queixa = sim.some((i) => !idades.includes(i));
  if (!queixa) return [];
  const conta = new Map<string, number>();
  for (const h of classificar(banco, sim).hipoteses.slice(0, 12))
    for (const a of h.faltam)
      if (!estado[a.id] && !a.id.includes("ancestralidade"))
        conta.set(a.id, (conta.get(a.id) ?? 0) + pesos[a.peso]);
  return [...conta].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map((a) => a[0]).slice(0, 5);
}

export function Pistas({
  grupos,
  sistema,
  busca,
  estado,
  responder,
}: {
  grupos: Grupo[];
  sistema: string;
  busca: string;
  estado: Escolhas;
  responder: (id: string, v: Resposta) => void;
}) {
  const filtro = normal(busca.trim());
  const itens = grupos
    .filter((g) => g.id !== "idade" && (filtro ? true : g.id === sistema))
    .flatMap((g) => g.itens)
    .filter((i) => !i.id.includes("ancestralidade") && (!filtro || normal(i.rotulo).includes(filtro)));
  if (!itens.length) return <p role="status">Nenhum achado encontrado.</p>;
  return (
    <ul className="iv-achados">
      {itens.map((i) => (
        <li key={i.id} data-resposta={estado[i.id]}>
          <span id={"iv-" + i.id}>{i.rotulo}</span>
          <span role="group" aria-labelledby={"iv-" + i.id}>
            <button aria-pressed={estado[i.id] === "Tem"} onClick={() => responder(i.id, "Tem")}>
              <Check size={15} aria-hidden /> Tem
            </button>
            <button aria-pressed={estado[i.id] === "Não tem"} onClick={() => responder(i.id, "Não tem")}>
              <X size={15} aria-hidden /> Não tem
            </button>
          </span>
        </li>
      ))}
    </ul>
  );
}
