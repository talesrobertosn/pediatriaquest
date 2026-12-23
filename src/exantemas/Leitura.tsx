import { useState, type ReactNode } from "react";
import { Printer } from "lucide-react";
import { Citacao, Corpo, Cursor, Evolucao, Faixas } from "./Evolucao";
import { campos, encontrar, gravidades, limites, type Banco, type Ficha, type Nota } from "./modelo";
export type Links = { ficha: (id: string) => string; comparar: (ids: string[]) => string };
export function Texto({ n }: { n?: Nota | null }) {
  return n ? (
    <p>
      {n.titulo && <b>{n.titulo}. </b>}
      {n.texto} <Citacao f={n.fonte} />
    </p>
  ) : null;
}
function Bloco({ titulo, itens }: { titulo: string; itens?: (Nota | undefined)[] }) {
  return itens?.some(Boolean) ? (
    <section className="ex-caixa">
      <h2>{titulo}</h2>
      {itens.map((n, i) => (
        <Texto n={n} key={i} />
      ))}
    </section>
  ) : null;
}
export function Leitura({ d, ds, links }: { d: Ficha; ds: Ficha[]; links: Links }) {
  const identidade = d.identidade;
  return (
    <article className="ex-leitura">
      <div className="ex-linha">
        <a href={links.ficha("")}>Voltar ao manual</a>
        <button onClick={() => window.print()}>
          <Printer size={17} /> Imprimir
        </button>
      </div>
      <div className="ex-linha">
        <h1>{d.nome}</h1>
        <strong className="ex-selo">{gravidades[d.gravidade]}</strong>
      </div>
      {d.frase && <p>{d.frase}</p>}
      {d.primeiroPasso && (
        <section className="ex-destaque">
          <h2>Primeiro passo</h2>
          <Texto n={d.primeiroPasso} />
        </section>
      )}
      <Evolucao d={d} />
      <Bloco titulo="Quadro clínico" itens={d.quadro} />
      {d.figuras?.map((f) => (
        <figure key={f.arquivo}>
          <img
            width={720}
            height={480}
            decoding="async"
            loading="lazy"
            alt={f.legenda}
            src={import.meta.env.BASE_URL + "figuras/" + f.arquivo}
          />
          <figcaption>{f.legenda}</figcaption>
        </figure>
      ))}
      <Bloco titulo="Sinais de alarme" itens={d.alarmes} />
      {identidade && Object.values(identidade).some(Boolean) && (
        <section className="ex-caixa">
          <h2>Identidade</h2>
          <table>
            <tbody>
              {(Object.keys(campos) as (keyof typeof campos)[]).map(
                (k) =>
                  identidade[k] && (
                    <tr key={k}>
                      <th scope="row">{campos[k]}</th>
                      <td>
                        <Texto n={identidade[k]} />
                      </td>
                    </tr>
                  ),
              )}
            </tbody>
          </table>
        </section>
      )}
      <Bloco titulo="Confirmação" itens={d.comoConfirmar} />
      <Bloco titulo="Conduta" itens={d.conduta} />
      <Bloco titulo="Complicações" itens={d.complicacoes} />
      <Bloco titulo="Contactantes" itens={d.contactantes} />
      <Bloco titulo="Notificação" itens={[d.notificacao]} />
      {!!d.naoConfundir?.length && (
        <section className="ex-caixa">
          <h2>Não confundir</h2>
          {d.naoConfundir.map((n) => {
            const outra = encontrar(ds, n.doenca);
            return (
              <div key={n.doenca}>
                <div className="ex-linha">
                  <h3>{outra?.nome ?? n.doenca.replaceAll("-", " ")}</h3>
                  {outra && <a href={links.comparar([d.id, outra.id])}>Comparar</a>}
                </div>
                <Texto n={{ texto: n.diferenca, fonte: n.fonte }} />
              </div>
            );
          })}
        </section>
      )}
      <Bloco titulo="Pegadinha de prova" itens={[d.pegadinhaDeProva]} />
      {(!!d.questoes?.length || d.resumo) && (
        <section className="ex-caixa">
          <h2>Estudar mais</h2>
          {d.questoes?.map((q) => (
            <a key={q} href={"#/questao/" + encodeURIComponent(q)}>
              {q.replace("tep-", "TEP ").replace("ped-simulado-", "Ped Simulado ").replace(":", " · ")}
            </a>
          ))}
          {d.resumo && <a href={"#/resumos/" + encodeURIComponent(d.resumo)}>Ler resumo</a>}
        </section>
      )}
      {!!d.divergencias?.length && (
        <section className="ex-caixa">
          <h2>Divergências entre livros</h2>
          {d.divergencias.map((x, i) => (
            <p key={i}>
              {x.texto}
              {x.fontes.map((f, j) => (
                <Citacao key={j} f={f} />
              ))}
            </p>
          ))}
        </section>
      )}
    </article>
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
      <h2>Comparar</h2>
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
        {linha("Linha do tempo", (d) => d.tempo && <Faixas {...{ d, dia, e }} completa />)}
        {linha(
          "Corpo",
          (d) =>
            d.corpo && (
              <>
                <Corpo {...{ d, dia }} />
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
