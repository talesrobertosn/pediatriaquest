import {EsperaDaRota} from "../../componentes/EsperaTurma";
import {tabularDialogo} from "../../componentes/usarFocoModal";
import { memo, useLayoutEffect, useEffect, useRef, useState } from "react";
import { validar, type Calendario, type Vacina } from "../../../scripts/vacinas/formato.mjs";
import { inicioEmMeses } from "./idade";
import { lerConsulta, trocarConsulta } from "../../rota";
import { divergem, fontes, idadesDeEstudo, sigla, type Escolha } from "./estudo";
import { Regua, Linha, Caderneta, TextoFonte } from "./Estacoes";
import { Desafio } from "./Desafio";
import "./pagina.css";

const modos = ["Linha da idade", "Monte a caderneta", "Desafio rápido", "Ver tabela completa"];
const normalizar = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();
const aviso = "Material de estudo para a prova. Não é prescrição.";


function Detalhe({ c, v, d, fechar }: Escolha & { c: Calendario; fechar: () => void }) {
  const caixa = useRef<HTMLDialogElement>(null);
  const resumo = v.resumoLigado || v.resumo;
  useLayoutEffect(() => {
    const el = caixa.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const campos = [
    ["tipo","Tipo"], ["via","Via"], ["contraindicacoes","Contraindicações"],
    ["eventosAdversos","Eventos adversos"], ["situacoesEspeciais","Situações especiais"]
  ] as const;
  return <dialog onKeyDown={tabularDialogo} ref={caixa} aria-labelledby="titulo-dose" onClose={e => { if (!e.currentTarget.open) fechar(); }}>
    <header><h2 id="titulo-dose">{v.nome} · {d.idade}</h2>
      <button onClick={() => caixa.current?.close()}>Fechar</button></header>
    <strong>{d.rotulo}</strong>
    <p><strong>Proteção · </strong>{v.protege}</p>
    {d.nota && <p className="vac-nota">{d.nota}</p>}
    <h3>O que diz cada fonte</h3>
    {c.fontes.map(f => <p key={f.id}>
      <strong>{sigla(f.id)} · </strong>{Object.hasOwn(d.porFonte, f.id) && d.porFonte[f.id] ? <TextoFonte d={d} fonte={f.id}/> : "não consta nesta fonte"}
      {d.paginas && Object.hasOwn(d.paginas, f.id) && d.paginas[f.id] && <small> ({d.paginas[f.id]})</small>}
    </p>)}
    {campos.map(([k, titulo]) => {
      const valor = v[k];
      if (!valor || !Object.keys(valor).length) return null;
      return <section key={k}><h3>{titulo}</h3>{typeof valor === "string" ? <p>{valor}</p> :
        Object.entries(valor).map(([id, texto]) => texto && <p key={id}><strong>{sigla(id)} · </strong>{texto}</p>)}</section>;
    })}
    {resumo && <a href={"#/resumos/" + encodeURIComponent(resumo)}>Ler resumo relacionado</a>}
    {!!v.naProva?.length && <><h3>Na prova</h3><div className="vac-linha">
      {v.naProva.map(q => <a key={q} href={"#/questao/" + encodeURIComponent(q)}>{q.replace("tep-", "TEP ").replace(":", " · questão ")}</a>)}
    </div></>}

  </dialog>;
}

export function Painel({ c }: { c: Calendario }) {
  const idades = idadesDeEstudo(c);
  function endereco() {
    const p = typeof window === "undefined" ? new URLSearchParams() : lerConsulta();
    const aba = Number(p.get("modo"));
    const modo = Number.isInteger(aba) && modos[aba] ? aba : 0;
    const idade = idades.find(i => i === p.get("idade")) ?? idades[0];
    const fonte = c.fontes.find(f => f.id === p.get("fonte"))?.id ?? "";
    return { modo, idade, fonte };
  }
  const [estado, definir] = useState(endereco);
  useEffect(() => {
    const ler = () => definir(endereco());
    window.addEventListener("hashchange", ler);
    return () => window.removeEventListener("hashchange", ler);
  }, [c]);
  const {idade, modo} = estado;
  function ajustarFonte(m: number, f: string) {
    if (m === 3 || fontes.includes(f)) return f;
    return m === 0 ? "" : "pni";
  }
  const comparar = modo === 0 || modo === 3;
  const opcoes = modo === 3 ? c.fontes.map(f => f.id) : fontes;
  const fonte = ajustarFonte(modo, estado.fonte);
  function mudar(parte: Partial<typeof estado>) {
    const proximo = {modo, idade, fonte, ...parte};
    proximo.fonte = ajustarFonte(proximo.modo, proximo.fonte);
    definir(proximo);
    trocarConsulta(new URLSearchParams({...proximo, modo:String(proximo.modo)}).toString());
  }
  const [aberta, abrir] = useState<Escolha>();
  const props = {c,idade,fonte,abrir};
  return <article className="vac">
    <div className="vac-linha"><h1>Calendário de vacinação</h1>
      <details className="vac-menu"><summary aria-label="Menu da página">•••</summary>
        <button onClick={e => { e.currentTarget.closest("details")!.open=false; window.print(); }}>Imprimir</button>
      </details>
      <button className="vac-imprimir" onClick={() => window.print()}>Imprimir</button></div>
    <div className="vac-aviso">{aviso}</div>
    <details><summary>Fontes e referências · {c.atualizadoEm.split("-").reverse().join("/")}</summary>
      {c.aviso && <p>{c.aviso.replace(/^Material de estudo[^.]+\.\s*/, "")}</p>}
      {c.fontes.map(f => <p key={f.id}><strong>{sigla(f.id)} · </strong>
        {f.url ? <a href={f.url}>{f.nome}</a> : f.nome} {f.pagina}</p>)}
    </details>
    <div className="vac-modos" role="group" aria-label="Atividade">
      {modos.map((m,i) => <button key={m} aria-pressed={modo === i} onClick={() => mudar({modo:i})}>{m}</button>)}
    </div>
    <div role="group" aria-label="Fonte do calendário" className="vac-fontes vac-linha">
      {(comparar ? ["",...opcoes] : opcoes).map(id => <button key={id} aria-pressed={fonte === id}
        onClick={() => mudar({fonte:id})}>{id ? sigla(id) : "Comparar"}</button>)}
    </div>
    {modo !== 3 && <div className="vac-estudo">
      {modo !== 2 && <Regua fonte={fonte} c={c} idade={idade} mudar={i => mudar({idade:i})}/>}
      {modo === 0 && <Linha {...props}/>}
      {modo === 1 && <Caderneta {...props}/>}
      {modo === 2 && <Desafio key={fonte+idade} {...props}/>}
    </div>}
    <div className={modo === 3 ? "" : "vac-so-imprimir"}>
      <Tabela c={c} fonte={modo === 3 ? fonte : ""} key={modo === 3 ? "tabela" : "imprimir"} selecionar={modo === 3 ? f => mudar({fonte:f}) : undefined} abrir={abrir}/>
    </div>
    {aberta && <Detalhe {...aberta} c={c} fechar={() => abrir(undefined)}/>}
  </article>;
}

const Tabela = memo(function Tabela({c,fonte,selecionar,abrir}: {
  c: Calendario; fonte:string; selecionar?:(f:string)=>void; abrir:(item:Escolha)=>void;
}) {
  const [busca, buscar] = useState("");
  const [meses, limitar] = useState("");
  const [diverge, filtrar] = useState(false);
  const invalida = !/^\d*$/.test(meses) || !Number.isSafeInteger(Number(meses));
  const linhas = c.vacinas.filter(v => normalizar(v.nome).includes(normalizar(busca))).map(v => ({
    ...v, doses: v.doses.filter(d =>
      (!meses || (!invalida && (inicioEmMeses(d.idade) ?? Infinity) <= Number(meses))) &&
      (!diverge || divergem(d)) && (!fonte || (Object.hasOwn(d.porFonte, fonte) && d.porFonte[fonte])))
  })).filter(v => v.doses.length);
  const idades = c.idades.filter(i => linhas.some(v => v.doses.some(d => d.idade === i)));
  const modo = fonte ? sigla(fonte) : "Comparar";
  function celula(v: Vacina, idade: string, lista = false) {
    return v.doses.filter(d => d.idade === idade).map((d,i) =>
      <button key={i} aria-haspopup="dialog" className={!fonte && divergem(d) ? "vac-dif" : ""}
        aria-label={[v.nome, idade, d.rotulo, divergem(d) && "Fontes divergentes"].filter(Boolean).join(", ")}
        onClick={() => abrir({v,d})}>
        {lista && <strong>{v.nome}</strong>} {d.rotulo}
        {fonte && <small>{d.porFonte[fonte]}</small>}
        {!fonte && divergem(d) && <small>Diverge</small>}
      </button>);
  }
  return <>
    <div className="vac-filtros">
      <div className="vac-linha">
        <label>Buscar vacina<input type="search" value={busca} onChange={e => buscar(e.target.value)}/></label>
        <label>Até a idade de (meses)<input inputMode="numeric" placeholder="Todas as idades" value={meses}
          aria-invalid={invalida} onChange={e => limitar(e.target.value)}/></label>
        <label><input type="checkbox" checked={diverge} onChange={e => filtrar(e.target.checked)}/> Só onde divergem</label>
        <button onClick={() => { buscar(""); limitar(""); filtrar(false); selecionar?.(""); }}>Limpar filtros</button>
      </div>
    </div>
    <p role="status">{invalida ? "Informe os meses em números inteiros a partir de zero." :
      <><strong>{modo}{meses && " · até " + meses + (meses === "1" ? " mês" : " meses")}</strong>
        {linhas.length ? " · Abra uma dose para ler as fontes e as questões." :
          fonte && !busca && !meses && !diverge ? " · Não há doses registradas nesta fonte." : " · Nenhuma dose encontrada com esses filtros."}</>}</p>
    {meses && !invalida && <p>Inclui faixas já iniciadas. Categorias sem idade numérica ficam de fora. Confira as condições de cada dose.</p>}
    {!!idades.length && <>
      <div className="vac-grade" tabIndex={0} role="region" aria-label="Calendário por idade, com rolagem">
        <table aria-label="Doses por vacina e idade">
          <thead><tr><th scope="col">Vacina</th>{idades.map(i => <th key={i} scope="col">{i}</th>)}</tr></thead>
          <tbody>{linhas.map(v => <tr key={v.id}><th scope="row">{v.nome}</th>
            {idades.map(i => <td key={i}>{celula(v,i)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <div className="vac-lista">{idades.map(i => <section key={i}><h2>{i}</h2>
        {linhas.map(v => <div key={v.id}>{celula(v,i,true)}</div>)}</section>)}</div>
    </>}
  </>;
});

export default function Pagina() {
  const [dados, definir] = useState<Calendario | null>();
  const [tentativa, repetir] = useState(0);
  useEffect(() => {
    const controle = new AbortController();
    fetch(import.meta.env.BASE_URL + "vacinas/calendario.json", { signal: controle.signal })
      .then(r => { if (!r.ok) throw Error(); return r.json(); })
      .then(validar).then(definir).catch(() => { if (!controle.signal.aborted) definir(null); });
    return () => controle.abort();
  }, [tentativa]);
  if (dados === null) return <p role="alert">Não foi possível abrir o calendário. <button onClick={() => {
    definir(undefined); repetir(tentativa + 1);
  }}>Tentar novamente</button></p>;
  return dados ? <Painel c={dados}/> : <EsperaDaRota rota={["vacinas"]}/>;
}
