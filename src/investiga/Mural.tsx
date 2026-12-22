import { useLayoutEffect, useRef, useState } from "react";
import type { Doenca, Fonte, Hipotese, Motivo } from "../../nucleo/investiga";
import { useTurma } from "../componentes/Turma";
import { arte } from "./Cena";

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
      </b>{" "}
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
      <h2>
        <img src={arte("pasta")} alt="" width={54} height={41} decoding="async" loading="lazy" /> {d.nome}
      </h2>
      <h3>O que somou</h3>
      {h.somou.map((m) => (
        <Razao key={m.id} m={m} nomes={nomes} />
      ))}
      <h3>O que falou contra</h3>
      {h.contra.length ? (
        h.contra.map((m) => <Razao key={m.id} m={m} nomes={nomes} />)
      ) : (
        <p>Nenhuma pista contrária marcada.</p>
      )}
      {notas(
        "O que falta procurar",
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
        {d.resumo && <a href={"#/resumos/" + encodeURIComponent(d.resumo)}>Ler no resumo {d.trechoResumo}</a>}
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
          <a href="#/treinar">Treinar questões</a>
        )}
        <a href="#/flashcards">Rever flashcards</a>
      </div>
    </article>
  );
}

export type Abertura = { h: Hipotese; m?: Motivo };
export function Dossie({
  aberto,
  lista,
  nomes,
  doencas,
}: {
  aberto: Abertura;
  lista: Hipotese[];
  nomes: Rotulos;
  doencas: Doenca[];
}) {
  const [outra, comparar] = useState("");
  const [fio, mostrar] = useState(aberto.m);
  const a = aberto.h,
    b = lista.find((x) => x.doenca.id === outra);
  const comuns = a.doenca.achados.filter(
    (x) => !x.id.includes("ancestralidade") && b?.doenca.achados.some((y) => x.id === y.id),
  );
  if (fio)
    return (
      <>
        <h2>{a.doenca.nome}</h2>
        <Razao m={fio} nomes={nomes} />
        <button onClick={() => mostrar(undefined)}>Abrir dossiê</button>
      </>
    );
  return (
    <>
      {lista.length > 1 && (
        <label>
          Comparar duas hipóteses
          <select value={outra} onChange={(e) => comparar(e.target.value)}>
            <option value="">Escolha a segunda hipótese</option>
            {lista
              .filter((h) => h !== a)
              .map((h) => (
                <option key={h.doenca.id} value={h.doenca.id}>
                  {h.doenca.nome}
                </option>
              ))}
          </select>
        </label>
      )}
      <div className={b ? "iv-dupla" : ""}>
        <Pasta h={a} nomes={nomes} doencas={doencas} />
        {b && (
          <>
            <section>
              <h3>Pistas em comum</h3>
              {comuns.length ? comuns.map((x) => <p key={x.id}>{nomes[x.id]}</p>) : "Sem pistas em comum."}
            </section>
            <Pasta h={b} nomes={nomes} doencas={doencas} />
          </>
        )}
      </div>
    </>
  );
}

