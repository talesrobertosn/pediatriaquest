import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  Smartphone,
  TriangleAlert,
  ArrowLeft,
  Search,
  CalendarRange,
  Map,
  Files,
  Network,
  Volume2,
  VolumeX,
  Moon,
  Sun,
  Dices,
  List,
  ChevronRight,
  ChevronLeft,
  X,
} from "lucide-react";
import { investigar, type Grupo, type Doenca, type Caso } from "../../nucleo/investiga";
import { usarSituacao } from "../treino/situacaoConta";
import { BotoesConta } from "../componentes/ConviteConta";
import { useTurma } from "../componentes/Turma";
import { Figura, Cena, gruposDaRegiao, filtros, locais, tamanhos } from "./Cena";
import { etapas, Opcoes, Pistas, type Resposta, type Escolhas } from "./Pistas";
import { Dossie, Mural, type Abertura } from "./Mural";
import { Jogo } from "./Caso";
import "./investiga.css";

type Banco = { grupos: Grupo[]; doencas: Doenca[]; casos: Caso[] };
const icones = [Search, CalendarRange, Map, Files, Network];
const aviso =
  "Ferramenta de estudo. Não substitui avaliação médica. Conteúdo ainda não revisado pela pediatra.";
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
        const jogaveis = casos.filter(
          (c: Caso) => new Set(c.marcados).size >= 3 && !c.marcados.some((i) => i.includes("ancestralidade")),
        );
        if (!grupos?.length || !doencas.length || !jogaveis.length) throw Error();
        carregar({ grupos, doencas, casos: jogaveis });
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
        <h1>Gigi Investiga</h1>
        <p role="status">{banco === null ? "Em preparação" : "Abrindo o quarto…"}</p>
        <p>{aviso}</p>
      </section>
    );
  return <Quarto key={String(visitante)} {...banco} visitante={visitante} />;
}

function Janela({ fechar, children }: { fechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog className="iv-janela" aria-label="Gigi Investiga" ref={ref} onCancel={fechar}>
      <button className="iv-fechar" onClick={fechar}>
        <X size={18} /> Fechar
      </button>
      {children}
    </dialog>
  );
}

