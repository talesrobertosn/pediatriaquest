import { useEffect, useState } from "react";
import { AlertTriangle, BookOpen, ClipboardList, Columns2, ListChecks } from "lucide-react";
import { BotoesConta } from "../componentes/ConviteConta";
import { usarSituacao } from "../treino/situacaoConta";
import { lerConsulta, trocarConsulta } from "../rota";
import { Citacao } from "./Evolucao";
import { Comparar, Leitura, type Links } from "./Leitura";
import {
  endereco,
  gravidades,
  normal,
  opcoes,
  origens,
  quadro,
  resultado,
  tipos,
  type Banco,
  type Ficha,
} from "./modelo";
import type { Hipotese } from "../../nucleo/investiga";
import "./manual.css";

const abas = [
  ["quadro", "Montar o quadro", ListChecks],
  ["doencas", "Doenças", BookOpen],
  ["comparar", "Comparar", Columns2],
  ["casos", "Casos", ClipboardList],
] as const;
type Props = { b: Banco; links: Links };
type Atualizar = (mudancas: Record<string, string>) => void;
export default function Pagina({ id }: { id?: string }) {
  const [b, definir] = useState<Banco | null>(),
    [tentativa, tentar] = useState(0);
  const visitante = usarSituacao() !== "ativa";
  useEffect(() => {
    const c = new AbortController();
    Promise.all(
      ["achados", "doencas", "casos"].map(async (nome) => {
        const r = await fetch(import.meta.env.BASE_URL + "exantemas/" + nome + ".json", { signal: c.signal });
        if (!r.ok) throw Error();
        return r.json();
      }),
    )
      .then(([{ grupos }, doencas, casos]) => {
        if (!grupos?.length || !doencas?.length || !Array.isArray(casos)) throw Error();
        if (!c.signal.aborted) definir({ grupos, doencas, casos });
      })
      .catch(() => {
        if (!c.signal.aborted) definir(null);
      });
    return () => c.abort();
  }, [tentativa]);
  return (
    <div className="ex">
      {b ? (
        <Manual {...{ b, id, visitante }} key={String(visitante)} />
      ) : b === null ? (
        <p role="alert">
          Não foi possível abrir o manual.{" "}
          <button
            onClick={() => {
              definir(undefined);
              tentar(tentativa + 1);
            }}
          >
            Tentar novamente
          </button>
        </p>
      ) : (
        <p role="status">Abrindo manual…</p>
      )}
      <p className="ex-aviso">Material de estudo. Não substitui avaliação médica.</p>
    </div>
  );
}

function Manual({ b, id, visitante }: { b: Banco; id?: string; visitante: boolean }) {
  const [, renderizar] = useState(0),
    q = lerConsulta();
  const atualizar: Atualizar = (m) => {
    const alvo = endereco(q, "", m);
    trocarConsulta(alvo.split("?")[1] ?? "");
    renderizar((n) => n + 1);
  };
  const aba = abas.find((a) => a[0] === q.get("aba"))?.[0] ?? "quadro";
  const links: Links = {
    ficha: (i) => endereco(q, i),
    comparar: (ids) => endereco(q, "", { aba: "comparar", ids: ids.join(",") }),
  };
  const d = b.doencas.find((o) => o.id === id);
  const ids = [...new Set(q.get("ids")?.split(","))]
    .filter((i) => b.doencas.some((o) => o.id === i))
    .slice(0, 3);
  for (const d of b.doencas) {
    if (ids.length >= 2) break;
    if (!ids.includes(d.id)) ids.push(d.id);
  }
  const convite = (
    <section className="ex-caixa">
      <h2>Entre para explorar o manual</h2>
      <p>Com sua conta, você pode montar o quadro, consultar as fichas e comparar hipóteses.</p>
      {!!b.casos.length && <a href={endereco(q, "", { aba: "casos" })}>Caso de exemplo</a>}
      <BotoesConta />
    </section>
  );
  if (id)
    return !d ? (
      <>
        <h1>Ficha não encontrada</h1>
        <a href={links.ficha("")}>Voltar ao manual</a>
      </>
    ) : visitante && d.id !== b.casos[0]?.esperado ? (
      convite
    ) : (
      <Leitura d={d} ds={b.doencas} links={links} />
    );
  return (
    <>
      <h1>Manual de exantemas</h1>
      <nav aria-label="Manual de exantemas">
        {abas.map(([chave, nome, Icone]) => (
          <a
            key={chave}
            aria-current={aba === chave ? "page" : undefined}
            href={endereco(q, "", { aba: chave === "quadro" ? "" : chave })}
          >
            <Icone size={18} aria-hidden />
            {nome}
          </a>
        ))}
      </nav>
      {aba === "casos" ? (
        <Casos {...{ b, links, visitante }} />
      ) : visitante ? (
        convite
      ) : aba === "quadro" ? (
        <Montar {...{ b, links, q, atualizar }} />
      ) : aba === "doencas" ? (
        <Lista {...{ b, links, q, atualizar }} />
      ) : (
        <Comparar {...{ b, links, ids }} trocar={(novos) => atualizar({ ids: novos.join(",") })} />
      )}
    </>
  );
}

