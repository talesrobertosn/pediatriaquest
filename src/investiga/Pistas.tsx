import { useState } from "react";
import type { Grupo } from "../../nucleo/investiga";
import { filtros, gruposDaRegiao, tamanhos } from "./Cena";
export const etapas = ["Achados", "Idade", "Contexto", "Exames"];
export type Resposta = "Tem" | "Não tem" | "Não sei";
export type Escolhas = Record<string, Resposta>;
export const origem =
  "alguns livros relacionam certas doenças à origem da família; a doença pode ocorrer em qualquer pessoa";
export const normal = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export function Opcoes({
  id,
  valor,
  responder,
}: {
  id: string;
  valor?: Resposta;
  responder: (id: string, v: Resposta) => void;
}) {
  return (
    <div className="iv-opcoes">
      {(["Tem", "Não tem", "Não sei"] as const).map((v) => (
        <button key={v} aria-pressed={v === valor} onClick={() => responder(id, v)}>
          {v}
        </button>
      ))}
    </div>
  );
}
export function Pistas({
  grupos,
  etapa,
  regiao,
  busca,
  limpar,
  estado,
  responder,
  dia,
  discar,
}: {
  grupos: Grupo[];
  etapa: string;
  regiao: string;
  busca: string;
  limpar: () => void;
  estado: Escolhas;
  responder: (id: string, v: Resposta) => void;
  dia: number;
  discar: (n: number) => void;
}) {
  const [limite, mais] = useState(6);
  const filtro = normal(busca.trim());
  const faixa = tamanhos.indexOf(regiao);
  const categorias =
    etapa === "Idade"
      ? ["idade"]
      : etapa === "Exames"
        ? ["exame"]
        : regiao
          ? gruposDaRegiao(regiao)
          : etapa === "Contexto"
            ? ["lugar", "inicio", "familia"]
            : ["geral", "tempo"];
  const itens = (filtro ? grupos : categorias.map((id) => grupos.find((g) => g.id === id)!)).flatMap((g) => {
    const lista =
      !filtro && faixa >= 0 ? g.itens.slice([0, 2, 4, 6, 7][faixa], [2, 4, 6, 7, 8][faixa]) : g.itens;
    return lista
      .filter((i) =>
        filtro ? normal(i.rotulo).includes(filtro) : !filtros[regiao] || filtros[regiao].test(i.id),
      )
      .map((i) => ({ ...i, grupo: g.id }));
  });
  const caixa = ({ id, rotulo, grupo }: (typeof itens)[number]) =>
    grupo === "idade" ? (
      <button key={id} aria-pressed={!!estado[id]} onClick={() => responder(id, "Tem")}>
        {rotulo}
      </button>
    ) : (
      <fieldset key={id}>
        <legend>{rotulo}</legend>
        <Opcoes id={id} valor={estado[id]} responder={responder} />
      </fieldset>
    );
  const ancestral = itens.filter((i) => i.id.includes("ancestralidade"));
  const comuns = itens.filter((i) => !i.id.includes("ancestralidade"));
  return (
    <div className="iv-lista">
      <div className="iv-topo">
        <h3>
          {filtro ? "Resultados" : regiao || (etapa === "Achados" ? "Gerais" : etapa)} · {itens.length}
        </h3>
        {(regiao || filtro) && <button onClick={limpar}>Voltar</button>}
      </div>
      {!filtro && faixa === 0 && (
        <label>
          Dias de vida · {dia}
          <input type="range" min={0} max={29} value={dia} onChange={(e) => discar(+e.target.value)} />
        </label>
      )}
      {!filtro && faixa === 0 && (
        <p role="status">{grupos.find((g) => g.id === "idade")?.itens.find((i) => estado[i.id])?.rotulo}</p>
      )}
      {!itens.length && <p role="status">Nenhum achado encontrado.</p>}
      {(filtro || faixa !== 0) && comuns.slice(0, limite).map(caixa)}
      {limite < comuns.length && <button onClick={() => mais(limite + 6)}>Mais achados</button>}
      {!!ancestral.length && (
        <details>
          <summary>Ancestralidade opcional</summary>
          <p>{origem}</p>
          {ancestral.map(caixa)}
        </details>
      )}
    </div>
  );
}