function Quarto({ grupos, doencas, casos, visitante }: Banco & { visitante: boolean }) {
  const { pausa, escuro, trocar } = useTurma();
  const [estado, alterar] = useState<Escolhas>({}),
    [etapa, mudar] = useState("Bento"),
    [regiao, focar] = useState(""),
    [dia, dias] = useState(0);
  const [modal, abrir] = useState<Abertura | "conta" | null>(null),
    [som, ligar] = useState(false),
    [alta, ampliar] = useState(false);
  const [rodada, jogar] = useState({ n: 0, i: 0 }),
    [final, terminar] = useState<ReturnType<typeof investigar> | null>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    const atualizar = () => {
      if (viewport && viewport.scale === 1)
        document.documentElement.style.setProperty("--iv-altura", viewport.height + "px");
    };
    atualizar();
    viewport?.addEventListener("resize", atualizar);
    return () => {
      viewport?.removeEventListener("resize", atualizar);
      document.documentElement.style.removeProperty("--iv-altura");
    };
  }, []);
  const [inclinacao, pedir] = useState(
    () =>
      navigator.maxTouchPoints > 0 &&
      typeof DeviceOrientationEvent !== "undefined" &&
      "requestPermission" in DeviceOrientationEvent,
  );
  const voo = useRef<{ id: string; x: number; y: number }>();
  useLayoutEffect(() => {
    if (!voo.current || pausa) return;
    const { id, x, y } = voo.current;
    voo.current = undefined;
    const alvo = document.querySelector(".iv nav button:nth-child(5)")!.getBoundingClientRect();
    const nota = document.createElement("span");
    nota.className = "iv-bilhete";
    nota.textContent = nomes[id];
    nota.setAttribute("aria-hidden", "true");
    document.body.appendChild(nota);
    const pos = (x: number, y: number) => "translate(" + x + "px," + y + "px) translate(-50%,-50%)";
    nota.animate(
      [
        { transform: pos(x, y) + " rotate(-8deg)" },
        { transform: pos(alvo.x + alvo.width / 2, alvo.y) + " scale(.32)", opacity: 0.15 },
      ],
      { duration: 510, easing: "cubic-bezier(.18,.7,.4,1)" },
    ).onfinish = () => nota.remove();
    return () => nota.remove();
  }, [estado, pausa]);
  const audio = useRef<AudioContext>(),
    folha = useRef<HTMLDivElement>(null),
    toque = useRef([0, 0]);
  const jogo = etapa === "Caso",
    lista = etapa === "Lista",
    mural = etapa === "Mural";
  const idades = grupos.find((g) => g.id === "idade")!.itens.map((i) => i.id);
  const [revelados, revelar] = useState(1);
  const nomes = Object.fromEntries(grupos.flatMap((g) => g.itens.map((i) => [i.id, i.rotulo])));
  const ids = Object.keys(estado),
    sim = ids.filter((i) => estado[i] === "Tem"),
    nao = ids.filter((i) => estado[i] === "Não tem");
  const pistasVisiveis = jogo ? casos[rodada.i].marcados.slice(0, final ? undefined : revelados) : sim;
  const idade = idades.find((id) => pistasVisiveis.includes(id));
  const lactente =
    !!idade && ["rn-precoce", "rn-tardio", "lactente-novo", "lactente", "um-dois"].includes(idade);
  const faixa = idade ? tamanhos[[0, 0, 1, 1, 2, 2, 3, 4][idades.indexOf(idade)]] : "";
  const r = jogo
    ? (final ?? investigar([], []))
    : investigar(
        doencas,
        sim,
        nao,
        ids.filter((i) => estado[i] === "Não sei"),
      );
  const elegiveis = [...new Set([...r.hipoteses, ...r.alertas])];
  const pergunta = r.perguntas[0];
  const etiquetas = { ...nomes };
  for (const i of ids) if (estado[i] !== "Tem") etiquetas[i] = estado[i] + " · " + nomes[i];
  function tocar(tipo: number) {
    if (!pausa) navigator.vibrate?.(10);
    if (!som || !window.AudioContext) return;
    const a = (audio.current ??= new AudioContext()),
      g = a.createGain(),
      t = a.currentTime;
    g.connect(a.destination);
    g.gain.setValueAtTime(0.055, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    if (tipo === 0) {
      const b = a.createBuffer(1, Math.floor(a.sampleRate * 0.16), a.sampleRate);
      const dados = b.getChannelData(0);
      for (let j = 0; j < dados.length; j++) dados[j] = Math.random() * 2 - 1;
      const s = a.createBufferSource();
      s.buffer = b;
      s.connect(g);
      s.start();
    } else {
      const o = a.createOscillator();
      o.frequency.value = tipo === 1 ? 1100 : 450;
      o.frequency.exponentialRampToValueAtTime(160, t + 0.08);
      o.connect(g);
      o.start();
      o.stop(t + 0.12);
    }
  }
  useEffect(
    () => () => {
      void audio.current?.close();
    },
    [],
  );
  function ir(e: string, alvo = "") {
    if (visitante && e !== "Bento" && e !== "Caso") {
      abrir("conta");
      return;
    }
    if (e === "Lista") requestAnimationFrame(() => folha.current?.querySelector("input")?.focus());
    else if (document.activeElement?.closest("nav,.iv-folha"))
      requestAnimationFrame(() => folha.current?.focus({ preventScroll: true }));
    mudar(e);
    focar(alvo);
    ampliar(e === "Mural" || e === "Lista" || e === "Caso");
    folha.current?.scrollTo(0, 0);
  }
  function selecionar(nome: string) {
    if (visitante) {
      abrir("conta");
      return;
    }
    if (nome === "Exames") ir(nome);
    else if (!nome) ir(etapa);
    else if (tamanhos.includes(nome)) {
      ir("Idade", nome);
      if (nome === tamanhos[0]) discar(dia);
      if (tamanhos.indexOf(nome) >= 3) responder(idades[tamanhos.indexOf(nome) + 3], "Tem", true);
    } else ir(locais.includes(nome) ? "Mapa" : "Bento", nome);
  }
  function responder(id: string, v: Resposta, fixar = false) {
    if (visitante) {
      abrir("conta");
      return;
    }
    if (fixar && estado[id] === v) return;
    const copia = { ...estado };
    if (idades.includes(id)) idades.forEach((i) => delete copia[i]);
    if (estado[id] === v && !fixar) delete copia[id];
    else {
      copia[id] = v;
      const alvo = document.activeElement?.getBoundingClientRect();
      if (!pausa && alvo && alvo.width < innerWidth)
        voo.current = { id, x: alvo.x + alvo.width / 2, y: alvo.y };
    }
    alterar(copia);
  }
  function discar(n: number) {
    dias(n);
    responder(idades[n < 7 ? 0 : n < 29 ? 1 : 2], "Tem", true);
  }
  function nova() {
    const i = visitante
      ? 0
      : rodada.n && casos.length > 1
        ? (rodada.i + 1 + Math.floor(Math.random() * (casos.length - 1))) % casos.length
        : Math.floor(Math.random() * casos.length);
    jogar({ i, n: rodada.n + 1 });
    terminar(null);
    revelar(1);
    ir("Caso");
  }
  function avancar(delta: number) {
    const atual = Math.max(0, etapas.indexOf(etapa));
    ir(etapas[(atual + delta + etapas.length) % etapas.length]);
  }
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (
        modal ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName)
      )
        return;
      if (e.key === "Escape") ir("Bento");
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") avancar(e.key === "ArrowRight" ? 1 : -1);
      if (e.key.toLowerCase() === "l") ir("Lista");
      if (e.key.toLowerCase() === "m") ir("Mural");
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });
  const painel = (
    <>
      <h2>Hipóteses</h2>
      <div role="status">
        {r.faltam
          ? "Marque pelo menos três achados."
          : !r.hipoteses.length
            ? "Nenhuma hipótese combina. Revise os achados."
            : "Primeira hipótese · " + r.hipoteses[0].doenca.nome}
      </div>
      {pergunta && (
        <fieldset className="iv-pergunta">
          <legend>O que perguntar agora</legend>
          <b aria-live="polite">{nomes[pergunta]}?</b>
          <Opcoes id={pergunta} responder={responder} />
        </fieldset>
      )}
      {r.perguntas.length > 1 && (
        <details>
          <summary>Mais perguntas</summary>
          {r.perguntas.slice(1).map((id) => (
            <fieldset key={id}>
              <legend>{nomes[id]}?</legend>
              <Opcoes id={id} responder={responder} />
            </fieldset>
          ))}
        </details>
      )}
      <Mural
        lista={r.hipoteses}
        ids={ids}
        nomes={etiquetas}
        abrir={abrir}
        remover={(i) => responder(i, estado[i])}
        final={false}
      />
      <details>
        <summary>Como ler as hipóteses</summary>
        <p>
          Marca da doença pesa mais que achado comum, e achado comum pesa mais que achado possível. Pista
          rara, que aparece em poucas doenças, pesa mais que pista que aparece em muitas. A idade ajuda ou
          atrapalha.
        </p>
        <p>
          O fio cortado fala contra. “Combina muito”, “combina” e “vale lembrar” dizem o quanto as pistas
          marcadas se parecem com a doença. Não são a chance de a criança ter a doença. A faixa “Não
          deixe passar” guarda doenças graves que ainda têm pista importante, mesmo quando outra combina mais.
        </p>
      </details>
    </>
  );
  return (
    <div
      className={"iv " + (alta ? "iv-alta " : "") + (lista ? "iv-lista " : "") + (jogo ? "iv-jogo " : "")}
      onClickCapture={(e) => {
        const b = (e.target as HTMLElement).closest("button");
        if (b) tocar(b.closest("fieldset") ? 1 : b.closest("nav") ? 0 : 2);
      }}
    >
      <header>
        <a href="#/menu" aria-label="Voltar ao menu">
          <ArrowLeft />
        </a>
        {!jogo && <Figura nome="gigi-lupa" classe="iv-gigi" />}
        <h1>
          Gigi <span>Investiga</span>
        </h1>
        <button
          title="Modo lista (L)"
          aria-label={lista ? "Modo cena" : "Modo lista"}
          onClick={() => ir(lista ? "Bento" : "Lista")}
        >
          <List />
          <span>{lista ? "Modo cena" : "Modo lista"}</span>
        </button>
        {inclinacao && !pausa && (
          <button
            aria-label="Ativar inclinação"
            onClick={async () => {
              try {
                await (
                  DeviceOrientationEvent as unknown as { requestPermission: () => Promise<string> }
                ).requestPermission();
              } catch {}
              pedir(false);
            }}
            title="Ativar inclinação"
          >
            <Smartphone />
          </button>
        )}
        <button aria-label="Som" aria-pressed={som} onClick={() => ligar(!som)}>
          {som ? <Volume2 /> : <VolumeX />}
        </button>
        <button aria-label="Trocar iluminação" onClick={trocar}>
          {escuro ? <Sun /> : <Moon />}
        </button>
      </header>
      <div
        className="iv-palco"
        onTouchStart={(e) => {
          toque.current = [e.touches[0].clientX, e.touches[0].clientY];
        }}
        onTouchEnd={(e) => {
          if ((e.target as HTMLElement).closest("input,select,.iv-disco,.iv-trilho")) return;
          const dx = e.changedTouches[0].clientX - toque.current[0],
            dy = e.changedTouches[0].clientY - toque.current[1];
          if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) avancar(dx < 0 ? 1 : -1);
          else if (Math.abs(dy) > 40 && (e.target as HTMLElement).closest(".iv-alca")) ampliar(dy < 0);
        }}
      >
        {lista ? (
          <div className="iv-folha iv-lateral">{painel}</div>
        ) : (
          <Cena
            etapa={etapa}
            regiao={regiao}
            escolher={selecionar}
            lactente={lactente}
            faixa={faixa}
            febre={pistasVisiveis.some((i) => i.startsWith("febre"))}
            ativa={(nome) =>
              tamanhos.includes(nome)
                ? nome === regiao
                : grupos.some(
                    (g) =>
                      gruposDaRegiao(nome).includes(g.id) &&
                      g.itens.some((i) => sim.includes(i.id) && (!filtros[nome] || filtros[nome].test(i.id))),
                  )
            }
          />
        )}
        <div
          className={"iv-folha " + (regiao === tamanhos[0] ? "iv-bebe" : "")}
          ref={folha}
          tabIndex={0}
          role="region"
          aria-label={"Painel de investigação · " + (regiao || etapa)}
        >
          <button
            className="iv-alca"
            aria-label={alta ? "Recolher painel" : "Ampliar painel"}
            onClick={() => ampliar(!alta)}
          >
            <i />
          </button>
          <div key={etapa + regiao} className="iv-chega">
            {jogo ? (
              <Jogo
                key={rodada.n}
                caso={casos[rodada.i]}
                n={revelados}
                revelar={revelar}
                doencas={doencas}
                nomes={nomes}
                abrir={abrir}
                terminar={(v) => {
                  terminar(v);
                  folha.current?.scrollTo(0, 0);
                }}
                novo={nova}
                sair={() => ir("Bento")}
                visitante={visitante}
              />
            ) : mural ? (
              painel
            ) : (
              <>
                <div className="iv-titulo">
                  <button aria-label="Etapa anterior" onClick={() => avancar(-1)}>
                    <ChevronLeft />
                  </button>
                  <h2>
                    {regiao ||
                      (
                        {
                          Bento: "O que a criança tem?",
                          Mapa: "Onde a criança vive?",
                          Idade: "Idade da criança",
                          Exames: "Exames e laudos",
                          Lista: "Modo lista",
                        } as Record<string, string>
                      )[etapa]}
                  </h2>
                  <button aria-label="Próxima etapa" onClick={() => avancar(1)}>
                    <ChevronRight />
                  </button>
                </div>
                {visitante ? (
                  <>
                    <p>
                      Resolva um caso de exemplo. Entre na sua conta para montar as suas próprias
                      investigações.
                    </p>
                    <button className="iv-ouro" onClick={nova}>
                      <Dices /> Caso de exemplo
                    </button>
                    <BotoesConta />
                  </>
                ) : (
                  <>
                    {!lista && (
                      <div className="iv-trilho" aria-live="polite">
                        {ids.length
                          ? ids
                              .slice()
                              .reverse()
                              .map((i) => (
                                <button key={i} className="iv-voa" onClick={() => responder(i, estado[i])}>
                                  {etiquetas[i]} ×
                                </button>
                              ))
                          : "Marque três achados para ver as hipóteses."}
                      </div>
                    )}
                    {!lista && !!r.hipoteses.length && (
                      <button className="iv-resumo" onClick={() => ir("Mural")}>
                        <Network size={18} />
                        {r.hipoteses[0].doenca.nome} · {r.hipoteses[0].faixa}
                      </button>
                    )}
                    <Pistas
                      grupos={grupos}
                      etapa={etapa}
                      regiao={regiao}
                      escolher={selecionar}
                      estado={estado}
                      responder={responder}
                      dia={dia}
                      discar={discar}
                    />
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      {!!r.alertas.length && (
        <aside className="iv-alerta">
          <strong>
            <TriangleAlert size={18} /> Não deixe passar
          </strong>
          <div className="iv-trilho">
            {r.alertas.map((h) => (
              <button key={h.doenca.id} onClick={() => abrir({ h })}>
                {h.doenca.nome}
              </button>
            ))}
          </div>
        </aside>
      )}
      <nav aria-label="Etapas">
        {etapas.map((e, i) => {
          const Icone = icones[i];
          return (
            <button key={e} aria-current={e === etapa ? "step" : undefined} onClick={() => ir(e)}>
              <Icone />
              {({ Bento: "Achados", Mapa: "Local", Mural: "Hipóteses" } as Record<string, string>)[e] ?? e}
              {e === "Mural" && !jogo && ids.length > 0 && <b>{ids.length}</b>}
            </button>
          );
        })}
        <button className="iv-ouro" aria-label="Caso clínico" onClick={nova}>
          <Dices />
          Caso<span>clínico</span>
        </button>
      </nav>
      <footer>{aviso}</footer>
      {modal && (
        <Janela fechar={() => abrir(null)}>
          {modal === "conta" ? (
            <>
              <h2>Entre para investigar</h2>
              <BotoesConta />
            </>
          ) : (
            <Dossie aberto={modal} lista={elegiveis} nomes={nomes} doencas={doencas} />
          )}
        </Janela>
      )}
    </div>
  );
}
