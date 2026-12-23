import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { investigar, Doenca, Fonte, Hipotese, Motivo } from "../../nucleo/investiga";
import { Forca, forcas } from "../componentes/Forca";
type Rotulos = Record<string, string>;
function Selo({ f }: { f: Fonte }) {
  const texto = [
    f.obra,
    f.edicao && "ed. " + f.edicao,
    f.volume && "vol. " + f.volume,
    f.parte,
    f.capitulo,
    f.secao,
    f.pagina && "p. " + f.pagina,
  ]
    .filter(Boolean)
    .join(" · ");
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
const forcasDoMotivo: Record<Motivo["forca"], string> = {
  marca: "marca da doença",
  comum: "comum",
  possivel: "possível",
  contra: "fala contra",
  negada: "não tem",
  idade: "idade combina",
  foraDaIdade: "fora da idade",
  semObrigatoria: "ainda falta",
};
function Razao({ m, nomes }: { m: Motivo; nomes: Rotulos }) {
  return (
    <p>
      <b>
        {nomes[m.id]} · {forcasDoMotivo[m.forca]}
      </b>
      <br />
      {m.porque}
      <Selo f={m.fonte} />
    </p>
  );
}

function Pasta({ h, nomes, doencas }: { h: Hipotese; nomes: Rotulos; doencas: Doenca[] }) {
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
      <h2>{d.nome}</h2>
      <h3>A favor</h3>
      {h.somou.map((m) => (
        <Razao key={m.id} m={m} nomes={nomes} />
      ))}
      <h3>Contra</h3>
      {h.contra.length ? (
        h.contra.map((m) => <Razao key={m.id} m={m} nomes={nomes} />)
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

export type Abertura = { h: Hipotese };
export function Dossie({
  aberto: { h: a },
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
  const [outra, comparar] = useState(
    (lista[1]?.doenca.id === a.doenca.id ? lista[0] : lista[1])?.doenca.id ?? "",
  );
  const b = opcoes.find((h) => h.doenca.id === outra);
  const direta = a.doenca.naoConfundir.find((x) => x.doenca === outra);
  const inversa = b?.doenca.naoConfundir.find((x) => x.doenca === a.doenca.id);
  const diferenca = direta ?? inversa;
  const comuns = a.doenca.achados.filter(
    (x) =>
      !x.id.includes("ancestralidade") && b?.doenca.achados.some((y) => x.id === y.id && x.peso === y.peso),
  );
  return (
    <>
      <h2>{a.doenca.nome}</h2>
      {!!opcoes.length && (
        <label>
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
              <b>{direta ? a.doenca.nome : b.doenca.nome}</b> · {diferenca.diferenca}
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
        <Pasta h={a} nomes={nomes} doencas={doencas} />
        {b && <Pasta h={b} nomes={nomes} doencas={doencas} />}
      </div>
    </>
  );
}

/** Hipóteses separadas pela força com que combinam. As que não podem passar levam a marca, onde quer que estejam. */
export function Mural({
  r,
  nomes,
  abrir,
}: {
  r: ReturnType<typeof investigar>;
  nomes: Rotulos;
  abrir: (a: Abertura) => void;
}) {
  const [todos, expandir] = useState(false);
  const lista = [...new Set([...r.hipoteses, ...r.alertas])];
  if (!lista.length)
    return <p className="iv-status">Nenhuma hipótese combina ainda. Marque outros achados.</p>;
  return (
    <>
      {forcas.map((f) => {
        const daFaixa = lista
          .filter((h) => h.faixa === f)
          .sort((a, b) => Number(r.alertas.includes(b)) - Number(r.alertas.includes(a)));
        if (!daFaixa.length) return null;
        const limite = f === "vale lembrar" && !todos ? 4 : daFaixa.length;
        const resto = daFaixa.slice(limite);
        const graves = resto.filter((h) => r.alertas.includes(h)).length;
        return (
          <section key={f} className="iv-faixa-forca" data-forca={f}>
            <h3>
              <Forca faixa={f} />
            </h3>
            {daFaixa.slice(0, limite).map((h) => (
              <button
                className="iv-hipotese"
                key={h.doenca.id}
                data-ficha={h.doenca.id}
                onClick={() => abrir({ h })}
              >
                <span>
                  <b>{h.doenca.nome}</b>
                  {r.alertas.includes(h) && <em>Não perder</em>}
                  {f !== "vale lembrar" && (
                    <small>
                      {h.somou
                        .slice(0, 4)
                        .map((m) => nomes[m.id])
                        .join(" · ")}
                    </small>
                  )}
                  {f !== "vale lembrar" && !!h.contra.length && (
                    <small data-contra>
                      Contra:{" "}
                      {h.contra
                        .slice(0, 2)
                        .map((m) =>
                          ["negada", "semObrigatoria"].includes(m.forca)
                            ? forcasDoMotivo[m.forca] + " " + nomes[m.id]
                            : nomes[m.id],
                        )
                        .join(" · ")}
                    </small>
                  )}
                </span>
                <ChevronRight size={18} aria-hidden />
              </button>
            ))}
            {f === "vale lembrar" && daFaixa.length > 4 && (
              <button className="iv-mais" onClick={() => expandir(!todos)}>
                {todos
                  ? "Mostrar menos"
                  : "Mais " + resto.length + (graves ? ", " + graves + " para não perder" : "")}
              </button>
            )}
          </section>
        );
      })}
      <p className="iv-status">A ordem segue o peso dos achados e a idade. Não é uma probabilidade.</p>
    </>
  );
}
