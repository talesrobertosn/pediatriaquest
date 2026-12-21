import { useMemo, useState } from "react";
import type { Entrada, Ferramenta, Valores } from "../../nucleo/registro";
import { Personagem } from "./Personagem";

const lerNumero = (bruto: string): number | undefined => {
  const limpo = bruto.trim().replace(",", ".");
  if (limpo === "") return undefined;
  return /^-?\d+(\.\d+)?$/.test(limpo) ? Number(limpo) : Number.NaN;
};

const Campo = ({ entrada, valor, erro, mudar }: { entrada: Entrada; valor: Valores[string]; erro: string | undefined; mudar: (v: Valores[string]) => void }) => {
  const id = "campo-" + entrada.id;
  const rotulo = entrada.rotulo + (entrada.unidade ? ` (${entrada.unidade})` : "") + (entrada.opcional ? " (opcional)" : "");
  const [texto, setTexto] = useState("");
  const [tocado, setTocado] = useState(false);
  const descricao = [entrada.ajuda ? id + "-ajuda" : "", erro && tocado ? id + "-erro" : ""].filter(Boolean).join(" ") || undefined;

  if (entrada.tipo === "simnao") {
    return (
      <fieldset className="campo">
        <legend>{rotulo}</legend>
        <div className="simnao">
          {([["Não", false], ["Sim", true]] as const).map(([rotulo, v]) => (
            <button key={rotulo} type="button" aria-pressed={valor === v} onClick={() => mudar(entrada.opcional && valor === v ? undefined : v)}>{rotulo}</button>
          ))}
        </div>
        {entrada.ajuda && <p className="ajuda">{entrada.ajuda}</p>}
      </fieldset>
    );
  }

  if (entrada.tipo === "escolha") {
    return (
      <div className="campo">
        <label htmlFor={id}>{rotulo}</label>
        <select id={id} value={typeof valor === "string" ? valor : ""} onChange={(e) => mudar(e.target.value || undefined)}>
          <option value="">Escolha</option>
          {(entrada.opcoes ?? []).map((o) => (
            <option key={o.id} value={o.id}>{o.rotulo}{o.pontos === undefined ? "" : ` (${o.pontos})`}</option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <input
        id={id}
        type="text"
        inputMode={entrada.inteiro ? "numeric" : "decimal"}
        autoComplete="off"
        value={texto}
        aria-invalid={Boolean(erro && tocado)}
        aria-describedby={descricao}
        onChange={(e) => {
          setTexto(e.target.value);
          mudar(lerNumero(e.target.value));
        }}
        onBlur={() => setTocado(true)}
      />
      {entrada.ajuda && <p className="ajuda" id={id + "-ajuda"}>{entrada.ajuda}</p>}
      {erro && tocado && <p className="erro" id={id + "-erro"}>{erro}</p>}
    </div>
  );
};

export const FormularioFerramenta = ({ ferramenta }: { ferramenta: Ferramenta }) => {
  const [valores, setValores] = useState<Valores>({});
  const resultado = useMemo(() => ferramenta.calcular(valores), [ferramenta, valores]);
  const faltam = ferramenta.entradas.filter((e) => !e.opcional && valores[e.id] === undefined).length;

  return (
    <div className="ferramenta">
      <form onSubmit={(e) => e.preventDefault()} noValidate>
        {ferramenta.entradas.map((e) => (
          <Campo
            key={e.id}
            entrada={e}
            valor={valores[e.id]}
            erro={valores[e.id] === undefined ? undefined : resultado.erros[e.id]}
            mudar={(v) => setValores((antes) => ({ ...antes, [e.id]: v }))}
          />
        ))}
      </form>
      <section className={"resultado" + (resultado.ok ? " pronto" : "")} aria-live="polite" aria-label="Resultado">
        {resultado.ok ? (
          <>
            <div className="resultado-topo"><Personagem quem="gigi" movimento="pensando" tamanho={84} /><div>
            {resultado.linhas.map((l) => (
              <div className="linha" key={l.rotulo}>
                <span>{l.rotulo}</span>
                <strong>{l.valor}{l.unidade ? <small> {l.unidade}</small> : null}</strong>
              </div>
            ))}
            </div></div>
            {resultado.interpretacao && <p className="interpretacao">{resultado.interpretacao}</p>}
            {resultado.avisos.filter((aviso) => aviso !== ferramenta.cuidado).map((aviso) => <p key={aviso}>{aviso}</p>)}
            {resultado.criterios && resultado.criterios.length > 0 && (
              <ul>{resultado.criterios.map((c) => <li key={c}>{c}</li>)}</ul>
            )}
          </>
        ) : resultado.erros.geral && faltam === 0 ? (
          <p className="erro">{resultado.erros.geral}</p>
        ) : faltam > 0 ? (
          <p>{faltam === 1 ? "Falta 1 campo." : `Faltam ${faltam} campos.`}</p>
        ) : (
          <p>Corrija os campos marcados.</p>
        )}
      </section>
    </div>
  );
};
