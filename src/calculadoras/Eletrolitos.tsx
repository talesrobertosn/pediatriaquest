import { useEffect, useRef, useState } from "react";
import {
  calcularAnalise,
  calcularItem,
  faixa,
  gaps,
  gapOsmolar,
  gasometria,
  invalido,
  limites,
  publico,
  referencia,
  requisitos,
  type Contexto,
  type Exames,
  type Ficha,
  type Item,
  type Mesa,
} from "../../nucleo/eletrolitos";

import { Confirma, fmt, intervalo, Selo, textoPublico, SimNao, type Pessoa } from "./ComunsMesa";
import { ler } from "./modelo";
const nomes = {
  caIonico: "Cálcio iônico · mmol/L",
  caTotal: "Cálcio total · mg/dL",
  mg: "Magnésio · mg/dL",
  fosforo: "Fósforo · mg/dL",
  hco3: "HCO₃ · mEq/L",
  albumina: "Albumina · g/dL",
  ph: "pH arterial",
  paco2: "PaCO₂ · mmHg",
  k: "K da amostra · mEq/L",
};
const refs = {
  caIonico: "calcio_ionico_mmol_L",
  caTotal: "calcio_total_mg_dL",
  mg: "magnesio_mg_dL",
  fosforo: "fosforo_mg_dL",
  hco3: "gasometria_arterial",
};
const simbolos = { caIonico: "Ca", mg: "Mg", fosforo: "P", hco3: "HCO₃" };
const grupos = { caIonico: /calcemia/, mg: /magnesemia/, fosforo: /fosfatemia/, hco3: /ose-|misto/ };
type Chave = keyof typeof simbolos;
const atos = ["Análise", "Cálculo", "Conduta"];
function Trilha({ lista }: { lista: string[] }) {
  return lista.length ? (
    <ol className="ms-trilha">
      {lista.map((s, n) => (
        <li key={n}>{textoPublico(s)}</li>
      ))}
    </ol>
  ) : null;
}
// Só agrupa os trechos que trazem a sigla explícita no fim. Preserva as demais observações.
function Faixas({ normal, hipo, hiper }: { normal?: string; hipo?: string; hiper?: string }) {
  const linhas = new Map<string, string[]>();
  for (const [prefixo, valor] of [
    ["", normal],
    ["baixo ", hipo],
    ["alto ", hiper],
  ] as const) {
    for (const trecho of valor?.split("; ") ?? []) {
      const livro = trecho.match(/ \(([A-Z-]+(?: e [A-Z-]+)*)\)$/);
      const chave = livro?.[1] ?? "";
      const partes = linhas.get(chave) ?? [];
      partes.push(prefixo + trecho.slice(0, livro?.index));
      linhas.set(chave, partes);
    }
  }
  return (
    <>
      {Array.from(linhas, ([obra, partes]) => (
        <small key={obra}>
          {obra && <strong>{obra}: </strong>}
          {partes.join(" · ")}
        </small>
      ))}
    </>
  );
}
function Lados({ lista }: { lista: NonNullable<Item["fontesAoLado"]> }) {
  return (
    <div className="ms-duas">
      {lista.map((x, n) => (
        <div key={n} className="ms-nota">
          {x.diz}
          <Selo fonte={x.fonte} />
        </div>
      ))}
    </div>
  );
}
function Dose({ mesa, f, i, x }: { mesa: Mesa; f: Ficha; i: Item; x: Contexto }) {
  const [dados, mudar] = useState<Partial<Contexto>>({}),
    [ok, confirmar] = useState(false);
  const c = i.conta;
  if (!i.calcular || !c)
    return (
      <div className="ms-aviso">
        <strong>{i.nome}</strong>
        <p>{i.motivoNaoCalcular}</p>
      </div>
    );
  const y = calcularItem(mesa, f, i, { ...x, ...dados, confirmado: ok }),
    a = y.frasco;
  const produto = mesa.apresentacoes.find((a) => a.id === c.apresentacao);
  return (
    <>
      <h3>
        {i.nome} · {i.via}
      </h3>
      <p>{i.indicacao}</p>
      <Selo fonte={i.fonte} />
      {i.soFonteEstrangeira && <strong>Somente fonte estrangeira</strong>}
      {i.semTetoNaFonte && <strong className="ms-aviso">Sem teto na fonte.</strong>}
      {Object.entries(requisitos(f, i)).map(([k, nome]) => (
        <SimNao
          key={k}
          nome={nome}
          valor={dados[k as keyof Contexto] as boolean | undefined}
          mudar={(v) => {
            confirmar(false);
            mudar({ ...dados, [k]: v });
          }}
        />
      ))}
      {produto?.confirmada && (
        <Confirma
          nome={"Apresentação · " + produto.nome}
          valor={!!dados.produto}
          mudar={(v) => {
            confirmar(false);
            mudar({ ...dados, produto: v ? produto.id : undefined });
          }}
        />
      )}
      <details open>
        <summary>
          Travas da ficha
          <Selo fonte={f.conductaFonte} />
        </summary>
        <Trilha lista={f.travas} />
      </details>
      <Confirma
        nome="Conferi as travas e não há impedimento"
        valor={dados.contra === false}
        mudar={(v) => {
          confirmar(false);
          mudar({ ...dados, contra: !v });
        }}
      />
      <Confirma nome={"Confirmei a indicação, a unidade e o peso · " + i.nome} valor={ok} mudar={confirmar} />
      <div className="ms-resultado" aria-live="polite">
        {y.dose ? (
          <>
            {y.tetoAplicado && <strong className="ms-aviso">Teto aplicado</strong>}
            <p>
              {c.tipo === "deficit"
                ? "(" + fmt(c.alvo) + " − " + fmt(x.hco3!) + ") × " + fmt(c.vd) + " × " + fmt(x.peso) + " kg"
                : intervalo([...new Set([c.min, c.max])]) +
                  " " +
                  c.quantidade +
                  (c.tipo === "porKg" ? "/kg × " + fmt(x.peso) + " kg" : "")}
            </p>
            {c.teto && (
              <p>
                Teto · {fmt(c.teto)} {c.tetoUnidade} · {c.tetoFonte}
              </p>
            )}
            {y.reducao !== 1 && <p>{f.travas[0]}</p>}
            <b>
              {intervalo(y.dose)} {c.quantidade} {c.base}
            </b>

            {a && (
              <>
                <p>
                  {a.nome} · {a.obs}
                </p>
                {y.ml && c.quantidade !== "mL" && (
                  <b>
                    {intervalo(y.ml)} mL {c.base}
                  </b>
                )}
                {y.sal && c.quantidade === "mL" && <p>{intervalo(y.sal)} mg do sal</p>}
                {y.calcio && <p>{intervalo(y.calcio)} mg de cálcio elementar</p>}
                {y.meq && c.quantidade !== "mEq" && <p>{intervalo(y.meq)} mEq</p>}
                <Selo fonte={a.fonte} comum={i.fonte} />
              </>
            )}
            {c.maxMgSalPorMin && y.minutos && <p>Tempo mínimo · {fmt(y.minutos)} min</p>}
            {[i.velocidade, i.concentracao, i.obs].map((t, j) => t && <div key={j}>{textoPublico(t)}</div>)}
          </>
        ) : (
          <p>{y.erro}</p>
        )}
      </div>
      {i.fontesAoLado && <Lados lista={i.fontesAoLado} />}
    </>
  );
}
function Calculo({ mesa, f, x }: { mesa: Mesa; f: Ficha; x: Contexto }) {
  const [id, mudar] = useState("");
  const opcoes = f.doses.filter((i) => !(i.id === "rn-ca-bolus" && x.gravidade === "assintomático"));
  const i = opcoes.find((i) => i.id === id);
  if (!f.calcular || !opcoes.length)
    return (
      <p className="ms-aviso">
        {f.travas.find((t) => /sem (número|dose)|não dá dose|não calcular/i.test(t)) ??
          "Sem dose nesta ficha."}
      </p>
    );
  return (
    <>
      <label>
        Item da ficha
        <select value={i?.id ?? ""} onChange={(e) => mudar(e.target.value)}>
          <option value="">Selecione a indicação</option>
          {opcoes.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nome}
              {o.calcular ? " · " + o.indicacao : " · Aguardando a pediatra"}
            </option>
          ))}
        </select>
      </label>
      {i && <Dose key={i.id + JSON.stringify(x)} {...{ mesa, f, i, x }} />}
    </>
  );
}
function Gas({ x }: { x: Contexto }) {
  const g = gasometria(x, !!x.arterial);
  const [osm, editar] = useState<Record<string, string>>({});
  const [na, sodio] = useState(""),
    [cl, cloro] = useState("");
  if (g.erro || g.phCalculado == null) return <p role="status">{g.erro}</p>;
  const os = gapOsmolar(ler(osm.medida), ler(na), ler(osm.glicose), ler(osm.ureia), ler(osm.etanol));
  const ag = gaps(x.hco3!, ler(na), ler(cl), x.albumina, x.k);
  return (
    <div className="ms-resultado">
      <small>pH calculado · {fmt(g.phCalculado)}</small>
      <div className="ms-mapa">
        {["acidose respiratória", "acidose metabólica", "alcalose respiratória", "alcalose metabólica"].map(
          (t) => (
            <span key={t} data-ativo={g.primario === t}>
              {t}
            </span>
          ),
        )}
      </div>
      <strong>
        {g.primario ?? "Sem primário definido"}
        {g.misto ? " · Verificar distúrbio misto" : ""}
      </strong>
      {g.paco2Esperada && <p>PaCO₂ esperada · {intervalo(g.paco2Esperada)} mmHg</p>}
      {g.hco3Esperado && (
        <p>
          HCO₃ esperado · agudo {fmt(g.hco3Esperado.agudo)} · crônico {fmt(g.hco3Esperado.cronico)} mEq/L
        </p>
      )}

      <details>
        <summary>Ânion gap · mesma coleta</summary>
        <div className="ms-duas">
          <label>
            Na · mEq/L
            <input
              autoComplete="off"
              inputMode="decimal"
              value={na}
              onChange={(e) => sodio(e.target.value)}
            />
          </label>
          <label>
            Cl · mEq/L
            <input
              autoComplete="off"
              inputMode="decimal"
              value={cl}
              onChange={(e) => cloro(e.target.value)}
            />
          </label>
        </div>
        {ag ? (
          <>
            <p>AG · {fmt(ag.ag)} mEq/L</p>
            {ag.agCorrigido != null && <p>AG corrigido · {fmt(ag.agCorrigido)} mEq/L</p>}
            {ag.agComK != null && <p>AG com K · {fmt(ag.agComK)} mEq/L</p>}
            {(ag.agCorrigido ?? ag.ag) > 16 && (
              <p>
                Delta gap · {fmt(ag.deltaGapSoma)}
                {ag.deltaDelta != null && " · Delta/delta " + fmt(ag.deltaDelta)}
              </p>
            )}
          </>
        ) : (
          <p>Confira os dois valores.</p>
        )}
        <details>
          <summary>Gap osmolar</summary>
          <div className="ms-duas">
            {Object.entries({
              medida: "Osmolalidade · mOsm/kg",
              glicose: "Glicose · mg/dL",
              ureia: "Ureia · mg/dL",
              etanol: "Etanol · mg/dL",
            }).map(([k, nome]) => (
              <label key={k}>
                {nome}
                <input
                  inputMode="decimal"
                  autoComplete="off"
                  value={osm[k] ?? ""}
                  onChange={(e) => editar({ ...osm, [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
          {os && (
            <p>
              Osmolalidade calculada · {fmt(os.osmCalculada)} mOsm/kg · Gap {fmt(os.gap)} mOsm/kg
            </p>
          )}
        </details>
      </details>
    </div>
  );
}
export function Eletrolitos({ mesa, peso, meses }: Pessoa & { mesa: Mesa }) {
  const [texto, preencher] = useState<Partial<Record<keyof Exames, string>>>({}),
    [alvo, focar] = useState<Chave>("caIonico"),
    [id, abrir] = useState(""),
    [ato, ir] = useState(0),
    [sintoma, escolher] = useState(""),
    [pre, definir] = useState<boolean>(),
    [arterial, coleta] = useState<boolean>();
  const [folha, expandir] = useState(false);
  const bancada = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observador = new IntersectionObserver(([entrada]) => {
      entrada.target.toggleAttribute("data-visivel", entrada.isIntersecting);
    });
    observador.observe(bancada.current!);
    return () => observador.disconnect();
  }, []);
  const voltar = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!folha) return;
    const fechar = () => expandir(false);
    const tela = matchMedia("(max-width:760px)");
    tela.addEventListener("change", fechar);
    painel.current?.focus();
    return () => {
      tela.removeEventListener("change", fechar);
      voltar.current?.focus({ preventScroll: true });
    };
  }, [folha]);
  const inicio = useRef<[number, number]>(),
    painel = useRef<HTMLElement>(null);
  const p = publico(meses);
  const x: Contexto = {
    ...Object.fromEntries(
      Object.entries(texto)
        .filter(([, v]) => v)
        .map(([k, v]) => [k, ler(v)]),
    ),
    peso,
    meses,
    pretermo: pre,
    arterial,
    gravidade: sintoma,
  };
  const ref = (k: keyof typeof refs) =>
    p ? mesa.referencias[refs[k]][referencia(meses, k, pre && peso < 1.5)] : undefined;
  const estado = (k: Chave) =>
    invalido({ [k]: x[k] }) ? "Conferir" : !p ? "Informe idade" : faixa(ref(k)?.normal ?? ref(k)?.HCO3, x[k]);
  const gas = alvo === "hco3",
    ca = alvo === "caIonico";
  const fichas = mesa.fichas.filter((f) => f.publico === p && grupos[alvo].test(f.id));
  const g = gasometria(x, !!arterial);
  const sugerida = gas
    ? fichas.find((o) => o.disturbio.toLowerCase() === g.primario)
    : estado(alvo) === "Acima"
      ? fichas[1]
      : fichas[0];
  const f = fichas.find((f) => f.id === id) ?? sugerida ?? fichas[0];
  const mudar = (n: number) => {
    ir(n);
    if (folha) painel.current?.scrollTo(0, 0);
    else if (matchMedia("(max-width:760px)").matches) painel.current?.scrollIntoView({ block: "start" });
  };
  function campo(k: keyof Exames) {
    const r = ref(k === "ph" || k === "paco2" ? "hco3" : k in refs ? (k as keyof typeof refs) : "caTotal");
    const mostrar = k !== "albumina" && k !== "k" && r;
    return (
      <div className="ms-exame" key={k}>
        <label>
          {nomes[k]}
          <input
            inputMode="decimal"
            autoComplete="off"
            value={texto[k] ?? ""}
            onChange={(e) => preencher({ ...texto, [k]: e.target.value })}
          />
        </label>
        {invalido({ [k]: x[k] }) && <strong role="alert">Confira valor e unidade.</strong>}
        {mostrar && (
          <>
            <div className="ms-faixas">
              <small>{r.faixa}</small>
              <Faixas
                normal={k === "ph" ? r.pH : k === "paco2" ? r.PaCO2 : (r.normal ?? r.HCO3)}
                hipo={r.hipo}
                hiper={r.hiper}
              />
            </div>
            <Selo fonte={r.fonte} comum={k === "ph" || k === "paco2" ? ref("hco3")?.fonte : undefined} />
          </>
        )}
      </div>
    );
  }
  const resultado = calcularAnalise(x);
  const gravidade = f?.entradas.find((e) => e.id === "gravidade");
  if (!gravidade?.opcoes?.includes(sintoma)) x.gravidade = undefined;
  const varios = !!(
    (x.caIonico && x.hco3) ||
    (x.caIonico && x.fosforo) ||
    (x.mg && x.fosforo) ||
    (x.caIonico && x.mg && estado("caIonico") === "Abaixo" && estado("mg") === "Abaixo")
  );
  return (
    <>
      <div ref={bancada} className="ms-bancada" aria-live="polite">
        {["Na", "K"].map((s) => (
          <button key={s} disabled>
            <i aria-hidden="true" />
            <b>{s}</b>Em conferência
          </button>
        ))}
        {(Object.keys(simbolos) as Chave[]).map((k) => {
          const v = x[k],
            s = estado(k);
          return (
            <button
              key={k}
              aria-pressed={alvo === k}
              data-faixa={s}
              onClick={() => {
                focar(k);
                abrir("");
                escolher("");
                ir(0);
              }}
            >
              <i aria-hidden="true">
                <span className="ms-nivel">
                  <span
                    style={{
                      transform:
                        "scaleY(" +
                        (v && !invalido({ [k]: v })
                          ? Math.min(
                              1,
                              v /
                                (Number(
                                  (ref(k)?.normal ?? ref(k)?.HCO3)?.match(/[\d,]+/)?.[0].replace(",", "."),
                                ) * 1.65 || limites[k][1]),
                            )
                          : 0) +
                        ")",
                    }}
                  />
                </span>
              </i>
              <b>
                {simbolos[k]} {v != null && Number.isFinite(v) ? fmt(v) : ""}
              </b>
              {s}
            </button>
          );
        })}
      </div>
      <button className="ms-atalho" ref={voltar} aria-expanded={folha} onClick={() => expandir(true)}>
        Ver ficha · {simbolos[alvo]}
      </button>
      <div className="ms-corpo">
        <section className="ci-painel">
          <h2>Resultados</h2>
          <strong>{f ? textoPublico(f.corteNaTela) : "Informe a idade para ver as referências."}</strong>
          {p && (
            <small>
              Recém-nascido até 28 dias · Criança de 29 dias até antes dos 18 anos · Adulto a partir de 18
              anos
            </small>
          )}
          {p === "rn" && <SimNao nome="Pré-termo" valor={pre} mudar={definir} />}
          <div className="ms-exames">{(["caIonico", "mg", "fosforo", "hco3"] as const).map(campo)}</div>
          {ca || gas ? (
            <div className="ms-exames">
              {ca ? campo("caTotal") : campo("ph")}
              {ca ? campo("albumina") : campo("paco2")}
            </div>
          ) : null}
          {gas && (
            <>
              <SimNao nome="Amostra arterial" valor={arterial} mudar={coleta} />
              {campo("albumina")}
            </>
          )}
          {(gas || f?.id.startsWith("hipofosfatemia")) && campo("k")}
          {varios && (
            <>
              <h3>Relações e incompatibilidades</h3>
              {x.caIonico &&
                x.mg &&
                estado("caIonico") === "Abaixo" &&
                estado("mg") === "Abaixo" &&
                mesa.fichas
                  .filter((o) => o.publico === p && o.id.startsWith("hipocalcemia"))
                  .map((o) => (
                    <div key={o.id}>
                      {o.armadilhas.find((t) => t.includes("magnésio"))}
                      <Selo fonte={o.conductaFonte} />
                    </div>
                  ))}
              {mesa.incompatibilidades
                .filter(
                  (_, j) =>
                    (j === 0 && x.caIonico && x.hco3) ||
                    (j === 1 && x.caIonico && x.fosforo) ||
                    (j === 2 && x.mg && x.fosforo),
                )
                .map((o) => (
                  <div key={o.texto}>
                    {o.texto}
                    <Selo fonte={o.fonte} />
                  </div>
                ))}
            </>
          )}
        </section>
        <section
          className="ci-painel ms-atos"
          ref={painel}
          tabIndex={-1}
          aria-label="Ficha do distúrbio"
          data-folha={folha}
          onKeyDown={(e) => {
            if (e.key === "Escape") expandir(false);
            if (e.altKey && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
              e.preventDefault();
              mudar(Math.max(0, Math.min(2, ato + (e.key === "ArrowLeft" ? -1 : 1))));
            }
            if (folha && e.key === "Tab") {
              const itens = Array.from(
                e.currentTarget.querySelectorAll<HTMLElement>("button,select,input,summary"),
              ).filter((t) => t.offsetWidth && !t.matches(":disabled"));
              if (e.shiftKey && (e.target === itens[0] || e.target === e.currentTarget)) {
                e.preventDefault();
                itens.at(-1)?.focus();
              }
              if (!e.shiftKey && e.target === itens.at(-1)) {
                e.preventDefault();
                itens[0]?.focus();
              }
            }
          }}
          onTouchStart={(e) => {
            inicio.current = [e.touches[0].clientX, e.touches[0].clientY];
          }}
          onTouchEnd={(e) => {
            if (!inicio.current || !e.changedTouches.length) return;
            const dx = e.changedTouches[0].clientX - inicio.current[0],
              dy = e.changedTouches[0].clientY - inicio.current[1];
            if (Math.abs(dx) > 80 && Math.abs(dx) > 2 * Math.abs(dy))
              mudar(Math.min(2, Math.max(0, ato + (dx < 0 ? 1 : -1))));
          }}
        >
          {folha && (
            <button
              className="ms-alca"
              onClick={() => expandir(false)}
              onTouchEnd={(e) => {
                if (inicio.current && e.changedTouches[0].clientY - inicio.current[1] > 55) expandir(false);
              }}
            >
              Voltar aos resultados
            </button>
          )}
          {!f ? (
            <p>Informe a idade para abrir a ficha.</p>
          ) : (
            <>
              <label>
                Distúrbio
                <select
                  value={f.id}
                  onChange={(e) => {
                    abrir(e.target.value);
                    escolher("");
                    ir(0);
                  }}
                >
                  {fichas.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.disturbio}
                    </option>
                  ))}
                </select>
              </label>
              <div className="ms-abas">
                {atos.map((a, j) => (
                  <button key={a} aria-pressed={ato === j} onClick={() => mudar(j)}>
                    {a}
                  </button>
                ))}
              </div>
              {ato === 0 ? (
                <>
                  <Selo fonte={f.fonteFaixas} />
                  <p>{f.faixas}</p>

                  {gas && <Gas x={x} />}
                  {resultado.caCorrigido != null && ca && (
                    <div className="ms-resultado">Cálcio corrigido · {fmt(resultado.caCorrigido)} mg/dL</div>
                  )}
                  {resultado.produto != null && (
                    <div>
                      Ca × P · {fmt(resultado.produto)}
                      <Selo
                        comum={f.fonteFaixas}
                        fonte={
                          mesa.fichas.find((o) => o.publico === p && o.id.startsWith("hiperfosfatemia"))!
                            .fonteFaixas
                        }
                      />
                    </div>
                  )}
                  {gravidade && (
                    <label>
                      {gravidade.rotulo}
                      <select value={x.gravidade ?? ""} onChange={(e) => escolher(e.target.value)}>
                        <option value="">Escolha</option>
                        {gravidade.opcoes!.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <Selo fonte={f.fonteCausas} comum={f.fonteFaixas} />
                  <Trilha lista={f.perguntas} />
                  <button className="ci-acao" onClick={() => mudar(1)}>
                    Abrir cálculo
                  </button>
                  <details>
                    <summary>Causas</summary>
                    {Object.entries(f.causas).map(([nome, lista]) => (
                      <div key={nome}>
                        <strong>{nome}</strong>
                        <Trilha lista={lista} />
                      </div>
                    ))}
                  </details>
                  {(!!f.passos?.length || !!f.formulas.length) && (
                    <>
                      <Selo fonte={f.fonteFaixas} comum={f.fonteCausas} />
                      <Trilha lista={[...(f.passos ?? []), ...f.formulas]} />
                    </>
                  )}
                </>
              ) : ato === 1 ? (
                <Calculo key={f.id} {...{ mesa, f, x }} />
              ) : (
                <>
                  <Selo fonte={f.conductaFonte} />
                  <h3>Quando chamar ajuda</h3>
                  <Trilha lista={f.chamarAjuda} />
                  <h3>Conduta</h3>
                  {f.id.startsWith("alcalose-metabolica") && (!x.mg || !x.k) ? (
                    <p className="ms-aviso">{f.travas.find((t) => t.startsWith("Sem K"))}</p>
                  ) : (
                    <Trilha lista={f.conduta} />
                  )}
                  <h3>Monitorização</h3>
                  <Trilha lista={f.monitorizacao} />
                  <h3>Armadilhas</h3>
                  <Trilha lista={f.armadilhas} />
                </>
              )}
              {ato !== 1 &&
                mesa.divergencias
                  .filter((d) => f.divergencias.includes(d.id))
                  .map((d) => (
                    <details key={d.id}>
                      <summary>{d.tema}</summary>
                      <Lados lista={d.fontes} />
                    </details>
                  ))}
            </>
          )}
        </section>
      </div>
    </>
  );
}
