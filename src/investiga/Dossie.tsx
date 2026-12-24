import { useState } from "react";
import { Check, Minus } from "lucide-react";
import type { Doenca, Fonte, Hipotese, Motivo } from "../../nucleo/investiga";
import { Forca } from "../componentes/Forca";
import { diferencaEntre } from "./casos";

export type Rotulos = Record<string, string>;
/** Seção e capítulo vêm escritos de vários jeitos nos dados ("26", "10 Neonatologia", "Seção 20 (Infectologia)"): aqui saem iguais. */
const parte = (nome: string, valor?: string) => {
  if (!valor) return "";
  const m = /^(?:se[çc][ãa]o |cap(?:\.|ítulo) )?([\dIVXL][\dIVXL.]*)(?:\s+(.+))?$/i.exec(valor.trim());
  if (!m) return valor;
  return nome + " " + m[1] + (m[2] ? (m[2].startsWith("(") ? " " + m[2] : " (" + m[2] + ")") : "");
};
export const textoDaFonte = (f: Fonte) =>
  [
    f.obra,
    f.edicao && "ed. " + f.edicao,
    f.volume && "vol. " + f.volume,
    [parte("seção", f.secao), parte("cap.", f.capitulo)].filter(Boolean).join(", "),
    f.parte,
    f.pagina && "p. " + f.pagina,
  ]
    .filter(Boolean)
    .join(" · ");

export function Selo({ f }: { f: Fonte }) {
  const texto = textoDaFonte(f);
  return (
    <small className="iv-selo">
      {f.url ? (
        <a href={f.url} target="_blank" rel="noreferrer">
          {texto}
        </a>
      ) : (
        texto
      )}
    </small>
  );
}
export const forcasDoMotivo: Record<Motivo["forca"], string> = {
  marca: "marca da doença",
  comum: "comum",
  possivel: "possível",
  contra: "fala contra",
  negada: "não tem",
  idade: "idade combina",
  foraDaIdade: "fora da idade",
  semObrigatoria: "ainda falta",
};
/** Um motivo da hipótese: o achado, quanto ele pesa e o porquê. A página do livro aparece na ficha. */
export function Razao({ m, nomes, fonte }: { m: Motivo; nomes: Rotulos; fonte?: boolean }) {
  const contra = ["contra", "negada", "foraDaIdade", "semObrigatoria"].includes(m.forca);
  return (
    <li className="iv-razao" data-contra={contra}>
      {contra ? <Minus size={16} aria-hidden /> : <Check size={16} aria-hidden />}
      <div>
        <b>{nomes[m.id]}</b> <em>{forcasDoMotivo[m.forca]}</em>
        {m.forca !== "idade" && <p>{m.porque}</p>}
        {fonte && <Selo f={m.fonte} />}
      </div>
    </li>
  );
}

