import { useEffect, useState, useRef, type ReactNode } from "react";
import { X, ClipboardList, ArrowLeft } from "lucide-react";
import { investigar, type Grupo, type Doenca, type Caso } from "../../nucleo/investiga";
import { usarSituacao } from "../treino/situacaoConta";
import { BotoesConta } from "../componentes/ConviteConta";
import { Cena, FiltrosAtlas, gruposDaRegiao, filtros, locais, tamanhos } from "./Cena";
import { etapas, Pistas, type Resposta, type Escolhas } from "./Pistas";
import { Dossie, Mural, type Abertura } from "./Mural";
import { CasoClinico } from "./Caso";
import "./investiga.css";

type Banco = { grupos: Grupo[]; doencas: Doenca[]; casos: Caso[] };
const aviso =
  "Ferramenta de estudo. Não substitui avaliação médica.";
export default function Pagina() {
  const [banco, carregar] = useState<Banco | null>(),
    visitante = usarSituacao() !== "ativa";
  useEffect(() => {
    const c = new AbortController();
    Promise.all(
      ["achados", "doencas", "casos"].map(async (nome) => {
        const r = await fetch(import.meta.env.BASE_URL + "investiga/" + nome + ".json", { signal: c.signal });
        if (!r.ok) throw Error();
        return r.json();
      }),
    )
      .then(([{ grupos }, doencas, casos]) => {
        const disponiveis = casos.filter(
          (c: Caso) => new Set(c.marcados).size >= 3 && !c.marcados.some((i) => i.includes("ancestralidade")),
        );
        if (!grupos?.length || !doencas.length || !disponiveis.length) throw Error();
        carregar({ grupos, doencas, casos: disponiveis });
      })
      .catch(() => {
        if (!c.signal.aborted) carregar(null);
      });
    return () => c.abort();
  }, []);
  if (!banco)
    return (
      <section>
        <a href="#/menu">Voltar ao menu</a>
        <h1>Investiga</h1>
        <p role="status">{banco === null ? "Em preparação" : "Carregando…"}</p>
        <p>{aviso}</p>
      </section>
    );
  return <Painel key={String(visitante)} {...banco} visitante={visitante} />;
}

function Janela({ fechar, children }: { fechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog className="iv-janela" aria-label="Investiga" ref={ref} onCancel={fechar}>
      <button className="iv-fechar" onClick={fechar}>
        <X size={18} /> Fechar
      </button>
      {children}
    </dialog>
  );
}

