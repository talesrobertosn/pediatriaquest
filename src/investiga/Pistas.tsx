import { useState } from "react";
import type { Grupo } from "../../nucleo/investiga";
import { filtros, gruposDaRegiao, locais, regioes, tamanhos } from "./Cena";
export const etapas = ["Bento", "Idade", "Mapa", "Exames", "Mural"];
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
  escolher,
  estado,
  responder,
  dia,
  discar,
}: {
  grupos: Grupo[];
  etapa: string;
  regiao: string;
  escolher: (r: string) => void;
  estado: Escolhas;
  responder: (id: string, v: Resposta) => void;
  dia: number;
  discar: (n: number) => void;
}) {
  const [busca, buscar] = useState("");
  const lista = etapa === "Lista";
  const filtro = normal(busca.trim());
  const regioesAtuais = etapa === "Mapa" ? locais : etapa === "Idade" ? tamanhos : regioes;
  const categorias = lista
    ? grupos
    : grupos.filter((g) =>
        etapa === "Idade"
          ? g.id === "idade"
          : etapa === "Exames"
            ? g.id === "exame"
            : etapa === "Mapa"
              ? g.id === "lugar"
              : regiao
                ? gruposDaRegiao(regiao).includes(g.id)
                : ["inicio", "familia", "tempo", "geral"].includes(g.id),
      );
  const caixa = (i: Grupo["itens"][number], idade: boolean) =>
    idade ? (
      <button key={i.id} aria-pressed={!!estado[i.id]} onClick={() => responder(i.id, "Tem")}>
        {i.rotulo}
      </button>
    ) : (
      <fieldset key={i.id}>
        <legend>{i.rotulo}</legend>
        <Opcoes id={i.id} valor={estado[i.id]} responder={responder} />
      </fieldset>
    );
  const conteudo = categorias.map((g) => {
    const ancestral = g.itens.filter((i) => i.id.includes("ancestralidade") && normal(i.rotulo).includes(filtro));
    const itens = g.itens.filter(
      (i) =>
        !i.id.includes("ancestralidade") &&
        normal(i.rotulo).includes(filtro) &&
        (!filtros[regiao] || filtros[regiao].test(i.id)),
    );
    if (!itens.length && !ancestral.length) return null;
    const corpo = (
      <>
        <div className="iv-grade">{itens.map((i) => caixa(i, g.id === "idade"))}</div>
        {!!ancestral.length && (
          <details>
            <summary>Ancestralidade opcional</summary>
            <p>{origem}</p>
            {ancestral.map((i) => caixa(i, false))}
          </details>
        )}
      </>
    );
    return lista || (!regiao && etapa === "Bento") ? (
      <details key={g.id} open={filtro ? true : undefined}>
        <summary>{g.id === "familia" ? "Família" : g.nome}</summary>
        {corpo}
      </details>
    ) : (
      <section key={g.id}>
        <h3>{g.nome}</h3>
        {corpo}
      </section>
    );
  });
  const tamanho = tamanhos.indexOf(regiao);
  const faixa = grupos.find((g) => g.id === "idade")!.itens;
  return (
    <>
      {lista ? (
        <input
          type="search"
          aria-label="Buscar pistas"
          placeholder="Buscar pistas"
          autoComplete="off"
          value={busca}
          onChange={(e) => buscar(e.target.value)}
        />
      ) : (
        etapa !== "Exames" && (
          <div className="iv-linha">
            {regiao ? (
              <button onClick={() => escolher("")}>
                ‹ {etapa === "Idade" ? "Outras idades" : etapa === "Mapa" ? "Outros lugares" : "Todas as regiões"}
              </button>
            ) : (
              regioesAtuais.map((r, i) => (
                <button key={r} className={etapa === "Idade" && !i ? "iv-ouro" : ""} onClick={() => escolher(r)}>
                  {r}
                </button>
              ))
            )}
          </div>
        )
      )}
      {etapa === "Idade" && tamanho === 0 ? (
        <div className="iv-disco">
          <button aria-label="Um dia a menos" disabled={dia === 0} onClick={() => discar(dia - 1)}>
            −
          </button>
          <label
            style={{ touchAction: "none" }}
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              e.currentTarget.querySelector("input")?.focus({ preventScroll: true });
            }}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const r = e.currentTarget.getBoundingClientRect();
              discar(
                Math.round(
                  (((Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) +
                    2 * Math.PI) %
                    (2 * Math.PI)) *
                    30) /
                    (2 * Math.PI),
                ) % 30,
              );
            }}
          >
            <i style={{ transform: "rotate(" + dia * 12 + "deg)" }} />
            {dia} {dia === 1 ? "dia" : "dias"}
            <input
              aria-label="Dias de vida"
              type="range"
              min={0}
              max={29}
              value={dia}
              onChange={(e) => discar(+e.target.value)}
            />
          </label>
          <button aria-label="Um dia a mais" disabled={dia === 29} onClick={() => discar(dia + 1)}>
            +
          </button>
        </div>
      ) : etapa === "Idade" && tamanho > 0 ? (
        <div className="iv-grade">
          {faixa.slice([0, 2, 4, 6, 7][tamanho], [0, 4, 6, 7, 8][tamanho]).map((i) => caixa(i, true))}
        </div>
      ) : conteudo.some(Boolean) ? (
        conteudo
      ) : (
        <p role="status">Nenhuma pista encontrada.</p>
      )}
    </>
  );
}
