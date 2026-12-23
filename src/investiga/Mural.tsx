import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { investigar, Doenca, Fonte, Hipotese, Motivo } from "../../nucleo/investiga";
import { Opcoes, type Resposta } from "./Pistas";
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
const forcas: Record<Motivo["forca"], string> = {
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
        {nomes[m.id]} · {forcas[m.forca]}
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
                  {distintos.map((m) => nomes[m.id] + " (" + forcas[m.forca] + ")").join(", ") ||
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

export function Mural({
  r,
  nomes,
  abrir,
  responder,
}: {
  r: ReturnType<typeof investigar>;
  nomes: Rotulos;
  abrir: (a: Abertura) => void;
  responder?: (id: string, v: Resposta) => void;
}) {
  const [todos, expandir] = useState(false);
  if (r.faltam)
    return (
      <div className="iv-vazio" role="status">
        <strong>{3 - r.faltam} de 3 achados</strong>
        <progress value={3 - r.faltam} max={3} />
        <p>Marque pelo menos três achados como presentes ou ausentes para comparar hipóteses.</p>
        <b>A favor e contra</b>
        <p>Veja quais achados sustentam ou enfraquecem cada hipótese.</p>
        <b>O que falta perguntar</b>
        <p>As próximas perguntas ajudam a distinguir as hipóteses.</p>
      </div>
    );
  return (
    <>
      <div role="status" className="iv-status">
        {r.hipoteses.length
          ? r.hipoteses.length + " em ordem de compatibilidade"
          : "Nenhuma hipótese combina. Revise os achados."}
      </div>
      {!!r.alertas.length && (
        <details className="iv-alerta">
          <summary>Ver alertas ({r.alertas.length})</summary>
          {r.alertas.map((h) => (
            <button key={h.doenca.id} onClick={() => abrir({ h })}>
              {h.doenca.nome}
            </button>
          ))}
        </details>
      )}
      {(todos ? r.hipoteses : r.hipoteses.slice(0, 5)).map((h, i) => (
        <article className="iv-ficha" key={h.doenca.id}>
          <button data-ficha={h.doenca.id} onClick={() => abrir({ h })}>
            <b>
              {i + 1}. {h.doenca.nome}
            </b>
            <ChevronRight size={18} />
          </button>
          <div>
            <b>A favor</b> · {h.somou.map((m) => nomes[m.id]).join(", ")}
          </div>
          <div>
            <b>Contra</b> ·{" "}
            {h.contra
              .map((m) =>
                ["negada", "semObrigatoria"].includes(m.forca)
                  ? forcas[m.forca] + " " + nomes[m.id]
                  : nomes[m.id],
              )
              .join(", ") || "Nenhum registrado"}
          </div>
          <div>
            <b>O que falta perguntar</b> ·{" "}
            {h.faltam
              .filter((x) => !x.id.includes("ancestralidade"))
              .slice(0, 2)
              .map((x) => nomes[x.id])
              .join(", ") || "Sem pendências"}
          </div>
        </article>
      ))}
      {r.hipoteses.length > 5 && (
        <button onClick={() => expandir(!todos)}>{todos ? "Recolher" : "Outras hipóteses"}</button>
      )}
      {responder && !!r.perguntas.length && (
        <details open>
          <summary>Próximas perguntas</summary>
          {r.perguntas.map((id) => (
            <fieldset key={id}>
              <legend>{nomes[id]}?</legend>
              <Opcoes id={id} responder={responder} />
            </fieldset>
          ))}
        </details>
      )}
      <details>
        <summary>Como ler as hipóteses</summary>O peso e a raridade dos achados e a idade influenciam a ordem.
        A posição não representa uma probabilidade.
      </details>
    </>
  );
}