type Painel = Props & { q: URLSearchParams; atualizar: Atualizar };
function Montar({ b, links, q, atualizar }: Painel) {
  const sim = quadro(b, q),
    grupos = b.grupos.filter((g) => g.id !== "alarme"),
    alarme = b.grupos.find((g) => g.id === "alarme")!;
  const pos = Math.max(
      0,
      grupos.findIndex((g) => g.id === q.get("grupo")),
    ),
    g = grupos[pos];
  const nomes = Object.fromEntries(b.grupos.flatMap((g) => g.itens.map((i) => [i.id, i.rotulo])));
  const { hipoteses, alertas, perguntas } = resultado(b.doencas, sim),
    proxima = perguntas[0];
  function marcar(id: string) {
    const idade = grupos[0].itens.some((i) => i.id === id);
    const outros = sim.filter((i) => i !== id && (!idade || !grupos[0].itens.some((a) => a.id === i)));
    atualizar({ achados: (sim.includes(id) ? outros : [...outros, id]).join(",") });
  }
  function botoes(grupo: typeof g) {
    return (
      <div className="ex-grade">
        {grupo.itens.map((i) => (
          <button key={i.id} aria-pressed={sim.includes(i.id)} onClick={() => marcar(i.id)}>
            {i.rotulo}
          </button>
        ))}
      </div>
    );
  }
  function hipotese(h: Hipotese, aberta: boolean) {
    return (
      <article className="ex-caixa" key={h.doenca.id}>
        <div className="ex-linha">
          <a href={links.ficha(h.doenca.id)}>{h.doenca.nome}</a>
          <b>{h.faixa}</b>
        </div>
        {(["somou", "contra", "faltam"] as const).map(
          (k) =>
            !!h[k].length && (
              <details key={k} open={aberta && k === "somou"}>
                <summary>
                  {{ somou: "Combinou", contra: "Pesa contra", faltam: "Falta perguntar" }[k]}
                </summary>
                {h[k].map((a) => (
                  <p key={a.id}>
                    <b>{nomes[a.id]}</b> · {a.porque} <Citacao f={a.fonte} />
                  </p>
                ))}
              </details>
            ),
        )}
      </article>
    );
  }
  const outras = hipoteses.filter((h) => !alertas.includes(h));
  return (
    <>
      <details className="ex-alarme">
        <summary>
          <AlertTriangle size={17} />
          {alarme.pergunta} <span>{alarme.itens.filter((i) => sim.includes(i.id)).length || ""}</span>
        </summary>
        {botoes(alarme)}
      </details>
      {!!alertas.length && (
        <div className="ex-resumo-alertas">
          <b>Não perder</b>
          {alertas.slice(0, 4).map((h) => (
            <a key={h.doenca.id} href={links.ficha(h.doenca.id)}>
              {h.doenca.nome}
            </a>
          ))}
          {alertas.length > 4 && <span>{alertas.length === 5 ? "e mais uma" : "e mais " + (alertas.length - 4)} abaixo</span>}
        </div>
      )}
      <div className="ex-paineis">
        <section className="ex-caixa">
          <div className="ex-linha">
            <b>
              Etapa {pos + 1} de {grupos.length}
            </b>
            <select
              aria-label="Grupo de achados"
              value={g.id}
              onChange={(ev) => atualizar({ grupo: ev.target.value })}
            >
              {grupos.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nome}
                </option>
              ))}
            </select>
          </div>
          <h2>{g.pergunta}</h2>
          <div className="ex-linha ex-passos">
            <button disabled={!pos} onClick={() => atualizar({ grupo: grupos[pos - 1].id })}>
              Voltar
            </button>
            {pos < grupos.length - 1 && (
              <button className="ex-acao" onClick={() => atualizar({ grupo: grupos[pos + 1].id })}>
                {g.itens.some((i) => sim.includes(i.id)) ? "Avançar" : "Pular"}
              </button>
            )}
          </div>
          {botoes(g)}
          {!!sim.length && (
            <div className="ex-selecao">
              <div className="ex-linha">
                <b>Achados selecionados</b>
                <button onClick={() => atualizar({ achados: "", grupo: "" })}>Limpar</button>
              </div>
              {sim.map((i) => (
                <button key={i} onClick={() => marcar(i)} aria-label={"Remover " + nomes[i]}>
                  {nomes[i]} ×
                </button>
              ))}
            </div>
          )}
        </section>
        <section aria-label="Resultados">
          <div role="status">
            {!!alertas.length && (
              <div className="ex-alarme">
                <h2>Não perder</h2>
                {alertas.map((h, i) => hipotese(h, i < 2))}
              </div>
            )}
            {proxima && (
              <div className="ex-destaque">
                <h3>Próxima pergunta</h3>
                <p>{nomes[proxima]}?</p>
                <button onClick={() => marcar(proxima)}>Marcar como presente</button>
              </div>
            )}
            {!hipoteses.length && !alertas.length && (
              <div className="ex-caixa">
                <h2>Hipóteses</h2>
                <p>
                  {sim.length
                    ? "Ainda não há correspondência. Selecione outros achados."
                    : "Selecione os achados para ver o que combina e o que pesa contra cada hipótese."}
                </p>
              </div>
            )}
          </div>
          {!!outras.length && (
            <>
              <h2>Hipóteses</h2>
              {outras.map((h, i) => hipotese(h, i < 2))}
            </>
          )}
        </section>
      </div>
    </>
  );
}

