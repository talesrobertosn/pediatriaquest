import { ArrowRight, Check } from "lucide-react";
import type { Caso, Grupo } from "../../nucleo/investiga";
import { BotoesConta } from "../componentes/ConviteConta";
import { useTurma } from "../componentes/Turma";
import dia from "../arte/investiga/capa-dia.webp";
import noite from "../arte/investiga/capa-noite.webp";
import { codigoDoCaso, lerAlbum } from "./casos";
import type { Rotulos } from "./Dossie";
import { queixas } from "./Pistas";

/** Por onde começar: o caso do dia, um caso pela idade ou a investigação livre. */
export function Entrada({
  hoje,
  casoDeHoje,
  grupos,
  nomes,
  visitante,
  marcados,
  sortear,
  comecar,
}: {
  hoje: number;
  casoDeHoje: Caso;
  grupos: Grupo[];
  nomes: Rotulos;
  visitante: boolean;
  marcados: number;
  sortear: (idade?: string) => void;
  comecar: (queixa: string) => void;
}) {
  const { escuro } = useTurma();
  const album = lerAlbum();
  const feito = !visitante && album.includes(codigoDoCaso(casoDeHoje));
  return (
    <>
      <section className="iv-abertura" aria-labelledby="iv-titulo">
        <img src={escuro ? noite : dia} alt="" width="1200" height="675" decoding="async" {...{ fetchpriority: "high" }} />
        <div>
          <h1 id="iv-titulo">Investiga</h1>
          <p>Raciocínio diagnóstico em pediatria, um achado por vez.</p>
          <div className="iv-hoje">
            <h2>{visitante ? "Caso de exemplo" : "Caso do dia"}</h2>
            <p>
              {casoDeHoje.marcados
                .slice(0, 2)
                .map((id) => nomes[id])
                .join(" · ")}
            </p>
            {feito && (
              <p className="iv-feito">
                <Check size={16} aria-hidden /> Você já resolveu este caso
              </p>
            )}
          </div>
          <div className="iv-acoes">
            {feito ? (
              <button type="button" className="iv-principal" onClick={() => sortear()}>
                Resolver outro caso <ArrowRight size={17} aria-hidden />
              </button>
            ) : (
              <a className="iv-principal" href={"#/investiga?caso=" + hoje}>
                Resolver o caso <ArrowRight size={17} aria-hidden />
              </a>
            )}
            {feito ? (
              <a className="iv-link" href={"#/investiga?caso=" + hoje}>
                Rever o de hoje
              </a>
            ) : (
              !visitante && (
                <button type="button" className="iv-link" onClick={() => sortear()}>
                  Sortear outro
                </button>
              )
            )}
          </div>
          {!!album.length && (
            <p className="iv-nota">
              {album.length} {album.length === 1 ? "caso resolvido" : "casos resolvidos"} neste navegador.
            </p>
          )}
        </div>
      </section>
      {visitante ? (
        <Convite />
      ) : (
        <div className="iv-caminhos">
          <section className="iv-folha">
            <h2>Casos por idade</h2>
            <p>Escolha a faixa e receba um caso que você ainda não resolveu.</p>
            <div className="iv-idades">
              {grupos
                .find((g) => g.id === "idade")!
                .itens.map((i) => (
                  <button type="button" key={i.id} onClick={() => sortear(i.id)}>
                    {i.rotulo}
                  </button>
                ))}
            </div>
          </section>
          <section className="iv-folha">
            <h2>Investigação livre</h2>
            <p>Monte um quadro e veja as hipóteses com o que pesa a favor e contra. Comece pela queixa.</p>
            <div className="iv-chips">
              {queixas.slice(0, 9).map(([id, nome]) => (
                <button type="button" key={id} onClick={() => comecar(id)}>
                  {nome}
                </button>
              ))}
            </div>
            <a className="iv-link" href="#/investiga?livre=1">
              {marcados
                ? `Continuar o quadro com ${marcados} ${marcados === 1 ? "achado" : "achados"}`
                : "Ver todas as queixas e achados"}{" "}
              <ArrowRight size={16} aria-hidden />
            </a>
          </section>
        </div>
      )}
    </>
  );
}

export const Convite = () => (
  <section className="iv-folha iv-convite">
    <div>
      <h2>Monte a sua investigação</h2>
      <p>Com a sua conta, você marca os achados de um quadro, compara as hipóteses e resolve todos os casos.</p>
    </div>
    <BotoesConta />
  </section>
);
