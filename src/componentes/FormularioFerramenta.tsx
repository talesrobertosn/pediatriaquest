import { useMemo, useRef, useState } from "react";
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

  if (entrada.tipo !== "numero") {
    const opcoes = entrada.tipo === "simnao" ? [{id:false,rotulo:"Não"},{id:true,rotulo:"Sim"}] :
      (entrada.opcoes??[]).map(o=>({id:o.id,rotulo:o.rotulo}));
    return <fieldset className="campo calc-opcoes" data-binario={entrada.tipo==="simnao"} id={id}
      aria-describedby={erro?id+"-erro":entrada.ajuda?id+"-ajuda":undefined}>
      <legend>{rotulo}</legend>
      <div className="calc-escolhas">
        {opcoes.map((o,i)=>{
          const pontos=entrada.opcoes?.[i]?.pontos;
          return <button key={String(o.id)} type="button" aria-pressed={valor===o.id}
            onClick={()=>mudar(entrada.opcional && valor===o.id ? undefined : o.id)}>
            {pontos!==undefined && <b>{pontos}</b>}<span>{o.rotulo}</span>
          </button>
        })}
      </div>
      {entrada.ajuda && <p className="ajuda" id={id+"-ajuda"}>{entrada.ajuda}</p>}
      {erro && <p className="erro" id={id+"-erro"}>{erro}</p>}
    </fieldset>;
  }

  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <input
        id={id}
        type="text"
        inputMode={entrada.inteiro ? "numeric" : "decimal"}
        enterKeyHint="next"
        onKeyDown={e=>{
          if(e.key!=="Enter") return;
          e.preventDefault();
          const atual=e.currentTarget;
          const campos=Array.from(atual.form?.querySelectorAll<HTMLElement>(".campo")??[]);
          const proximo=campos[campos.indexOf(atual.parentElement!)+1];
          if(erro){setTocado(true);return}
          if(proximo) proximo.querySelector<HTMLElement>("input,button")?.focus();
          else document.getElementById("saida-calc")?.focus();
        }}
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
  const [versao, reiniciar] = useState(0);
  const painel = useRef<HTMLElement>(null);
  const resultado = useMemo(() => ferramenta.calcular(valores), [ferramenta, valores]);
  const faltam = ferramenta.entradas.filter((e) => !e.opcional && valores[e.id] === undefined).length;

  const proximo = ferramenta.entradas.find(e => valores[e.id]!==undefined && resultado.erros[e.id]) ??
    ferramenta.entradas.find(e=>!e.opcional && valores[e.id]===undefined);
  function localizar(){
    const campo = proximo && !resultado.ok ? document.getElementById("campo-"+proximo.id) : painel.current;
    const destino = campo?.querySelector<HTMLElement>("button,input") ?? campo;
    destino?.focus({preventScroll:true});
    campo?.scrollIntoView({block:"center"});
  }
  function limpar(){
    setValores({});
    reiniciar(v=>v+1);
    requestAnimationFrame(()=>document.querySelector<HTMLElement>(".ferramenta form input,.ferramenta form button")?.focus());
  }
  return (
    <div className="ferramenta">
      <div className="calc-comandos">
        <button type="button" onClick={limpar}>Limpar</button>
        <button type="button" onClick={localizar}>{resultado.ok?"Ver resultado":proximo?"Próximo campo":"Ver aviso"}{!resultado.ok && faltam>0?" · "+faltam+" pendente"+(faltam>1?"s":""):""}</button>
      </div>
      <form key={versao} onSubmit={(e) => e.preventDefault()} noValidate>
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
      <section id="saida-calc" ref={painel} tabIndex={-1} className={"resultado" + (resultado.ok ? " pronto" : "")} aria-live="polite" aria-label="Resultado">
        {resultado.ok ? (
          <>
            <div className="resultado-topo"><Personagem quem="gigi" movimento="pensando" tamanho={60} quieto /><div>
            {resultado.linhas.map((l) => (
              <div className="linha" key={l.rotulo}>
                <span>{l.rotulo}</span>
                <strong>{l.valor}{l.unidade ? <small> {l.unidade}</small> : null}</strong>
              </div>
            ))}
            </div></div>
            {resultado.interpretacao && <p className="interpretacao">{resultado.interpretacao}</p>}
            <p className="calc-cuidado">{ferramenta.cuidado}</p>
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
