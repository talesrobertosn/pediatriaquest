import { useRef, useState } from "react";
import { Check, X } from "lucide-react";
import type { Caso, Doenca, investigar } from "../../nucleo/investiga";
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
/** A resposta e as doenças com que ela mais se confunde, em ordem alfabética para não entregar qual é. */
export function alternativas(caso: Caso, doencas: Doenca[]) {
  const certa = doencas.find((d) => d.id === caso.esperado);
  if (!certa) return [];
  const ids = [
    certa.id,
    ...certa.naoConfundir.map((n) => n.doenca),
    ...doencas.filter((d) => d.naoConfundir.some((n) => n.doenca === certa.id)).map((d) => d.id),
    ...doencas.filter((d) => d.grupo === certa.grupo).map((d) => d.id),
    ...doencas.map((d) => d.id),
  ];
  return [...new Set(ids)]
    .flatMap((id) => doencas.find((d) => d.id === id) ?? [])
    .slice(0, 5)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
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
  const [escolha, selecionar] = useState("");
  const [album, guardar] = useState(ler);
  const titulo = useRef<HTMLHeadingElement>(null);
  const total = caso.marcados.length;
  const certa = doencas.find((d) => d.id === caso.esperado)!;
  const acertou = escolha === caso.esperado;
  function responder(id: string) {
    selecionar(id);
    finalizar(true);
    requestAnimationFrame(() => titulo.current?.focus());
    if (id !== caso.esperado) return;
    const codigo = caso.esperado + "#" + caso.marcados.reduce((s, i) => (s * 31 + i.length) >>> 0, 0);
    const lista = [...new Set([...album, codigo])];
    guardar(lista);
    try {
      localStorage.setItem(chave, JSON.stringify(lista));
    } catch {}
  }
  return (
    <div className="iv-caso">
      <section aria-label="Achados do caso">
        <h2>{visitante ? "Caso de exemplo" : "O caso até aqui"}</h2>
        <ol aria-live="polite">
          {caso.marcados.slice(0, fim ? total : n).map((id) => (
            <li key={id}>{nomes[id]}</li>
          ))}
        </ol>
        {!fim && (
          <button disabled={n >= total} onClick={() => revelar(n + 1)}>
            {n >= total ? "Todos os achados à vista" : "Pedir mais um achado (" + n + " de " + total + ")"}
          </button>
        )}
        {!!album.length && (
          <p className="iv-status">
            {album.length} {album.length === 1 ? "caso resolvido" : "casos resolvidos"} neste navegador.
          </p>
        )}
      </section>
      <section aria-label="Hipótese">
        <h2 ref={titulo} tabIndex={-1}>
          {fim ? (acertou ? "Você acertou com " + n + (n === 1 ? " achado" : " achados") : "Era outra") : "Qual é a hipótese?"}
        </h2>
        <div className="iv-alternativas">
          {alternativas(caso, doencas).map((d) => (
            <button
              key={d.id}
              disabled={fim}
              data-certa={fim && d.id === caso.esperado}
              data-errada={fim && d.id === escolha && !acertou}
              onClick={() => responder(d.id)}
            >
              {d.nome}
              {fim && d.id === caso.esperado && <Check size={17} aria-label="Resposta certa" />}
              {fim && d.id === escolha && !acertou && <X size={17} aria-label="Sua resposta" />}
            </button>
          ))}
        </div>
        {fim && (
          <>
            <p>
              <b>Primeiro passo.</b> {certa.primeiroPasso.texto}{" "}
              <small>
                {certa.primeiroPasso.fonte.obra}
                {certa.primeiroPasso.fonte.pagina && ", p. " + certa.primeiroPasso.fonte.pagina}
              </small>
            </p>
            <button className="iv-acao" onClick={novo}>
              {visitante ? "Repetir caso" : "Próximo caso"}
            </button>
            <h2>Como o quadro se organiza</h2>
            <Mural {...{ r, nomes, abrir }} />
          </>
        )}
      </section>
    </div>
  );
}
