import {EsperaDaRota} from "../componentes/EsperaTurma";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, BookOpen, Check, ClipboardList, Columns2, ListChecks, X } from "lucide-react";
import { BotoesConta } from "../componentes/ConviteConta";
import { usarSituacao } from "../treino/situacaoConta";
import { lerConsulta, trocarConsulta } from "../rota";
import { Forca, forcas } from "../componentes/Forca";
import { Citacao } from "./Evolucao";
import { capa, Fotos, Miniatura } from "./Fotos";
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
        <EsperaDaRota rota={["exantemas"]} />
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
  for (const id of ["sarampo", "rubeola", ...b.doencas.map((d) => d.id)]) {
    if (ids.length >= 2) break;
    if (!ids.includes(id) && b.doencas.some((d) => d.id === id)) ids.push(id);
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
      <header className="ex-faixa">
        <h1>Manual de exantemas</h1>
        <p>
          Do achado à hipótese, com fotos, evolução dia a dia e a página do livro em cada informação.</p>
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
      </header>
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
  const sim = quadro(b, q);
  const pos = Math.max(
      0,
      b.grupos.findIndex((g) => g.id === q.get("grupo")),
    ),
    g = b.grupos[pos];
  const nomes = Object.fromEntries(b.grupos.flatMap((g) => g.itens.map((i) => [i.id, i.rotulo])));
  const { hipoteses, alertas, perguntas } = resultado(b.doencas, sim);
  const [puladas, pular] = useState<string[]>([]);
  const proxima = perguntas.find((p) => !puladas.includes(p));
  const [todos, mostrar] = useState(false);
  const saida = useRef<HTMLElement>(null);
  const lista = [...new Set([...hipoteses, ...alertas])];
  function marcar(id: string) {
    const idade = b.grupos[0].itens.some((i) => i.id === id);
    const outros = sim.filter((i) => i !== id && (!idade || !b.grupos[0].itens.some((a) => a.id === i)));
    atualizar({ achados: (sim.includes(id) ? outros : [...outros, id]).join(",") });
  }
  function hipotese(h: Hipotese, forte: boolean) {
    const d = h.doenca as Ficha;
    return (
      <details className="ex-hipotese" key={d.id} name="ex-hipotese" data-forte={forte}>
        <summary>
          <Miniatura d={d} />
          <span>
            <strong>{d.nome}</strong>
            {alertas.includes(h) && <em>Não perder</em>}
            <small>
              <Check size={13} aria-label="Combina" /> {h.somou.map((a) => nomes[a.id]).join(" · ")}
            </small>
            {!!h.contra.length && (
              <small data-contra>
                <X size={13} aria-label="Pesa contra" /> {h.contra.map((a) => nomes[a.id]).join(" · ")}
              </small>
            )}
          </span>
        </summary>
        <a className="ex-abrir" href={links.ficha(d.id)}>
          Abrir a ficha <ArrowRight size={16} aria-hidden />
        </a>
        {(["somou", "contra", "faltam"] as const).map(
          (k) =>
            !!h[k].length && (
              <section key={k} data-lado={k}>
                <h4>{{ somou: "Combinou", contra: "Pesa contra", faltam: "Falta perguntar" }[k]}</h4>
                {h[k].map((a) => (
                  <p key={a.id}>
                    <b>{nomes[a.id]}</b> · {a.porque} <Citacao f={a.fonte} />
                  </p>
                ))}
              </section>
            ),
        )}
      </details>
    );
  }
  return (
    <div className="ex-app ex-app-quadro">
      <nav className="ex-etapas" aria-label="Grupos de achados">
        {b.grupos.map((a) => {
          const n = a.itens.filter((i) => sim.includes(i.id)).length;
          return (
            <button
              key={a.id}
              data-alarme={a.id === "alarme"}
              aria-current={a === g ? "step" : undefined}
              onClick={() => atualizar({ grupo: a.id })}
            >
              {a.id === "alarme" && <AlertTriangle size={16} aria-hidden />}
              {a.nome}
              {!!n && <b aria-label={n + (n === 1 ? " marcado" : " marcados")}>{n}</b>}
            </button>
          );
        })}
      </nav>
      <section className="ex-marcar" aria-label="Achados">
        <div className="ex-linha">
          <h2>{g.pergunta}</h2>
          {pos < b.grupos.length - 1 && (
            <button className="ex-acao" onClick={() => atualizar({ grupo: b.grupos[pos + 1].id })}>
              {b.grupos[pos + 1].nome} <ArrowRight size={16} aria-hidden />
            </button>
          )}
        </div>
        <div className="ex-chips">
          {g.itens.map((i) => (
            <button key={i.id} aria-pressed={sim.includes(i.id)} onClick={() => marcar(i.id)}>
              {i.rotulo}
            </button>
          ))}
        </div>
        {!!sim.length && (
          <div className="ex-selecao">
            <b>No quadro</b>
            {sim.map((i) => (
              <button key={i} onClick={() => marcar(i)} aria-label={"Remover " + nomes[i]}>
                {nomes[i]} <X size={13} aria-hidden />
              </button>
            ))}
            <button className="ex-limpar" onClick={() => atualizar({ achados: "", grupo: "" })}>
              Limpar tudo
            </button>
          </div>
        )}
      </section>
      <section className="ex-saida" aria-label="Resultados" ref={saida} tabIndex={-1}>
        <p className="ped-oculto-ex" role="status">
          {sim.length ? lista.length + " hipóteses" : ""}
        </p>
        {proxima && (
          <div className="ex-pergunta">
            <span>
              <small>Próxima pergunta</small>
              {nomes[proxima]}?
            </span>
            <button onClick={() => marcar(proxima)}>Sim</button>
            <button onClick={() => pular([...puladas, proxima])}>Não</button>
          </div>
        )}
        {forcas.map((f) => {
          const daFaixa = lista
            .filter((h) => h.faixa === f)
            .sort((x, y) => Number(alertas.includes(y)) - Number(alertas.includes(x)));
          if (!daFaixa.length) return null;
          const limite = f === "vale lembrar" && !todos ? 4 : daFaixa.length;
          const resto = daFaixa.slice(limite);
          const graves = resto.filter((h) => alertas.includes(h)).length;
          return (
            <section key={f} className="ex-forca" data-forca={f}>
              <h2>
                <Forca faixa={f} />
              </h2>
              {daFaixa.slice(0, limite).map((h) => hipotese(h, f === "combina muito"))}
              {f === "vale lembrar" && daFaixa.length > 4 && (
                <button className="ex-mais" onClick={() => mostrar(!todos)}>
                  {todos
                    ? "Mostrar menos"
                    : "Mais " + resto.length + (graves ? ", " + graves + " para não perder" : "")}
                </button>
              )}
            </section>
          );
        })}
        {!lista.length && (
          <div className="ex-vazio">
            <h2>Hipóteses</h2>
            <p>
              {sim.length
                ? "Ainda não há correspondência. Marque outros achados."
                : "Marque os achados e as hipóteses aparecem aqui, separadas pelo quanto combinam."}
            </p>
          </div>
        )}
      </section>
      {lista[0] && (
        <button
          className="ex-barra"
          onClick={() => {
            saida.current?.focus({ preventScroll: true });
            saida.current?.scrollIntoView({ block: "start" });
          }}
        >
          <Miniatura d={lista[0].doenca as Ficha} />
          <span>
            <b>{lista[0].doenca.nome}</b>
            <Forca faixa={lista[0].faixa} />
          </span>
          Ver {lista.length}
        </button>
      )}
    </div>
  );
}

