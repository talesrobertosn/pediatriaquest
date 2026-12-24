import { useRef, useState } from "react";
import { ArrowRight, Plus, X } from "lucide-react";
import type { Caso, Doenca, investigar } from "../../nucleo/investiga";
import aponta from "../arte/investiga/gigi-aponta.webp";
import comemora from "../arte/investiga/gigi-comemora.webp";
import { alternativas, diferencaEntre, guardarNoAlbum } from "./casos";
import { forcasDoMotivo, Selo, type Abertura, type Rotulos } from "./Dossie";
import { Mural, todasAsHipoteses } from "./Mural";

/** Um caso para resolver. Depois da resposta, a própria ficha do caso explica o peso de cada achado. */
export function CasoClinico({
  caso,
  doencas,
  nomes,
  sistemaDe,
  abrir,
  novo,
  visitante,
  r,
}: {
  caso: Caso;
  doencas: Doenca[];
  nomes: Rotulos;
  sistemaDe: Rotulos;
  abrir: (a: Abertura) => void;
  novo: () => void;
  visitante: boolean;
  r: ReturnType<typeof investigar>;
}) {
  const [n, revelar] = useState(2);
  const [escolha, selecionar] = useState("");
  const titulo = useRef<HTMLHeadingElement>(null);
  const total = caso.marcados.length;
  const fim = !!escolha;
  const certa = doencas.find((d) => d.id === caso.esperado)!;
  const marcada = doencas.find((d) => d.id === escolha);
  const acertou = escolha === caso.esperado;
  const lista = todasAsHipoteses(r);
  const h = lista.find((x) => x.doenca.id === certa.id);
  const outra = acertou ? undefined : lista.find((x) => x.doenca.id === escolha);
  const motivos = [...(h?.somou ?? []), ...(h?.contra ?? [])];
  const diferenca = acertou ? undefined : diferencaEntre(certa, marcada);
  const rotuloDoProximo = visitante ? "Repetir caso" : "Próximo caso";
  function responder(id: string) {
    selecionar(id);
    if (id === caso.esperado) guardarNoAlbum(caso);
    requestAnimationFrame(() => {
      titulo.current?.focus({ preventScroll: true });
      titulo.current?.scrollIntoView({ block: "nearest" });
    });
  }
  return (
    <>
      <div className="iv-caso" data-fim={fim}>
        <section className="iv-folha" aria-label="Achados do caso">
          <header className="iv-linha-titulo">
            <h2>Achados</h2>
            <small>{fim ? "O peso de cada um" : `${n} de ${total} à vista`}</small>
          </header>
          <ol className="iv-ficha" aria-live="polite">
            {caso.marcados.slice(0, fim ? total : n).map((id, i) => {
              const m = fim ? motivos.find((x) => x.id === id) : undefined;
              return (
                <li key={id} data-pedido={i < n}>
                  <div>
                    <b>{nomes[id]}</b>
                    {m ? <em data-forca={m.forca}>{forcasDoMotivo[m.forca]}</em> : <small>{fim ? "não pesa nesta hipótese" : sistemaDe[id]}</small>}
                  </div>
                  {m && m.forca !== "idade" && <p>{m.porque}</p>}
                  {m && <Selo f={m.fonte} />}
                </li>
              );
            })}
          </ol>
          {!fim && (
            <>
              {n < total && (
                <ol className="iv-ocultos" aria-hidden="true">
                  {caso.marcados.slice(n).map((id) => (
                    <li key={id} />
                  ))}
                </ol>
              )}
              <button
                type="button"
                className="iv-pedir"
                disabled={n >= total}
                onClick={() => revelar(n + 1)}
              >
                {n < total && <Plus size={17} aria-hidden />}
                {n < total ? "Pedir mais um achado" : "Todos os achados à vista"}
              </button>
            </>
          )}
        </section>

        <section className="iv-folha iv-decisao" aria-label="Hipótese">
          {fim ? (
            <header className="iv-veredito" data-certo={acertou}>
              <img src={acertou ? comemora : aponta} alt="" width="77" height="84" loading="lazy" decoding="async" />
              <div>
                <small>{acertou ? `Certo, com ${n} de ${total} achados` : "Não era essa. A resposta é"}</small>
                <h2 ref={titulo} tabIndex={-1}>
                  {certa.nome}
                </h2>
              </div>
            </header>
          ) : (
            <header>
              <h2>Qual é a hipótese?</h2>
              <p className="iv-nota">Responda quando tiver certeza. Quanto menos achados você pedir, melhor.</p>
            </header>
          )}
          {!fim && (
            <div className="iv-alternativas">
              {alternativas(caso, doencas).map((d) => (
                <button type="button" key={d.id} onClick={() => responder(d.id)}>
                  {d.nome}
                </button>
              ))}
            </div>
          )}
          {fim && !acertou && (
            <p className="iv-marcada">
              <X size={18} aria-hidden />
              <span>
                Você respondeu <b>{marcada?.nome}</b>
              </span>
            </p>
          )}
          {fim && (
            <>
              {diferenca && (
                <div className="iv-bloco">
                  <h3>O que separa as duas</h3>
                  <p>
                    <b>{diferenca.de.nome}.</b> {diferenca.diferenca}
                  </p>
                  <Selo f={diferenca.fonte} />
                </div>
              )}
              <div className="iv-bloco">
                <h3>Primeiro passo</h3>
                <p>{certa.primeiroPasso.texto}</p>
                <Selo f={certa.primeiroPasso.fonte} />
              </div>
              {certa.pegadinhaDeProva && (
                <div className="iv-bloco">
                  <h3>Pegadinha de prova</h3>
                  <p>{certa.pegadinhaDeProva.texto}</p>
                  <Selo f={certa.pegadinhaDeProva.fonte} />
                </div>
              )}
              <div className="iv-acoes">
                <button type="button" className="iv-principal" onClick={novo}>
                  {rotuloDoProximo} <ArrowRight size={17} aria-hidden />
                </button>
                {h && (
                  <button type="button" className="iv-link" onClick={() => abrir({ h, comparar: outra?.doenca.id })}>
                    {outra ? "Comparar as duas fichas" : "Abrir a ficha completa"}
                  </button>
                )}
                {certa.resumo && (
                  <a className="iv-link" href={"#/resumos/" + encodeURIComponent(certa.resumo)}>
                    Ler o resumo
                  </a>
                )}
              </div>
            </>
          )}
        </section>
        {(fim || n < total) && (
          <div className="iv-barra">
            <span>
              <b>{fim ? (acertou ? "Caso resolvido" : "Era outra hipótese") : `${n} de ${total} achados`}</b>
              <small>{fim ? certa.nome : "Responda quando tiver certeza"}</small>
            </span>
            {fim ? (
              <button type="button" className="iv-principal" onClick={novo}>
                {rotuloDoProximo}
              </button>
            ) : (
              <button type="button" className="iv-pedir" onClick={() => revelar(n + 1)}>
                <Plus size={17} aria-hidden /> Mais um achado
              </button>
            )}
          </div>
        )}
      </div>
      {fim && (
        <section className="iv-folha iv-resto" aria-label="Todas as hipóteses do caso">
          <h2>Como o quadro se organiza</h2>
          <p className="iv-nota">Todas as hipóteses que estes achados levantam, com o porquê de cada uma.</p>
          <Mural {...{ r, nomes, abrir }} fechado />
        </section>
      )}
    </>
  );
}