function Pasta({ h, nomes, doencas, titulo }: { h: Hipotese; nomes: Rotulos; doencas: Doenca[]; titulo: boolean }) {
  const d = h.doenca;
  const notas = (titulo: string, lista: Doenca["alarmes"]) =>
    lista.length > 0 && (
      <>
        <h3>{titulo}</h3>
        {lista.map((n, i) => (
          <p key={i}>
            {n.texto}
            <Selo f={n.fonte} />
          </p>
        ))}
      </>
    );
  return (
    <article className="iv-pasta">
      {titulo && <h2>{d.nome}</h2>}
      <h3>A favor</h3>
      <ul>
        {h.somou.map((m) => (
          <Razao key={m.id} m={m} nomes={nomes} fonte />
        ))}
      </ul>
      <h3>Contra</h3>
      {h.contra.length ? (
        <ul>
          {h.contra.map((m) => (
            <Razao key={m.id + m.forca} m={m} nomes={nomes} fonte />
          ))}
        </ul>
      ) : (
        <p>Nenhum achado contrário marcado.</p>
      )}
      {notas(
        "O que falta perguntar",
        h.faltam
          .filter((a) => !a.id.includes("ancestralidade"))
          .map((a) => ({ texto: nomes[a.id] + " · " + a.porque, fonte: a.fonte })),
      )}
      {notas("Alarmes", d.alarmes)}
      {notas("Como confirmar", d.comoConfirmar)}
      {notas(
        "Não confundir com",
        d.naoConfundir.map((n) => ({
          texto: (doencas.find((x) => x.id === n.doenca)?.nome ?? n.doenca) + " · " + n.diferenca,
          fonte: n.fonte,
        })),
      )}
      {notas("Primeiro passo", [d.primeiroPasso])}
      {d.pegadinhaDeProva && notas("Pegadinha de prova", [d.pegadinhaDeProva])}
      {!!d.divergencias?.length && (
        <>
          <h3>Divergências</h3>
          {d.divergencias.map((n, i) => (
            <p key={i}>
              {n.texto}
              {n.fontes.map((f, j) => (
                <Selo key={j} f={f} />
              ))}
            </p>
          ))}
        </>
      )}
      <div className="iv-linha">
        {d.resumo ? (
          <a href={"#/resumos/" + encodeURIComponent(d.resumo)}>Ler no resumo {d.trechoResumo}</a>
        ) : (
          <a href="#/resumos">Todos os resumos</a>
        )}
        {d.questoes?.length ? (
          <details>
            <summary>Treinar questões</summary>
            {d.questoes.map((q) => (
              <a key={q} href={"#/questao/" + encodeURIComponent(q)}>
                {q.replace("tep-", "TEP ").replace(":", " · ")}
              </a>
            ))}
          </details>
        ) : (
          <a href="#/treinar">Todas as questões</a>
        )}
        <a href="#/flashcards">Rever flashcards</a>
      </div>
    </article>
  );
}

export type Abertura = { h: Hipotese; comparar?: string };
export function Dossie({
  aberto: { h: a, comparar: inicial },
  lista,
  nomes,
  doencas,
}: {
  aberto: Abertura;
  lista: Hipotese[];
  nomes: Rotulos;
  doencas: Doenca[];
}) {
  const opcoes = lista.filter((h) => h.doenca.id !== a.doenca.id);
  const [outra, comparar] = useState(inicial ?? "");
  const b = opcoes.find((h) => h.doenca.id === outra);
  const diferenca = diferencaEntre(a.doenca, b?.doenca);
  const comuns = a.doenca.achados.filter(
    (x) =>
      !x.id.includes("ancestralidade") && b?.doenca.achados.some((y) => x.id === y.id && x.peso === y.peso),
  );
  return (
    <>
      {!b && (
        <h2 className="iv-ficha-titulo">
          {a.doenca.nome} <Forca faixa={a.faixa} />
        </h2>
      )}
      {!!opcoes.length && (
        <label className="iv-comparar">
          Comparar com
          <select value={outra} onChange={(e) => comparar(e.target.value)}>
            <option value="">Sem comparação</option>
            {opcoes.map((h) => (
              <option key={h.doenca.id} value={h.doenca.id}>
                {h.doenca.nome}
              </option>
            ))}
          </select>
        </label>
      )}
      {b && (
        <section className="iv-diferenca">
          <h3>O que diferencia as hipóteses</h3>
          {diferenca ? (
            <p>
              <b>{diferenca.de.nome}</b> · {diferenca.diferenca}
              <Selo f={diferenca.fonte} />
            </p>
          ) : (
            [a, b].map((h, i) => {
              const outra = i ? a : b;
              const distintos = [...h.somou, ...h.contra].filter(
                (m) =>
                  ![...outra.somou, ...outra.contra].some(
                    (x) => x.id === m.id && x.pontos === m.pontos && x.forca === m.forca,
                  ),
              );
              return (
                <p key={h.doenca.id}>
                  <b>{h.doenca.nome}</b> ·{" "}
                  {distintos.map((m) => nomes[m.id] + " (" + forcasDoMotivo[m.forca] + ")").join(", ") ||
                    "Sem contribuição distinta nos achados marcados."}
                </p>
              );
            })
          )}
          {!!comuns.length && (
            <details>
              <summary>Achados em comum</summary>
              {comuns.map((x) => nomes[x.id]).join(", ")}
            </details>
          )}
        </section>
      )}
      <div className={b ? "iv-dupla" : ""}>
        <Pasta h={a} nomes={nomes} doencas={doencas} titulo={!!b} />
        {b && <Pasta h={b} nomes={nomes} doencas={doencas} titulo />}
      </div>
    </>
  );
}