type Fio = { caminho: Path2D; alvo: Abertura };
export function Mural({
  lista,
  ids,
  nomes,
  abrir,
  remover,
  final,
}: {
  lista: Hipotese[];
  ids: string[];
  nomes: Rotulos;
  abrir: (a: Abertura) => void;
  remover?: (i: string) => void;
  final: boolean;
}) {
  const tela = useRef<HTMLCanvasElement>(null),
    fios = useRef<Fio[]>([]),
    anteriores = useRef(new Map<string, number>());
  const { pausa } = useTurma();
  const [todos, expandir] = useState(false);
  const topo = todos ? lista : lista.slice(0, 5);
  useLayoutEffect(() => {
    const c = tela.current!,
      ctx = c.getContext("2d")!,
      painel = c.parentElement!;
    const cartoes = Array.from(painel.querySelectorAll<HTMLElement>("[data-ficha]"));
    const marcadores = Array.from(painel.querySelectorAll<HTMLElement>("[data-pista]"));
    const posicoes = new Map<string, number>();
    cartoes.forEach((el, i) => {
      const id = el.dataset.ficha!,
        antes = anteriores.current.get(id);
      posicoes.set(id, el.offsetTop);
      if (!pausa && antes !== el.offsetTop)
        el.animate(
          [
            { transform: "translateY(" + ((antes ?? el.offsetTop + 24) - el.offsetTop) + "px)" },
            { transform: "translateY(0)" },
          ],
          { duration: 430, delay: i * 20, easing: "ease-out" },
        );
    });
    anteriores.current = posicoes;
    let quadro = 0;
    function desenhar() {
      cancelAnimationFrame(quadro);
      const altura = Math.min(12000, painel.offsetHeight);
      c.width = painel.offsetWidth * 2;
      c.height = altura * 2;
      c.style.height = altura + "px";
      ctx.scale(2, 2);
      fios.current = [];
      const tracos: (() => void)[] = [];
      marcadores.forEach((p) => {
        topo.forEach((h, j) => {
          const m = [...h.somou, ...h.contra].find((a) => a.id === p.dataset.pista);
          if (!m) return;
          const cartao = cartoes[j],
            linha = new Path2D();
          const x = p.offsetLeft + p.offsetWidth,
            y = p.offsetTop + p.offsetHeight / 2,
            u = cartao.offsetLeft,
            v = cartao.offsetTop + cartao.offsetHeight / 2;
          linha.moveTo(x, y);
          linha.bezierCurveTo(x + 30, y, u - 30, v, u, v);
          tracos.push(() => {
            ctx.lineWidth = 1 + Math.min(7, Math.abs(m.pontos));
            ctx.strokeStyle =
              m.pontos < 0 ? "#ffad95" : ["#ffdf69", "#76ffdf", "#ffb69d", "#d6c2ff", "#fff"][j % 5];
            ctx.setLineDash(m.pontos < 0 ? [7, 9] : []);
            ctx.stroke(linha);
          });
          fios.current.push({ caminho: linha, alvo: { h, m } });
        });
      });
      // Revele uma faixa nova por quadro sem repintar as linhas que já apareceram.
      const inicio = performance.now();
      let anterior = 0;
      const pintar = (agora: number) => {
        const t = pausa ? 1 : Math.min(1, Math.max(0, (agora - inicio) / (final ? 540 : 320)));
        const limite = t === 1 ? painel.offsetWidth : Math.round(painel.offsetWidth * (0.35 + t * 0.22));
        ctx.save();
        ctx.beginPath();
        ctx.rect(anterior, 0, limite - anterior, altura);
        ctx.clip();
        tracos.forEach((traco) => traco());
        ctx.restore();
        anterior = limite;
        if (t < 1 && tracos.length) quadro = requestAnimationFrame(pintar);
      };
      pintar(inicio);
    }
    const ro = new ResizeObserver(desenhar);
    ro.observe(painel);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(quadro);
    };
  }, [lista, todos, pausa, final, ids]);
  return (
    <>
      <div className="iv-rede">
        <canvas
          ref={tela}
          aria-hidden
          onClick={(e) => {
            const c = e.currentTarget,
              ctx = c.getContext("2d")!,
              r = c.getBoundingClientRect();
            ctx.setLineDash([]);
            for (const largura of [6, 44]) {
              ctx.lineWidth = largura;
              const fio = fios.current.find((f) =>
                ctx.isPointInStroke(f.caminho, 2 * (e.clientX - r.left), 2 * (e.clientY - r.top)),
              );
              if (fio) {
                abrir(fio.alvo);
                return;
              }
            }
          }}
        />
        <div>
          {ids.map((id) => (
            <button
              data-pista={id}
              key={id}
              disabled={!remover}
              aria-label={remover ? "Remover " + nomes[id] : undefined}
              onClick={() => remover?.(id)}
            >
              {nomes[id]} {remover ? "×" : ""}
            </button>
          ))}
        </div>
        <div>
          {topo.map((h) => (
            <button data-ficha={h.doenca.id} key={h.doenca.id} onClick={() => abrir({ h })}>
              {h.doenca.nome}
              <small>{h.faixa}</small>
            </button>
          ))}
        </div>
      </div>
      {lista.length > 5 && (
        <button onClick={() => expandir(!todos)}>{todos ? "Recolher" : "Outras hipóteses"}</button>
      )}
      <details>
        <summary>Por que cada fio?</summary>
        {topo.map((h) => (
          <details key={h.doenca.id}>
            <summary>{h.doenca.nome}</summary>
            {[...h.somou, ...h.contra].map((m) => (
              <button key={m.id} onClick={() => abrir({ h, m })}>
                {nomes[m.id]} · {forcas[m.forca]}
              </button>
            ))}
          </details>
        ))}
      </details>
    </>
  );
}
