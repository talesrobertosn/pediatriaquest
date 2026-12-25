import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, X } from "lucide-react";
import { investigar, type Grupo, type Doenca, type Caso } from "../../nucleo/investiga";
import { usarSituacao } from "../treino/situacaoConta";
import { lerConsulta } from "../rota";
import { janelaDoEndereco, type Janela as JanelaAberta } from "./janela";
import { CasoClinico } from "./Caso";
import { casoDoDia, sortearCaso } from "./casos";
import { Dossie, type Abertura } from "./Dossie";
import { Convite, Entrada } from "./Entrada";
import { Mesa } from "./Mesa";
import { todasAsHipoteses } from "./Mural";
import { primeirasPerguntas, sistemas, type Escolhas, type Resposta } from "./Pistas";
import "./investiga.css";

type Banco = { grupos: Grupo[]; doencas: Doenca[]; casos: Caso[] };
const aviso = "Ferramenta de estudo. Não substitui avaliação médica.";
export default function Pagina() {
  const [banco, carregar] = useState<Banco | null>(),
    [tentativa, tentar] = useState(0),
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
  }, [tentativa]);
  if (!banco)
    return (
      <div className="iv">
        <h1>Investiga</h1>
        {banco === null ? (
          <section className="iv-folha iv-falha">
            <p role="status">Não foi possível abrir os casos agora. Confira a conexão e tente de novo.</p>
            <div className="iv-acoes">
              <button
                type="button"
                className="iv-principal"
                onClick={() => {
                  carregar(undefined);
                  tentar(tentativa + 1);
                }}
              >
                Tentar de novo
              </button>
              <a className="iv-link" href="#/menu">
                Voltar ao menu
              </a>
            </div>
          </section>
        ) : (
          <div className="iv-espera">
            <p role="status">Carregando os casos…</p>
          </div>
        )}
        <p className="iv-aviso">{aviso}</p>
      </div>
    );
  return <Painel key={String(visitante)} {...banco} visitante={visitante} />;
}

function Janela({ fechar, nome, children }: { fechar: () => void; nome: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className="iv iv-janela"
      aria-label={nome}
      ref={ref}
      onCancel={fechar}
      onClick={(e) => e.target === e.currentTarget && fechar()}
    >
      <div>
        <header>
          <span>Ficha da hipótese</span>
          <button type="button" onClick={fechar}>
            <X size={18} aria-hidden /> Fechar
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

/** O quadro em montagem sobrevive a uma ida ao resumo e volta. Some ao fechar a aba. */
const guardado = "ped-investiga-mesa";
function lerQuadro(nomes: Record<string, string>): Escolhas {
  try {
    const q: unknown = JSON.parse(sessionStorage.getItem(guardado) ?? "{}");
    return Object.fromEntries(
      Object.entries(q as Escolhas).filter(([id, v]) => nomes[id] && ["Tem", "Não tem", "Não sei"].includes(v)),
    );
  } catch {
    return {};
  }
}

function Painel({ grupos, doencas, casos, visitante }: Banco & { visitante: boolean }) {
  const itens = grupos.flatMap((g) => g.itens.map((i) => ({ ...i, sistema: sistemas[g.id] ?? g.nome })));
  const nomes = Object.fromEntries(itens.map((i) => [i.id, i.rotulo]));
  const sistemaDe = Object.fromEntries(itens.map((i) => [i.id, i.sistema]));
  const idades = grupos.find((g) => g.id === "idade")!.itens;
  const [passos, registrar] = useState<Escolhas[]>(() => [lerQuadro(nomes)]);
  const [janela, guardarJanela] = useState<JanelaAberta<Abertura> | null>(null);
  const abrir = (ficha: Abertura | null) => guardarJanela(ficha && { conteudo: ficha, endereco: location.hash });
  const modal = janelaDoEndereco(janela, location.hash);
  const [rodada, repetir] = useState(0);
  const estado = passos[passos.length - 1];
  useEffect(() => {
    try {
      sessionStorage.setItem(guardado, JSON.stringify(estado));
    } catch {}
  }, [estado]);

  // A tela vem do endereço: assim o voltar do navegador sai do caso e volta para a entrada.
  const consulta = lerConsulta();
  const hoje = visitante ? 0 : casoDoDia(casos.length);
  const pedido = consulta.get("caso");
  const numero = visitante ? 0 : Number(pedido);
  const caso = pedido === null ? undefined : (casos[numero] ?? casos[hoje]);
  const livre = !caso && consulta.has("livre");
  const faixa = idades.find((i) => i.id === consulta.get("idade"))?.id ?? "";

  const de = (v: Resposta) => Object.keys(estado).filter((i) => estado[i] === v);
  const r = caso
    ? investigar(doencas, caso.marcados)
    : investigar(doencas, de("Tem"), de("Não tem"), de("Não sei"));
  const pergunta = (r.faltam ? primeirasPerguntas(doencas, estado, idades.map((i) => i.id)) : r.perguntas)[0];
  const alterar = (novo: Escolhas) => registrar((p) => [...p.slice(-30), novo]);
  function responder(id: string, v: Resposta) {
    const copia = { ...estado };
    if (idades.some((i) => i.id === id)) idades.forEach((i) => delete copia[i.id]);
    delete copia[id];
    if (estado[id] !== v) copia[id] = v;
    alterar(copia);
  }
  const irPara = (consulta: string) => {
    location.hash = "#/investiga?" + consulta;
  };
  function sortear(idade = "") {
    if (visitante) {
      repetir(rodada + 1);
      window.scrollTo(0, 0);
      return;
    }
    irPara("caso=" + sortearCaso(casos, caso ? casos.indexOf(caso) : hoje, idade) + (idade && "&idade=" + idade));
  }
  const titulo = livre
    ? "Investigação livre"
    : visitante
      ? "Caso de exemplo"
      : caso === casos[hoje]
        ? "Caso do dia"
        : "Caso clínico";
  return (
    <div className="iv">
      {(caso || livre) && (
        <header className="iv-topo">
          <a className="iv-link" href="#/investiga">
            <ArrowLeft size={17} aria-hidden /> Investiga
          </a>
          <h1>{titulo}</h1>
          {faixa && caso && <small>{nomes[faixa]}</small>}
        </header>
      )}
      {caso ? (
        <>
          <CasoClinico
            key={casos.indexOf(caso) + "-" + rodada}
            {...{ caso, doencas, nomes, sistemaDe, visitante, abrir, r }}
            novo={() => sortear(faixa)}
          />
          {visitante && <Convite />}
        </>
      ) : livre && visitante ? (
        <Convite />
      ) : livre ? (
        <Mesa
          {...{ grupos, nomes, estado, responder, pergunta, r, abrir }}
          limpar={() => alterar({})}
          desfazer={passos.length > 1 ? () => registrar((p) => p.slice(0, -1)) : undefined}
        />
      ) : (
        <Entrada
          {...{ hoje, grupos, nomes, visitante, sortear }}
          casoDeHoje={casos[hoje]}
          marcados={Object.values(estado).filter((v) => v !== "Não sei").length}
          comecar={(id) => {
            alterar({ [id]: "Tem" });
            irPara("livre=1");
          }}
        />
      )}
      <p className="iv-aviso">
        {aviso} <a href="#/exantemas">Manual de exantemas</a>
      </p>
      {modal && (
        <Janela fechar={() => abrir(null)} nome={modal.h.doenca.nome}>
          <Dossie aberto={modal} lista={todasAsHipoteses(r)} nomes={nomes} doencas={doencas} />
        </Janela>
      )}
    </div>
  );
}
