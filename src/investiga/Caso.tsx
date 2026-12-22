import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { investigar, type Caso, type Doenca } from "../../nucleo/investiga";
import { Figura } from "./Cena";
import { useTurma } from "../componentes/Turma";
import { Mural, type Abertura } from "./Mural";

const chave = "ped-investiga-album";
function ler() {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(chave) ?? "[]");
    return Array.isArray(ids) ? ids.filter((i) => typeof i === "string") : [];
  } catch {
    return [];
  }
}
export function Jogo({
  caso,
  n,
  revelar,
  doencas,
  nomes,
  abrir,
  terminar,
  novo,
  sair,
  visitante,
}: {
  caso: Caso;
  n: number;
  revelar: (n: number) => void;
  doencas: Doenca[];
  nomes: Record<string, string>;
  abrir: (a: Abertura) => void;
  terminar: (r: ReturnType<typeof investigar>) => void;
  novo: () => void;
  sair: () => void;
  visitante: boolean;
}) {
  const { pausa } = useTurma();
  const [intro, pular] = useState(!pausa),
    [palpite, cravar] = useState(""),
    [risco, cobrir] = useState(""),
    [fim, finalizar] = useState(false),
    [album, guardar] = useState(ler);
  useEffect(() => {
    const t = setTimeout(() => pular(false), 2300);
    return () => clearTimeout(t);
  }, []);
  const r = investigar(doencas, caso.marcados);
  const codigo = caso.esperado + "#" + caso.marcados.reduce((s, i) => (s * 31 + i.length) >>> 0, 0);
  const solucao = doencas.find((d) => d.id === caso.esperado)!;
  const acertou = palpite === caso.esperado;
  const cobriu = r.alertas.length ? r.alertas.some((h) => h.doenca.id === risco) : risco === "nenhuma";
  const lupas = Number(acertou) + Number(cobriu) + Number(acertou && n < caso.marcados.length);
  const opcoes = [...doencas].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const escolha = (titulo: string, valor: string, mudar: (i: string) => void, nenhuma = false) => (
    <label>
      {titulo}
      <select value={valor} onChange={(e) => mudar(e.target.value)}>
        <option value="">Escolha uma hipótese</option>
        {nenhuma && <option value="nenhuma">Nenhuma em alerta</option>}
        {opcoes.map((d) => (
          <option value={d.id} key={d.id}>
            {d.nome}
          </option>
        ))}
      </select>
    </label>
  );
  if (intro)
    return (
      <div className="iv-intro">
        <h2>Caso clínico</h2>
        <p>Revele os achados um a um e feche o diagnóstico com o menor número deles.</p>
        <button onClick={() => pular(false)}>Pular abertura</button>
      </div>
    );
  return (
    <>
      {!fim ? (
        <>
          <h2>{visitante ? "Caso de exemplo" : "Caso clínico"}</h2>
          <ol aria-live="polite">
            {caso.marcados.slice(0, n).map((i) => (
              <li className="iv-chega" key={i}>
                {nomes[i]}
              </li>
            ))}
          </ol>
          {n < caso.marcados.length && (
            <button className="iv-ouro" onClick={() => revelar(n + 1)}>
              Revelar o próximo achado
            </button>
          )}
          <p>Achados ainda ocultos · {caso.marcados.length - n}</p>
          {escolha("Qual é a sua hipótese?", palpite, cravar)}
          {escolha("Qual não podia deixar passar?", risco, cobrir, true)}
          <button
            className="iv-sim"
            disabled={!palpite || !risco}
            onClick={() => {
              finalizar(true);
              terminar(r);
              if (acertou) {
                const lista = [...new Set([...album, codigo])];
                guardar(lista);
                try {
                  localStorage.setItem(chave, JSON.stringify(lista));
                } catch {}
              }
            }}
          >
            Confirmar diagnóstico
          </button>
        </>
      ) : (
        <>
          {acertou && <Figura nome="gigi-comemora" classe="iv-acerto" />}
          <h2>{acertou ? "Diagnóstico certo" : "Reveja o raciocínio"}</h2>
          <p role="status">
            {solucao.nome} · {n} {n === 1 ? "pista usada" : "pistas usadas"}.{" "}
            {cobriu
              ? "Você acertou a escolha de alerta."
              : r.alertas.length
                ? "Reveja a faixa “Não deixe passar”."
                : "Este caso não abriu alerta."}
          </p>
          <div aria-label={lupas + " lupas"} role="img">
            {[0, 1, 2].map((i) => (
              <Search key={i} opacity={i < lupas ? 1 : 0.28} />
            ))}
          </div>
          <p>Uma lupa pelo diagnóstico, uma pelo alerta e uma por acertar antes da última pista.</p>
          <Mural
            final
            lista={[...r.hipoteses].sort(
              (a, b) => Number(b.doenca === solucao) - Number(a.doenca === solucao),
            )}
            nomes={nomes}
            ids={caso.marcados}
            abrir={abrir}
          />
          <button onClick={novo}>{visitante ? "Jogar de novo" : "Novo caso"}</button>
        </>
      )}
      <button onClick={sair}>Voltar à investigação</button>
      <details>
        <summary>Álbum de casos resolvidos</summary>
        {album.length
          ? album.map((id) => <p key={id}>{doencas.find((d) => d.id === id.split("#")[0])?.nome}</p>)
          : "Ainda sem casos resolvidos."}
      </details>
    </>
  );
}
