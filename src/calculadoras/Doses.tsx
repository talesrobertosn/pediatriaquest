import { useState } from "react";
import { Star, Search } from "lucide-react";
import { calcularDose, permitida, type Remedio, type Indicacao } from "../../nucleo/dosesPediatricas";
import { fmt, intervalo, Selo, Confirma, type Pessoa } from "./ComunsMesa";
const chave = "ped-favoritos-doses";
const busca = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
function favoritos() {
  try {
    const v = JSON.parse(localStorage.getItem(chave) ?? "[]");
    if (Array.isArray(v)) return v.filter((x) => typeof x === "string") as string[];
  } catch {}
  return [];
}
function Seringa({ ml, maior }: { ml: number; maior: number }) {
  const escala = [1, 2, 5, 10, 20, 50, 100].find((n) => n >= maior) ?? Math.ceil(maior / 10) * 10;
  return (
    <div aria-hidden="true" className="ms-seringa">
      <div>
        <i style={{ transform: "scaleX(" + ml / escala + ")" }} />
      </div>
      <small>0</small>
      <small>{fmt(escala)} mL</small>
    </div>
  );
}
function Conta({ r, i, peso, meses }: { r: Remedio; i: Indicacao } & Pessoa) {
  const [ok, confirmar] = useState(false),
    [n, tomar] = useState<number>(),
    [a, escolher] = useState<number>(),
    [via, definir] = useState(i.via.split(", ")[0]);
  const y = calcularDose(r, i, peso, meses, ok, n, a, via),
    produto = a == null ? null : r.apresentacoes[a];
  const opcoes = r.apresentacoes.flatMap((p, j) => (permitida(i, p, j, via) ? [j] : []));
  const especial =
    (r.id === "oseltamivir" && peso === 15) ||
    (r.id === "penicilina-benzatina" && i.nome.includes("corte")) ||
    (r.id === "levetiracetam" && i.nome.startsWith("Ataque")) ||
    (r.id === "hidrocortisona" && i.nome.includes("asma"));
  const inalacao = i.via === "inalatória",
    hora = r.id === "sro" && !i.doseUnica;
  return (
    <>
      {especial && <strong className="ms-aviso">Divergência entre fontes. Aguardando a pediatra.</strong>}
      <strong>
        {i.nome} · {i.via}
      </strong>
      <Selo fonte={i.fonte} />
      {i.calcular && (
        <Confirma nome="Conferi o peso e a compatibilidade com a idade" valor={ok} mudar={confirmar} />
      )}
      {y.porTomada ? (
        <>
          <div className="ms-duas">
            {i.via.includes(",") && (
              <label>
                Via
                <select
                  value={via}
                  onChange={(e) => {
                    definir(e.target.value);
                    escolher(undefined);
                  }}
                >
                  {i.via.split(", ").map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            )}
            {y.opcoes.length > 1 && (
              <label>
                Tomadas por dia
                <select value={y.tomadas} onChange={(e) => tomar(+e.target.value)}>
                  {y.opcoes.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <div className="ms-resultado" aria-live="polite">
            <ol className="ms-passos">
              <li>
                {i.dose ? (
                  <>
                    <small>Dose por kg · {i.dose.base === "porDia" ? "por dia" : "por tomada"}</small>
                    <strong>
                      {intervalo([...new Set([i.dose.min, i.dose.max])])} {i.dose.unidade} × {fmt(peso)} kg
                    </strong>
                  </>
                ) : (
                  <strong>Dose fixa</strong>
                )}
                {y.rotulo && <p>{y.rotulo}</p>}
              </li>
              {Number.isFinite(y.teto) && (
                <li>
                  <small>Teto por tomada</small>
                  <strong className={y.porTomada.includes(y.teto) ? "ms-aviso" : undefined}>
                    {y.porTomada.includes(y.teto) && "Teto atingido · "}
                    {fmt(y.teto)} {y.unidade}
                  </strong>
                </li>
              )}
              <li>
                {!i.doseUnica && !hora && (
                  <>
                    <small>{inalacao ? "Total do esquema" : "Por dia"}</small>
                    <strong>
                      {intervalo(y.porDia)} {y.unidade} ÷ {y.tomadas} {y.tomadas === 1 ? "tomada" : "tomadas"}{" "}
                      {inalacao ? "no esquema" : "por dia"}
                    </strong>
                    {!inalacao && y.tomadas > 1 && 24 % y.tomadas === 0 && (
                      <small>Intervalo de {24 / y.tomadas} h</small>
                    )}
                  </>
                )}
                <b>
                  {intervalo(y.porTomada)} {y.unidade}{" "}
                  {hora ? "por hora" : i.doseUnica ? "em dose única" : "por tomada"}
                </b>
              </li>
              <li>
                {opcoes.length ? (
                  <label>
                    Apresentação
                    <select
                      value={a ?? ""}
                      onChange={(e) => escolher(e.target.value === "" ? undefined : +e.target.value)}
                    >
                      <option value="">Somente dose</option>
                      {opcoes.map((j) => (
                        <option key={j} value={j}>
                          {r.apresentacoes[j].descricao}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <p>Sem apresentação confirmada para esta via e indicação.</p>
                )}
                {produto && (
                  <div className="ms-volume">
                    <strong>{produto.descricao}</strong>
                    <Selo fonte={produto.fonte} comum={i.fonte} />
                    <p>{produto.nota}</p>
                    {y.volumes ? (
                      y.volumes.map((v, j) => (
                        <div key={j}>
                          <b>
                            {y.volumes!.length > 1 ? (j ? "Máximo · " : "Mínimo · ") : ""}
                            {fmt(v.mL ?? v.gotas)} {v.mL ? "mL" : "gotas"} por tomada
                          </b>
                          {v.mL != null && (
                            <Seringa ml={v.mL} maior={Math.max(...y.volumes!.map((o) => o.mL ?? 0))} />
                          )}
                          Quantidade entregue · {fmt(v.entregue)} {y.unidade}
                        </div>
                      ))
                    ) : (
                      <>
                        <p>
                          Sem volume calculado. Confira fracionamento ou diluição conforme o protocolo do
                          serviço.
                        </p>
                      </>
                    )}
                  </div>
                )}
              </li>
            </ol>
          </div>
          {[i.preparo, i.nota].map((t) => t && <div key={t}>{t}</div>)}
        </>
      ) : (
        <p role="status" className="ms-aviso">
          {y.erro}
        </p>
      )}
    </>
  );
}
export function Doses({ lista, peso, meses }: Pessoa & { lista: Remedio[] }) {
  const [termo, digitar] = useState(""),
    [fav, marcar] = useState(favoritos),
    [somente, filtrar] = useState(false),
    [sel, selecionar] = useState(""),
    [idx, indicar] = useState(0),
    [falha, avisar] = useState(false);
  const resultados = lista
    .filter(
      (r) =>
        (!somente || fav.includes(r.id)) &&
        busca([r.nome, r.classe, ...r.sinonimos, ...r.indicacoes.map((i) => i.nome)].join(" ")).includes(
          busca(termo),
        ),
    )
    .sort(
      (a, b) =>
        Number(fav.includes(b.id)) - Number(fav.includes(a.id)) || a.nome.localeCompare(b.nome, "pt-BR"),
    );
  const r = resultados.find((x) => x.id === sel) ?? resultados[0];
  const i = r?.indicacoes[idx] ?? r?.indicacoes[0];
  return (
    <div className="ms-corpo">
      <section className="ci-painel ms-lista">
        <label>
          <Search size={16} aria-hidden /> Buscar medicamento
          <input
            type="search"
            autoComplete="off"
            placeholder="Nome, sinônimo ou uso"
            value={termo}
            onChange={(e) => {
              digitar(e.target.value);
              selecionar("");
              indicar(0);
            }}
          />
        </label>
        <button
          aria-pressed={somente}
          onClick={() => {
            filtrar(!somente);
            indicar(0);
          }}
        >
          Favoritos no aparelho
        </button>
        <div>
          {resultados.map((x) => (
            <button
              key={x.id}
              aria-pressed={x === r}
              onClick={() => {
                selecionar(x.id);
                indicar(0);
              }}
            >
              {fav.includes(x.id) && <Star aria-label="Favorito" size={16} />} {x.nome}
              <small>{x.classe}</small>
            </button>
          ))}
        </div>
        {!r && <p role="status">Nenhum medicamento encontrado.</p>}
      </section>
      {r && (
        <section className="ci-painel" key={r.id}>
          <div className="ms-sn">
            <h2>{r.nome}</h2>
            <button
              aria-label="Favoritar"
              aria-pressed={fav.includes(r.id)}
              onClick={() => {
                const ids = fav.includes(r.id) ? fav.filter((v) => v !== r.id) : [...fav, r.id];
                selecionar(r.id);
                marcar(ids);
                if (somente) indicar(0);
                try {
                  localStorage.setItem(chave, JSON.stringify(ids));
                } catch {
                  avisar(true);
                }
              }}
            >
              <Star size={18} />
            </button>
          </div>
          {falha && <p>Favoritos disponíveis só nesta aba.</p>}
          <label>
            Indicação
            <select value={r.indicacoes.indexOf(i)} onChange={(e) => indicar(+e.target.value)}>
              {r.indicacoes.map((x, j) => (
                <option key={j} value={j}>
                  {x.nome}
                </option>
              ))}
            </select>
          </label>
          <Conta {...{ r, i, peso, meses }} key={[i.nome, idx, peso, meses].join("/")} />
          <h3>Cuidados e contraindicações</h3>
          {[...r.alertas, ...r.contraindicacoes].map((t) => (
            <p key={t}>{t}</p>
          ))}
          {r.divergencias.length > 0 && (
            <>
              <h3>Divergências entre fontes</h3>
              <div className="ms-duas">
                {r.divergencias.map((t) => (
                  <p className="ms-nota" key={t}>
                    {t}
                  </p>
                ))}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