function Lista({ b, q, links, atualizar }: Painel) {
  const busca = q.get("busca") ?? "",
    idade = q.get("idade") ?? "",
    tipo = q.get("tipo") ?? "";
  const passa = (d: Ficha, t: string) => !t || d.grupo === t || !!d.tambem?.includes(t);
  const ds = b.doencas
    .filter(
      (d) =>
        normal([d.nome, ...(d.outrosNomes ?? [])].join(" ")).includes(normal(busca)) &&
        (!idade || (d.fonteIdade && d.idades[idade] > 0)) &&
        (!q.get("origem") || q.get("origem") === d.origem) &&
        (!q.get("gravidade") || q.get("gravidade") === d.gravidade),
    )
    .sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
  const lista = ds.filter((d) => passa(d, tipo));
  function filtro(k: string, nome: string, op: Record<string, string>) {
    return (
      <select aria-label={nome} value={q.get(k) ?? ""} onChange={(ev) => atualizar({ [k]: ev.target.value })}>
        <option value="">{nome}: todas</option>
        {Object.entries(op).map(([id, n]) => (
          <option key={id} value={id}>
            {n}
          </option>
        ))}
      </select>
    );
  }
  return (
    <>
      <div className="ex-filtros">
        <input
          type="search"
          aria-label="Buscar doença"
          placeholder="Buscar doença"
          value={busca}
          onChange={(ev) => atualizar({ busca: ev.target.value })}
        />
        {filtro("origem", "Origem", origens)}
        {filtro("idade", "Idade", Object.fromEntries(b.grupos[0].itens.map((i) => [i.id, i.rotulo])))}
        {filtro("gravidade", "Gravidade", gravidades)}
      </div>
      <div className="ex-tipos" role="group" aria-label="Tipo de lesão">
        {[["", "Todas"], ...Object.entries(tipos)].map(([k, nome]) => (
          <button key={k} aria-pressed={tipo === k} onClick={() => atualizar({ tipo: k })}>
            {nome} <small>{ds.filter((d) => passa(d, k)).length}</small>
          </button>
        ))}
      </div>
      {!lista.length && <p role="status">Nenhuma doença encontrada.</p>}
      <ul className="ex-lista">
        {lista.map((d) => (
          <li key={d.id}>
            <a href={links.ficha(d.id)}>
              <Miniatura d={d} />
              <span>
                <strong>{d.nome}</strong>
                <small>{d.frase}</small>
              </span>
              {d.gravidade !== "ambulatorio" && (
                <b className="ex-selo" data-gravidade={d.gravidade}>
                  {gravidades[d.gravidade]}
                </b>
              )}
            </a>
          </li>
        ))}
      </ul>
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
          {capa(d) && <Fotos figuras={[capa(d)!]} />}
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
