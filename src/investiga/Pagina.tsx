import { useEffect, useState, useRef, type ReactNode } from "react";
import { ClipboardList, Search, X } from "lucide-react";
import { investigar, type Grupo, type Doenca, type Caso } from "../../nucleo/investiga";
import { usarSituacao } from "../treino/situacaoConta";
import { BotoesConta } from "../componentes/ConviteConta";
import { Forca } from "../componentes/Forca";
import { Pistas, primeirasPerguntas, queixas, sistemas, type Escolhas, type Resposta } from "./Pistas";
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
  const [sistema, mudar] = useState("");
  const [busca, buscar] = useState("");
  const [modal, abrir] = useState<Abertura | null>(null);
  const [caso, iniciar] = useState<Caso | null>(visitante ? casos[0] : null);
  const [rodada, reiniciar] = useState(0);
  const [n, revelar] = useState(2);
  const [fim, finalizar] = useState(false);
  const saida = useRef<HTMLElement>(null);
  const nomes = Object.fromEntries(grupos.flatMap((g) => g.itens.map((i) => [i.id, i.rotulo])));
  const idades = grupos.find((g) => g.id === "idade")!.itens;
  const ids = Object.keys(estado);
  const de = (v: Resposta) => ids.filter((i) => estado[i] === v);
  const r = caso
    ? investigar(doencas, caso.marcados)
    : investigar(doencas, de("Tem"), de("Não tem"), de("Não sei"));
  const lista = [...new Set([...r.hipoteses, ...r.alertas])];
  const pergunta = (r.faltam ? primeirasPerguntas(doencas, estado, idades.map((i) => i.id)) : r.perguntas)[0];
  const melhor = r.hipoteses[0];
  function responder(id: string, v: Resposta) {
    const copia = { ...estado };
    if (idades.some((i) => i.id === id)) idades.forEach((i) => delete copia[i.id]);
    if (estado[id] === v) delete copia[id];
    else copia[id] = v;
    alterar(copia);
  }
  function trocar(proximo: Caso | null) {
    reiniciar((v) => v + 1);
    iniciar(proximo);
    revelar(2);
    finalizar(false);
  }
  function novo() {
    const outros = casos.filter((c) => c !== caso);
    trocar(visitante ? casos[0] : (outros[Math.floor(Math.random() * outros.length)] ?? casos[0]));
  }
  return (
    <div className="iv">
      <header className="iv-capa">
        <h1>Investiga</h1>
        <p>Da queixa à hipótese, uma pergunta por vez.</p>
        {!visitante && (
          <div role="group" aria-label="Modo">
            <button aria-pressed={!caso} onClick={() => trocar(null)}>
              <Search size={17} aria-hidden /> Investigar
            </button>
            <button aria-pressed={!!caso} onClick={() => caso ?? novo()}>
              <ClipboardList size={17} aria-hidden /> Resolver um caso
            </button>
          </div>
        )}
      </header>
      {caso ? (
        <>
          <CasoClinico
            key={rodada}
            {...{ caso, n, revelar, doencas, nomes, novo, visitante, fim, finalizar, abrir, r }}
          />
          {visitante && (
            <section className="iv-convite">
              <h2>Monte a sua investigação</h2>
              <p>Com a sua conta, você marca os achados de um quadro e compara as hipóteses.</p>
              <BotoesConta />
            </section>
          )}
        </>
      ) : (
        <div className="iv-mesa">
          <section className="iv-entrada" aria-label="Achados">
            <h2>Idade</h2>
            <div className="iv-chips">
              {idades.map((i) => (
                <button key={i.id} aria-pressed={!!estado[i.id]} onClick={() => responder(i.id, "Tem")}>
                  {i.rotulo}
                </button>
              ))}
            </div>
            <h2>Queixa principal</h2>
            <div className="iv-chips">
              {queixas
                .filter(([id]) => nomes[id])
                .map(([id, nome]) => (
                  <button key={id} aria-pressed={estado[id] === "Tem"} onClick={() => responder(id, "Tem")}>
                    {nome}
                  </button>
                ))}
            </div>
          </section>
          <section className="iv-saida" ref={saida} tabIndex={-1} aria-label="Investigação">
            {pergunta ? (
              <div className="iv-pergunta" aria-live="polite">
                <small>Próxima pergunta</small>
                <strong>{nomes[pergunta]}?</strong>
                <div>
                  {(["Tem", "Não tem", "Não sei"] as const).map((v) => (
                    <button key={v} onClick={() => responder(pergunta, v)}>
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              !ids.length && (
                <div className="iv-pergunta">
                  <small>Para começar</small>
                  <strong>Marque a idade e a queixa.</strong>
                  <p>A partir daí, cada pergunta é escolhida para separar as hipóteses que sobraram.</p>
                </div>
              )
            )}
            {!!ids.length && (
              <div className="iv-selecao">
                {ids
                  .filter((id) => estado[id] !== "Não sei")
                  .map((id) => (
                    <button
                      key={id}
                      data-resposta={estado[id]}
                      aria-label={"Remover " + nomes[id]}
                      onClick={() => responder(id, estado[id])}
                    >
                      {estado[id] === "Não tem" && "Sem: "}
                      {nomes[id]} <X size={13} aria-hidden />
                    </button>
                  ))}
                <button className="iv-mais" onClick={() => alterar({})}>
                  Limpar
                </button>
              </div>
            )}
            <h2>Hipóteses</h2>
            {r.faltam ? (
              <p className="iv-status" role="status">
                {r.faltam === 1 ? "Falta 1 resposta" : "Faltam " + r.faltam + " respostas"} para comparar as
                hipóteses.
              </p>
            ) : (
              <Mural {...{ r, nomes, abrir }} />
            )}
          </section>
          <section className="iv-outros" aria-label="Outros achados">
            <h2>Outros achados</h2>
            <input
              type="search"
              aria-label="Buscar achados"
              placeholder="Buscar: sopro, estridor, plaquetas"
              value={busca}
              onChange={(e) => buscar(e.target.value)}
            />
            {!busca && (
              <div className="iv-sistemas">
                {Object.entries(sistemas).map(([id, nome]) => {
                  const g = grupos.find((x) => x.id === id);
                  const marcados = g?.itens.filter((i) => estado[i.id]).length;
                  return (
                    g && (
                      <button
                        key={id}
                        aria-expanded={sistema === id}
                        onClick={() => mudar(sistema === id ? "" : id)}
                      >
                        {nome}
                        {!!marcados && <b>{marcados}</b>}
                      </button>
                    )
                  );
                })}
              </div>
            )}
            {(busca.trim() || sistema) && <Pistas {...{ grupos, sistema, busca, estado, responder }} />}
          </section>
          {melhor && (
            <button
              className="iv-barra"
              onClick={() => {
                saida.current?.focus({ preventScroll: true });
                saida.current?.scrollIntoView({ block: "start" });
              }}
            >
              <span>
                <b>{melhor.doenca.nome}</b>
                <Forca faixa={melhor.faixa} />
              </span>
              Ver hipóteses
            </button>
          )}
        </div>
      )}
      <p className="iv-aviso">
        {aviso} <a href="#/exantemas">Manual de exantemas</a>
      </p>
      {modal && (
        <Janela fechar={() => abrir(null)}>
          <Dossie aberto={modal} lista={lista} nomes={nomes} doencas={doencas} />
        </Janela>
      )}
    </div>
  );
}