function Painel({ grupos, doencas, casos, visitante }: Banco & { visitante: boolean }) {
  const [estado, alterar] = useState<Escolhas>({});
  const [etapa, mudar] = useState("Achados");
  const [regiao, focar] = useState("");
  const [busca, buscar] = useState("");
  const [dia, dias] = useState(0);
  const [modal, abrir] = useState<Abertura | "conta" | null>(null);
  const [caso, iniciar] = useState<Caso | null>(null);
  const [rodada, reiniciar] = useState(0);
  const [n, revelar] = useState(1);
  const [fim, finalizar] = useState(false);
  const centro = useRef<HTMLElement>(null),
    direita = useRef<HTMLElement>(null);
  const nomes = Object.fromEntries(grupos.flatMap((g) => g.itens.map((i) => [i.id, i.rotulo])));
  const idades = grupos.find((g) => g.id === "idade")!.itens.map((i) => i.id);
  const ids = Object.keys(estado);
  const sim = caso ? caso.marcados.slice(0, n) : ids.filter((i) => estado[i] === "Tem");
  const idade = idades.findIndex((i) => sim.includes(i));
  const faixa = tamanhos[[0, 0, 1, 1, 2, 2, 3, 4][idade]];
  const r = caso
    ? investigar(doencas, fim ? sim : [])
    : investigar(
        doencas,
        sim,
        ids.filter((i) => estado[i] === "Não tem"),
        ids.filter((i) => estado[i] === "Não sei"),
      );
  const lista = [...new Set([...r.hipoteses, ...r.alertas])];
  useEffect(() => {
    if (modal || caso || visitante) return;
    function tecla(e: KeyboardEvent) {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName)
      )
        return;
      if (e.key.toLowerCase() === "l") {
        e.preventDefault();
        centro.current?.querySelector("input")?.focus();
      }
      if (e.key.toLowerCase() === "m") {
        direita.current?.focus();
        direita.current?.scrollIntoView({ block: "nearest" });
      }
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [modal, caso, visitante]);
  function responder(id: string, v: Resposta, fixar = false) {
    if (visitante) {
      abrir("conta");
      return;
    }
    const copia = { ...estado };
    if (idades.includes(id)) {
      idades.forEach((i) => delete copia[i]);
      if (!fixar && tamanhos.includes(regiao)) focar("");
    }
    if (estado[id] === v && !fixar) delete copia[id];
    else copia[id] = v;
    alterar(copia);
    direita.current?.scrollTo(0, 0);
  }
  function discar(d: number) {
    dias(d);
    responder(idades[d < 7 ? 0 : d < 29 ? 1 : 2], "Tem", true);
  }
  function ir(e: string, alvo = "") {
    mudar(e);
    focar(alvo);
    buscar("");
    centro.current?.scrollTo(0, 0);
  }
  function selecionar(nome: string) {
    if (visitante) {
      abrir("conta");
      return;
    }
    const pos = tamanhos.indexOf(nome);
    if (pos < 0 && !locais.includes(nome) && matchMedia("(max-width:950px)").matches)
      requestAnimationFrame(() => centro.current?.scrollIntoView({ block: "start" }));
    if (pos >= 0) {
      ir("Idade", nome);
      if (!pos) discar(dia);
      if (pos >= 3) responder(idades[pos + 3], "Tem", true);
    } else ir(locais.includes(nome) ? "Contexto" : "Achados", !busca && regiao === nome ? "" : nome);
  }
  function trocar(proximo: Caso | null) {
    reiniciar((v) => v + 1);
    iniciar(proximo);
    revelar(1);
    finalizar(false);
  }
  function novo() {
    const outros = casos.filter((c) => c !== caso);
    trocar(visitante ? casos[0] : (outros[Math.floor(Math.random() * outros.length)] ?? casos[0]));
  }
  return (
    <div className="iv">
      <div className="iv-topo">
        <div>
          <h1>Investiga</h1>
          <span>Do achado à hipótese</span>
        </div>
        <button className="iv-acao" onClick={() => (caso ? trocar(null) : novo())}>
          {caso ? (
            <>
              <ArrowLeft size={17} />
              Voltar à investigação
            </>
          ) : (
            <>
              <ClipboardList size={17} />
              Caso clínico
            </>
          )}
        </button>
      </div>
      <div className={"iv-paineis" + (caso ? " iv-caso" : "")}>
        <Cena
          etapa={caso ? "Caso" : etapa}
          regiao={busca ? "" : regiao}
          escolher={selecionar}
          lactente={idade >= 0 && idade < 5}
          febre={sim.some((i) => i.startsWith("febre"))}
          ativa={(nome) =>
            grupos.some(
              (g) =>
                gruposDaRegiao(nome).includes(g.id) &&
                g.itens.some((i) => sim.includes(i.id) && (!filtros[nome] || filtros[nome].test(i.id))),
            )
          }
        />
        {caso ? (
          <CasoClinico
            key={rodada}
            {...{ caso, n, revelar, doencas, nomes, novo, visitante, fim, finalizar, abrir, r }}
          />
        ) : visitante ? (
          <section className="iv-convite">
            <h2>Achados e hipóteses</h2>
            <p>
              Explore um caso de exemplo ou entre na sua conta para selecionar achados e comparar hipóteses.
            </p>
            <button className="iv-acao" onClick={novo}>
              Caso de exemplo
            </button>
            <BotoesConta />
          </section>
        ) : (
          <>
            <section className="iv-centro" aria-label="Achados" ref={centro}>
              <div className="iv-filtros">
                {etapas.map((e) => (
                  <button key={e} aria-pressed={!busca && etapa === e} onClick={() => ir(e)}>
                    {e}
                  </button>
                ))}
              </div>
              <input
                type="search"
                aria-label="Buscar achados"
                aria-keyshortcuts="L"
                placeholder="Buscar em todos os achados"
                value={busca}
                onChange={(e) => buscar(e.target.value)}
              />
              <button
                className="iv-atalho"
                onClick={() => {
                  direita.current?.focus();
                  direita.current?.scrollIntoView({ block: "start" });
                }}
              >
                Hipóteses · {r.hipoteses.length}
              </button>
              {!busca && <FiltrosAtlas {...{ etapa, regiao, faixa }} escolher={selecionar} />}
              <Pistas
                key={etapa + regiao + busca}
                {...{ grupos, etapa, regiao, busca, estado, responder, dia, discar }}
                limpar={() => ir(etapa)}
              />
            </section>
            <section
              className="iv-resultados"
              ref={direita}
              tabIndex={-1}
              aria-label="Hipóteses"
              aria-keyshortcuts="M"
            >
              <div className="iv-topo">
                <h2>Hipóteses</h2>
                {!!ids.length && (
                  <button
                    onClick={() => {
                      alterar({});
                      dias(0);
                      ir("Achados");
                    }}
                  >
                    Limpar
                  </button>
                )}
              </div>
              {!!ids.length && (
                <details open={ids.length <= 3}>
                  <summary>Seleção ({ids.length})</summary>
                  {ids.map((id) => (
                    <button
                      key={id}
                      onClick={() => responder(id, estado[id])}
                      aria-label={"Remover " + nomes[id]}
                    >
                      {estado[id] !== "Tem" && estado[id] + " · "}
                      {nomes[id]} ×
                    </button>
                  ))}
                </details>
              )}
              <Mural {...{ r, nomes, abrir, responder }} />
              <button className="iv-atalho" onClick={() => centro.current?.querySelector("input")?.focus()}>
                Voltar aos achados
              </button>
            </section>
          </>
        )}
      </div>
      <a className="botao" href="#/exantemas">Manual de exantemas</a>
      <p className="iv-aviso">{aviso}</p>
      {modal && (
        <Janela fechar={() => abrir(null)}>
          {modal === "conta" ? (
            <>
              <h2>Entre para investigar</h2>
              <BotoesConta />
            </>
          ) : (
            <Dossie aberto={modal} lista={lista} nomes={nomes} doencas={doencas} />
          )}
        </Janela>
      )}
    </div>
  );
}
