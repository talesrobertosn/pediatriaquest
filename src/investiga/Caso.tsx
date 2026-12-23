import { useRef, useState } from "react";
import { investigar, type Caso, type Doenca } from "../../nucleo/investiga";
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
export function CasoClinico({
  caso,
  n,
  revelar,
  doencas,
  nomes,
  abrir,
  novo,
  visitante,
  fim,
  finalizar,
  r,
}: {
  caso: Caso;
  n: number;
  revelar: (n: number) => void;
  doencas: Doenca[];
  nomes: Record<string, string>;
  abrir: (a: Abertura) => void;
  novo: () => void;
  visitante: boolean;
  fim: boolean;
  finalizar: (v: boolean) => void;
  r: ReturnType<typeof investigar>;
}) {
  const [historico, registrar] = useState<string[]>([]);
  const [escolha, selecionar] = useState("");
  const [risco, indicar] = useState("");
  const [album, guardar] = useState(ler);
  const campo = useRef<HTMLSelectElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const ultima = n === caso.marcados.length;
  const opcoes = [...doencas]
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
    .map((d) => (
      <option key={d.id} value={d.id}>
        {d.nome}
      </option>
    ));
  const nome = (id: string) => doencas.find((d) => d.id === id)?.nome;
  function avancar() {
    registrar([...historico, escolha]);
    if (!ultima) {
      revelar(n + 1);
      selecionar("");
      campo.current?.focus();
      return;
    }
    finalizar(true);
    requestAnimationFrame(() => titulo.current?.focus());
    if (escolha === caso.esperado) {
      const codigo = caso.esperado + "#" + caso.marcados.reduce((s, i) => (s * 31 + i.length) >>> 0, 0);
      const lista = [...new Set([...album, codigo])];
      guardar(lista);
      try {
        localStorage.setItem(chave, JSON.stringify(lista));
      } catch {}
    }
  }
  return (
    <>
      <section>
        <h2>{visitante ? "Caso de exemplo" : "Achados"}</h2>
        <ol aria-live="polite">
          {caso.marcados.slice(0, n).map((id, i) => (
            <li key={i}>{nomes[id]}</li>
          ))}
        </ol>
        {!fim && (
          <>
            <label>
              Sua hipótese · {n} de {caso.marcados.length}
              <select ref={campo} value={escolha} onChange={(e) => selecionar(e.target.value)}>
                <option value="">Selecione a hipótese</option>
                {opcoes}
              </select>
            </label>
            {ultima && (
              <label>
                Hipótese em alerta
                <select value={risco} onChange={(e) => indicar(e.target.value)}>
                  <option value="">Selecione uma opção</option>
                  <option value="nenhuma">Nenhuma em alerta</option>
                  {opcoes}
                </select>
              </label>
            )}
            <button className="iv-acao" disabled={!escolha || (ultima && !risco)} onClick={avancar}>
              {ultima ? "Concluir caso" : "Revelar próximo achado"}
            </button>
          </>
        )}
        {fim && (
          <button className="iv-acao" onClick={novo}>
            {visitante ? "Repetir caso" : "Novo caso"}
          </button>
        )}
        <details>
          <summary>Casos resolvidos ({album.length})</summary>
          {album.map((id) => (
            <p key={id}>{nome(id.split("#")[0])}</p>
          ))}
        </details>
      </section>
      <section>
        {fim && (
          <div className="iv-diferenca">
            <h2 ref={titulo} tabIndex={-1}>
              Conclusão
            </h2>
            <div>
              <b>Hipótese final</b> · {nome(escolha)}
            </div>
            <div>
              <b>Hipótese esperada</b> · {nome(caso.esperado)}
            </div>
            <div>
              <b>Alerta</b> ·{" "}
              {(r.alertas.length ? r.alertas.some((h) => h.doenca.id === risco) : risco === "nenhuma")
                ? "Escolha compatível"
                : r.alertas.length
                  ? "Confira os alertas abaixo"
                  : "Nenhum alerta no caso"}
            </div>
          </div>
        )}
        <h2>Evolução das hipóteses</h2>
        {!historico.length && <p>Registre uma hipótese a cada achado para acompanhar o que mudou.</p>}
        <ol aria-live="polite">
          {historico.map((id, i) => (
            <li key={i}>
              {nomes[caso.marcados[i]]}
              <br />
              <b>{nome(id)}</b>
              {i > 0 && (historico[i - 1] === id ? " · mantida" : " · alterada")}
            </li>
          ))}
        </ol>
        {fim && <Mural {...{ r, nomes, abrir }} />}
      </section>
    </>
  );
}