function Lista({ b, q, links, atualizar }: Painel) {
  const busca = q.get("busca") ?? "",
    idade = q.get("idade") ?? "";
  const ds = b.doencas.filter(
    (d) =>
      normal([d.nome, ...(d.outrosNomes ?? [])].join(" ")).includes(normal(busca)) &&
      (!idade || (d.fonteIdade && d.idades[idade] > 0)) &&
      (!q.get("origem") || q.get("origem") === d.origem) &&
      (!q.get("gravidade") || q.get("gravidade") === d.gravidade),
  );
  function filtro(k: string, nome: string, op: Record<string, string>) {
    return (
      <label>
        {nome}
        <select value={q.get(k) ?? ""} onChange={(ev) => atualizar({ [k]: ev.target.value })}>
          <option value="">Todas</option>
          {Object.entries(op).map(([id, n]) => (
            <option key={id} value={id}>
              {n}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <>
      <div className="ex-grade">
        <label>
          Buscar doença
          <input type="search" value={busca} onChange={(ev) => atualizar({ busca: ev.target.value })} />
        </label>
        {filtro("origem", "Origem", origens)}
        {filtro("idade", "Idade", Object.fromEntries(b.grupos[0].itens.map((i) => [i.id, i.rotulo])))}
        {filtro("gravidade", "Gravidade", gravidades)}
      </div>
      {!ds.length && <p role="status">Nenhuma doença encontrada.</p>}
      {Object.entries(tipos).map(([k, nome]) => {
        const lista = ds.filter((d) => d.grupo === k || d.tambem?.includes(k));
        return lista.length ? (
          <section key={k}>
            <h2>{nome}</h2>
            <div className="ex-lista">
              {lista.map((d) => (
                <article className="ex-caixa" key={d.id}>
                  <div className="ex-linha">
                    <a href={links.ficha(d.id)}>{d.nome}</a>
                    <small>{gravidades[d.gravidade]}</small>
                  </div>
                  {d.frase}
                </article>
              ))}
            </div>
          </section>
        ) : null;
      })}
    </>
  );
}
function Casos({ b, links, visitante }: Props & { visitante: boolean }) {
  const [indice, proximo] = useState(0);
  const [ordem] = useState(() => {
    const o = b.casos.map((_, i) => i);
    if (!visitante)
      for (let i = o.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [o[i], o[j]] = [o[j], o[i]];
      }
    return o;
  });
  const c = b.casos[ordem[indice]],
    d = b.doencas.find((o) => o.id === c?.esperado);
  if (!d) return <p>Nenhum caso disponível.</p>;
  return (
    <Rodada
      key={indice}
      {...{ b, d, c, links, visitante }}
      avancar={() => proximo((indice + 1) % b.casos.length)}
    />
  );
}
function Rodada({
  b,
  c,
  d,
  links,
  visitante,
  avancar,
}: Props & { c: Banco["casos"][number]; d: Ficha; visitante: boolean; avancar: () => void }) {
  const [escolha, responder] = useState("");
  const [alternativas] = useState(() => {
    const a = opcoes(d, b.doencas);
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  });
  return (
    <section className="ex-caixa ex-caso">
      <h2>{visitante ? "Caso de exemplo" : "Caso clínico"}</h2>
      <p>{c.historia}</p>
      {alternativas.length === 4 ? (
        <div className="ex-grade">
          {alternativas.map((a) => (
            <button key={a} disabled={!!escolha} aria-pressed={a === escolha} onClick={() => responder(a)}>
              {a}
            </button>
          ))}
        </div>
      ) : (
        <button onClick={() => responder("ver")}>Ver explicação</button>
      )}
      {escolha && (
        <div role="status" className="ex-destaque">
          <h3>
            {escolha === d.nome ? "Você acertou" : "Resposta"} · {d.nome}
          </h3>
          <p>
            {c.explica}
            <Citacao f={c.fonte} />
          </p>
          <div className="ex-linha">
            <a href={links.ficha(d.id)}>Abrir ficha</a>
            <button onClick={() => (visitante || b.casos.length === 1 ? responder("") : avancar())}>
              {visitante || b.casos.length === 1 ? "Repetir caso" : "Próximo caso"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
