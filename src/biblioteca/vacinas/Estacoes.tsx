import { useState } from "react";
import type { Calendario } from "../../../scripts/vacinas/formato.mjs";
import { caderneta, fontes, idadesDeEstudo, registros, rodada, sigla, type Escolha, type Registro } from "./estudo";

type Props = { c: Calendario; idade: string; fonte: string; abrir: (item: Escolha) => void };

export function Regua({c, idade, mudar}: Pick<Props,"c"|"idade"> & {mudar: (i:string) => void}) {
  const idades = idadesDeEstudo(c);
  const pos = idades.indexOf(idade);
  return <div className="vac-regua">
    <div className="vac-linha">
      <button aria-label="Idade anterior" disabled={!pos} onClick={() => mudar(idades[pos-1])}>‹</button>
      <select aria-label="Escolher idade" value={idade} onChange={e => mudar(e.target.value)}>
        {idades.map(i => <option key={i}>{i}</option>)}
      </select>
      <button aria-label="Próxima idade" disabled={pos === idades.length-1} onClick={() => mudar(idades[pos+1])}>›</button>
    </div>
    <input type="range" aria-label="Linha da idade" aria-valuetext={idade} min={0} max={idades.length-1}
      list="vac-marcos" value={pos} onChange={e => mudar(idades[e.target.valueAsNumber])}/>
    <datalist id="vac-marcos">{idades.map((i,n) => <option key={i} value={n}/>)}</datalist>
    <div className="vac-marcas" aria-hidden="true">{[0, Math.floor(idades.length/2), idades.length-1].map(n =>
      <span key={n}>{idades[n]}</span>)}</div>
  </div>;
}

function Citacao({item:{d}, fonte}: {item:Registro; fonte:string}) {
  return <span className="vac-cita">
    <b>{sigla(fonte)}</b>
    <span>{d.porFonte[fonte] || "Sem registro"}</span>
    {d.porFonte[fonte] && <small>{d.paginas?.[fonte] || "Página não informada"}</small>}
  </span>;
}

function Cartao({item, fonte, abrir}: Pick<Props,"fonte"|"abrir"> & {item:Registro}) {
  return <button className="vac-cartao" aria-haspopup="dialog" onClick={() => abrir(item)}>
    <strong>{item.v.nome} · {item.d.rotulo}</strong>
    <span className="vac-comparar">{(fonte ? [fonte] : fontes).map(f =>
      <Citacao key={f} item={item} fonte={f}/>)}</span>
    <small className="vac-mais">Ver detalhes e fontes ›</small>
  </button>;
}

export function Linha({c,idade,fonte,abrir}: Props) {
  const doses = registros(c, idade, fonte);
  return <div className="vac-cartoes" key={idade+fonte}>
    {doses.map(item => <Cartao key={item.chave} {...{item,fonte,abrir}}/>)}
    {!doses.length && <p role="status">Sem registros para esta idade e fonte.</p>}
  </div>;
}

export function Caderneta({c,idade,fonte,abrir}: Props) {
  const [feitas, marcar] = useState(new Set<string>());
  const [conferir, mostrar] = useState(false);
  const {linhas,faltam} = caderneta(c,idade,fonte,feitas);
  return <>
    <p>Marque as doses da criança fictícia até a faixa escolhida. Confira as condições de cada registro. As marcações ficam só nesta atividade.</p>
    <div className="vac-linha">
      <button aria-pressed={conferir} onClick={() => mostrar(!conferir)}>{conferir ? "Ver todas" : "Conferir o que falta"}</button>
      <button onClick={() => { marcar(new Set()); mostrar(false); }}>Recomeçar</button>
    </div>
    {conferir && <p role="status" className="vac-nota">{sigla(fonte)} · {idade} · Registros sem marcação: {faltam.length}.
      {" "}A lista inclui registros condicionais. Quando a fonte não traz esta regra, não calculamos intervalos nem limites para doses em atraso.</p>}
    {(conferir ? faltam : linhas).map(item => <div className="vac-item" key={item.chave}>
      <label><input type="checkbox" checked={feitas.has(item.chave)} onChange={e => {
        const copia = new Set(feitas);
        if (e.target.checked) copia.add(item.chave);
        else copia.delete(item.chave);
        marcar(copia);
      }}/>{item.d.idade} · {item.v.nome} · {item.d.rotulo}</label>
      <button aria-haspopup="dialog" onClick={() => abrir(item)}>
        <Citacao item={item} fonte={fonte}/><small className="vac-mais">Ver detalhes e fontes ›</small>
      </button>
    </div>)}
  </>;
}

export function Desafio({c,idade,fonte,abrir}: Props) {
  const [inicio, iniciar] = useState(idade);
  const [pos, avancar] = useState(0);
  const [visivel, revelar] = useState(false);
  const lista = rodada(c,fonte,inicio);
  if (lista.length < 5) return <p>Faltam registros com página para uma rodada completa.</p>;
  const atual = lista[pos];
  const comparar = pos % 2 === 1 ? atual.doses.find(({d}) => d.diverge &&
    fontes.some(f => f !== fonte && d.porFonte[f] && d.porFonte[f] !== d.porFonte[fonte]) &&
    fontes.every(f => !d.porFonte[f] || d.paginas?.[f])) : undefined;
  return <section className="vac-desafio">
    <div aria-live="polite">
      <strong>Desafio {pos+1} de 5 · {sigla(fonte)}</strong>
      <h2>{atual.idade} · {comparar ? <>O que muda entre as fontes para {comparar.v.nome} ({comparar.d.rotulo})?</> :
        "Quais doses aparecem nesta fonte?"}</h2>
    </div>
    <button onClick={() => {
      if (!visivel) return revelar(true);
      revelar(false);
      if (pos === 4) { iniciar(atual.idade); avancar(0); }
      else avancar(pos+1);
    }}>{!visivel ? "Ver resposta" : pos === 4 ? "Nova rodada" : "Próxima"}</button>
    {visivel && <div className="vac-cartoes">{comparar ?
      <Cartao item={comparar} fonte="" abrir={abrir}/> : atual.doses.map(item =>
      <Cartao key={item.chave} {...{item,fonte,abrir}}/>)}</div>}
  </section>;
}
