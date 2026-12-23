import { useEffect, useRef, useState, type ReactNode } from "react";
import { Activity, ArrowLeft, Images, Printer } from "lucide-react";
import { capa, Fotos, fotoDe, Miniatura } from "./Fotos";
import { Caminho, Citacao, Cursor, Evolucao, Faixas } from "./Evolucao";
import { campos, encontrar, gravidades, limites, normal, type Banco, type Ficha, type Nota } from "./modelo";
export type Links = { ficha: (id: string) => string; comparar: (ids: string[]) => string };
export function Texto({ n }: { n?: Nota | null }) {
  return n ? (
    <p>
      {n.titulo && <b>{n.titulo}. </b>}
      {n.texto} <Citacao f={n.fonte} />
    </p>
  ) : null;
}
function Bloco({ titulo, itens, classe }: { titulo: string; itens?: (Nota | undefined)[]; classe?: string }) {
  return itens?.some(Boolean) ? (
    <section className={classe}>
      <h3>{titulo}</h3>
      {itens.map((n, i) => (
        <Texto n={n} key={i} />
      ))}
    </section>
  ) : null;
}
/** Todas as doenças ao lado da ficha, no computador: troca de uma para outra sem voltar. */
function Indice({ d, ds, links }: { d: Ficha; ds: Ficha[]; links: Links }) {
  const [busca, buscar] = useState("");
  const lista = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const ul = lista.current,
      atual = ul?.querySelector<HTMLElement>("[aria-current]");
    if (ul && atual) ul.scrollTop = atual.offsetTop - ul.offsetTop - ul.clientHeight / 2;
  }, [d.id]);
  return (
    <nav className="ex-indice" aria-label="Doenças">
      <input
        type="search"
        aria-label="Buscar doença"
        placeholder="Buscar doença"
        value={busca}
        onChange={(ev) => buscar(ev.target.value)}
      />
      <ul ref={lista}>
        {ds
          .filter((o) => normal([o.nome, ...(o.outrosNomes ?? [])].join(" ")).includes(normal(busca)))
          .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
          .map((o) => (
            <li key={o.id}>
              <a href={links.ficha(o.id)} aria-current={o.id === d.id ? "page" : undefined}>
                <Miniatura d={o} />
                {o.nome}
              </a>
            </li>
          ))}
      </ul>
    </nav>
  );
}
function Visual({ d }: { d: Ficha }) {
  const fotos = d.figuras ?? [],
    evolui = !!(d.tempo || d.corpo);
  const [vista, ver] = useState(fotos.length && (capa(d) || !evolui) ? "fotos" : "evolucao");
  if (!fotos.length && !evolui) return null;
  return (
    <section className="ex-visual" aria-label="Imagens e evolução">
      {!!fotos.length && evolui && (
        <div className="ex-troca" role="group" aria-label="O que ver">
          <button aria-pressed={vista === "fotos"} onClick={() => ver("fotos")}>
            <Images size={16} aria-hidden /> {capa(d) ? "Fotos" : "Gráfico"}
          </button>
          <button aria-pressed={vista === "evolucao"} onClick={() => ver("evolucao")}>
            <Activity size={16} aria-hidden /> {d.tempo ? "Dia a dia" : "Distribuição"}
          </button>
        </div>
      )}
      {!!fotos.length && (
        <div data-vista={vista === "fotos"}>
          <Fotos figuras={fotos} />
        </div>
      )}
      {evolui && (
        <div data-vista={vista === "evolucao"}>
          <Evolucao d={d} />
        </div>
      )}
    </section>
  );
}
export function Leitura({ d, ds, links }: { d: Ficha; ds: Ficha[]; links: Links }) {
  const [escolhida, escolher] = useState("reconhecer");
  const texto = useRef<HTMLDivElement>(null);
  const identidade = d.identidade;
  const leituras = [d.tempo, d.corpo].flatMap((x) => (x?.leitura ? [{ texto: x.leitura, fonte: x.fonte }] : []));
  const partes: [string, string, ReactNode][] = [
    [
      "reconhecer",
      "Reconhecer",
      <>
        <Bloco titulo="Primeiro passo" itens={[d.primeiroPasso]} classe="ex-destaque" />
        <Bloco titulo="Quadro clínico" itens={d.quadro} />
        <Bloco titulo="Evolução" itens={leituras} />
        <Bloco titulo="Sinais de alarme" itens={d.alarmes} classe="ex-perigo" />
      </>,
    ],
    [
      "conduta",
      "Conduta",
      (!!d.comoConfirmar?.length || !!d.conduta?.length || !!d.complicacoes?.length) && (
        <>
          <Bloco titulo="Confirmação" itens={d.comoConfirmar} />
          <Bloco titulo="Conduta" itens={d.conduta} />
          <Bloco titulo="Complicações" itens={d.complicacoes} />
        </>
      ),
    ],
    [
      "contagio",
      "Contágio",
      ((identidade && Object.values(identidade).some(Boolean)) || !!d.contactantes?.length || d.notificacao) && (
        <>
          {identidade && Object.values(identidade).some(Boolean) && (
            <dl className="ex-identidade">
              {(Object.keys(campos) as (keyof typeof campos)[]).map(
                (k) =>
                  identidade[k] && (
                    <div key={k}>
                      <dt>{campos[k]}</dt>
                      <dd>
                        <Texto n={identidade[k]} />
                      </dd>
                    </div>
                  ),
              )}
            </dl>
          )}
          <Bloco titulo="Contactantes" itens={d.contactantes} />
          <Bloco titulo="Notificação" itens={[d.notificacao]} />
        </>
      ),
    ],
    [
      "diferencial",
      "Não confundir",
      (!!d.naoConfundir?.length || !!d.divergencias?.length) && (
        <>
          {d.naoConfundir?.map((n) => {
            const outra = encontrar(ds, n.doenca);
            return (
              <section key={n.doenca} className="ex-par">
                {outra && <Miniatura d={outra} />}
                <div>
                  <div className="ex-linha">
                    <h3>{outra?.nome ?? n.doenca.replaceAll("-", " ")}</h3>
                    {outra && <a href={links.comparar([d.id, outra.id])}>Comparar</a>}
                  </div>
                  <Texto n={{ texto: n.diferenca, fonte: n.fonte }} />
                </div>
              </section>
            );
          })}
          {!!d.divergencias?.length && (
            <section>
              <h3>Divergências entre livros</h3>
              {d.divergencias.map((x, i) => (
                <p key={i}>
                  {x.texto}
                  {x.fontes.map((f, j) => (
                    <span key={j}>
                      {j ? " · " : " "}
                      <Citacao f={f} />
                    </span>
                  ))}
                </p>
              ))}
            </section>
          )}
        </>
      ),
    ],
    [
      "prova",
      "Na prova",
      (d.pegadinhaDeProva || !!d.questoes?.length || d.resumo) && (
        <>
          <Bloco titulo="Pegadinha de prova" itens={[d.pegadinhaDeProva]} classe="ex-destaque" />
          {(!!d.questoes?.length || d.resumo) && (
            <section>
              <h3>Estudar mais</h3>
              <div className="ex-estudar">
                {d.questoes?.map((q) => (
                  <a key={q} href={"#/questao/" + encodeURIComponent(q)}>
                    {q.replace("tep-", "TEP ").replace("ped-simulado-", "Ped Simulado ").replace(":", " · ")}
                  </a>
                ))}
                {d.resumo && <a href={"#/resumos/" + encodeURIComponent(d.resumo)}>Ler resumo</a>}
              </div>
            </section>
          )}
        </>
      ),
    ],
  ];
  const abas = partes.filter((p) => p[2]);
  const aba = abas.some((p) => p[0] === escolhida) ? escolhida : abas[0][0];
  useEffect(() => {
    if (texto.current) texto.current.scrollTop = 0;
  }, [aba, d.id]);
  return (
    <div className="ex-app ex-app-ficha">
      <Indice {...{ d, ds, links }} />
      <article className="ex-leitura">
        <header>
          <div>
            <a className="ex-voltar" href={links.ficha("")}>
              <ArrowLeft size={16} aria-hidden /> Manual
            </a>
            <h1>{d.nome}</h1>
            <strong className="ex-selo" data-gravidade={d.gravidade}>
              {gravidades[d.gravidade]}
            </strong>
            <button onClick={() => window.print()}>
              <Printer size={16} aria-hidden /> Imprimir
            </button>
          </div>
          {d.frase && <p>{d.frase}</p>}
        </header>
        <div className="ex-ficha">
          <Visual d={d} key={d.id} />
          <div className="ex-texto">
            <div className="ex-abas" role="tablist" aria-label="Partes da ficha">
              {abas.map(([id, nome], i) => (
                <button
                  key={id}
                  role="tab"
                  id={"ex-aba-" + id}
                  aria-controls={"ex-parte-" + id}
                  aria-selected={aba === id}
                  tabIndex={aba === id ? 0 : -1}
                  onClick={() => escolher(id)}
                  onKeyDown={(ev) => {
                    const passo = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
                    if (!passo) return;
                    ev.preventDefault();
                    const outra = abas[(i + passo + abas.length) % abas.length][0];
                    escolher(outra);
                    document.getElementById("ex-aba-" + outra)?.focus();
                  }}
                >
                  {nome}
                </button>
              ))}
            </div>
            <div className="ex-partes" ref={texto} tabIndex={0} role="group" aria-label="Texto da ficha">
              {abas.map(([id, , conteudo]) => (
                <div
                  key={id}
                  role="tabpanel"
                  id={"ex-parte-" + id}
                  aria-labelledby={"ex-aba-" + id}
                  data-vista={aba === id}
                >
                  {conteudo}
                </div>
              ))}
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

export function Comparar({
  b,
  ids,
  links,
  trocar,
}: {
  b: Banco;
  ids: string[];
  links: Links;
  trocar: (ids: string[]) => void;
}) {
  const [dia, mudar] = useState(0);
  const ds = ids.map((id) => b.doencas.find((d) => d.id === id)!),
    e = limites(ds);
  const mucosa = b.grupos.find((g) => g.id === "mucosa")?.itens ?? [];
  function linha(nome: string, celula: (d: Ficha) => ReactNode) {
    const valores = ds.map(celula);
    return valores.some(Boolean) ? (
      <section className="ex-criterio">
        <h3>{nome}</h3>
        <div className="ex-colunas">
          {ds.map((d, i) => (
            <div role="group" aria-label={d.nome} key={d.id}>
              {valores[i]}
            </div>
          ))}
        </div>
      </section>
    ) : null;
  }
  return (
    <>
      <div className="ex-grade">
        {Array.from({ length: Math.min(3, b.doencas.length) }, (_, i) => (
          <label key={i}>
            Doença {i + 1}
            <select
              value={ids[i] ?? ""}
              onChange={(ev) => {
                const novos = [...ids];
                novos[i] = ev.target.value;
                trocar(novos.filter(Boolean));
                mudar(0);
              }}
            >
              {i >= 2 && <option value="">Sem terceira doença</option>}
              {b.doencas
                .filter((d) => !ids.includes(d.id) || d.id === ids[i])
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nome}
                  </option>
                ))}
            </select>
          </label>
        ))}
      </div>
      {ds.length === 1 && <p>A comparação lado a lado fica disponível com a segunda ficha.</p>}
      <Cursor key={ids.join()} {...{ e, dia, mudar, ds }} />
      {ds.some((d) => d.tempo && d.corpo && d.corpo.passos.length > 1) && (
        <small>
          Sequência ilustrativa de regiões alcançadas. A ordem das etapas não indica datas exatas.
        </small>
      )}
      <div className="ex-comparacao">
        <div className="ex-colunas ex-nomes">
          {ds.map((d) => (
            <a href={links.ficha(d.id)} key={d.id}>
              {d.nome}
            </a>
          ))}
        </div>
        {linha("Foto", (d) => {
          const f = capa(d);
          return (
            f && (
              <figure className="ex-lado">
                <img src={fotoDe(f)} alt={f.legenda} width="320" height="210" loading="lazy" decoding="async" />
                <figcaption>{f.legenda}</figcaption>
              </figure>
            )
          );
        })}
        {linha("Linha do tempo", (d) => d.tempo && <Faixas {...{ d, dia, e }} completa />)}
        {linha(
          "Corpo",
          (d) =>
            d.corpo && (
              <>
                <Caminho {...{ d, dia }} />
                {d.corpo.leitura}
                <Citacao f={d.corpo.fonte} />
              </>
            ),
        )}
        {linha("Febre", (d) => {
          const itens = d.achados.filter((a) =>
            b.grupos.find((g) => g.id === "febre")?.itens.some((i) => i.id === a.id),
          );
          return itens.length
            ? itens.map((a) => <Texto key={a.id} n={{ texto: a.porque, fonte: a.fonte }} />)
            : d.tempo?.leitura && <Texto n={{ texto: d.tempo.leitura, fonte: d.tempo.fonte }} />;
        })}
        {linha("Mucosa e exame", (d) => {
          const itens = d.achados.filter((a) => mucosa.some((i) => i.id === a.id));
          return itens.length
            ? itens.map((a) => <Texto key={a.id} n={{ texto: a.porque, fonte: a.fonte }} />)
            : null;
        })}
        {linha("Contágio", (d) => d.identidade?.contagio && <Texto n={d.identidade.contagio} />)}
        {linha("Isolamento", (d) => d.identidade?.isolamento && <Texto n={d.identidade.isolamento} />)}
      </div>
      {ds.flatMap(
        (d) =>
          d.naoConfundir?.map((n) => {
            const outra = encontrar(ds, n.doenca);
            return (
              outra && (
                <section className="ex-destaque" key={d.id + ":" + outra.id}>
                  <h3>
                    {d.nome} e {outra.nome}
                  </h3>
                  <Texto n={{ texto: n.diferenca, fonte: n.fonte }} />
                </section>
              )
            );
          }) ?? [],
      )}
    </>
  );
}
