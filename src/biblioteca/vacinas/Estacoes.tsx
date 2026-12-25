import { useState, type CSSProperties } from "react";
import { Check, BookOpen } from "lucide-react";
import { CriancaQueCresce } from "../../componentes/CriancaQueCresce";
import { faseDaCrianca, fases } from "../../arte/criancas/vacinas";
import type { Calendario, Dose } from "../../../scripts/vacinas/formato.mjs";
import { caderneta, diferencas, divergem, fontes, idadesDeEstudo, registros, sigla, type Escolha, type Registro } from "./estudo";
import { inicioEmMeses } from "./idade";

export type Props = { c: Calendario; idade: string; fonte: string; abrir: (item: Escolha) => void };

export function Regua({c, idade, fonte, mudar}: Omit<Props,"abrir"> & {mudar: (i:string) => void}) {
  const idades = idadesDeEstudo(c);
  const pos = idades.indexOf(idade);
  const fracao = pos/Math.max(1,idades.length-1);
  const meses = idades.map(i => inicioEmMeses(i) ?? 144);
  const fase = faseDaCrianca(meses[pos] ?? 0);
  const quantidades = idades.map(i => registros(c,i,fonte).length);
  return <div className="vac-regua">
    <div className="vac-linha">
      <button aria-label="Idade anterior" disabled={!pos} onClick={() => mudar(idades[pos-1])}>‹</button>
      <select aria-label="Escolher idade" value={idade} onChange={e => mudar(e.target.value)}>
        {idades.map(i => <option key={i}>{i}</option>)}
      </select>
      <button aria-label="Próxima idade" disabled={pos === idades.length-1} onClick={() => mudar(idades[pos+1])}>›</button>
    </div>
    <div className="vac-trilho">
      <div className="vac-sombras" aria-hidden="true">{fases.map(f => {
        const n = meses.findIndex(m => faseDaCrianca(m) === f.meses);
        return n >= 0 && f.meses !== fase && <img key={f.meses} src={f.imagem} alt="" width="360" height="660" loading="lazy" decoding="async"
          style={{left:n/Math.max(1,idades.length-1)*100+"%"}}/>;
      })}</div>
      <div className="vac-figura" aria-hidden="true" style={{"--fracao":fracao} as CSSProperties}>
        <div><CriancaQueCresce idadeMeses={meses[pos] ?? 0}/></div>
      </div>
      <input type="range" aria-label="Linha da idade" aria-valuetext={idade+" · "+quantidades[pos]+" registros"}
        min={0} max={idades.length-1} value={pos} onChange={e => mudar(idades[e.target.valueAsNumber])}/>
      <div className="vac-pontos" aria-hidden="true">{idades.map((i,n) =>
        <span key={i} data-atual={pos===n}><b>{i}</b>{Array.from({length:quantidades[n]},(_,k) => <i key={k}/>)}</span>)}</div>
    </div>
    <div className="vac-marcas"><span>{idades[0]}</span><span>{quantidades[pos]} {quantidades[pos]===1?"registro":"registros"}</span><span>{idades.at(-1)}</span></div>
  </div>;
}

export function TextoFonte({d,fonte}:{d:Dose; fonte:string}) {
  return <>{diferencas(d,fonte).map(({valor,destaque},i) => destaque ? <mark key={i}>{valor}</mark> : valor)}</>;
}

export function Citacao({item:{d}, fonte, comparar=false}: {item:Registro; fonte:string; comparar?:boolean}) {
  return <span className="vac-cita">
    <b>{sigla(fonte)}</b>
    {d.porFonte[fonte] && <span>{comparar ? <TextoFonte d={d} fonte={fonte}/> : d.porFonte[fonte]}</span>}
    {d.porFonte[fonte] && <small>{d.paginas?.[fonte] || "Página não informada"}</small>}
    {!d.porFonte[fonte] && <span>Sem registro</span>}
  </span>;
}

export function Linha({c,idade,fonte,abrir}: Props) {
  const [soDiferentes, filtrar] = useState(false);
  const doses = registros(c, idade, fonte).filter(r => fonte || !soDiferentes || divergem(r.d));
  return <>
    {!fonte && <label><input type="checkbox" checked={soDiferentes} onChange={e => filtrar(e.target.checked)}/>Só onde divergem</label>}
    <div className="vac-cartoes" key={idade+fonte}>
      {doses.map(item => <button className="vac-cartao" key={item.chave} aria-haspopup="dialog" onClick={() => abrir(item)}>
        <strong>{item.v.nome} · {item.d.rotulo}</strong>
        <span className="vac-comparar">{(fonte ? [fonte] : fontes).map(f =>
          <Citacao key={f} item={item} fonte={f} comparar={!fonte}/>)}</span>
        <small className="vac-mais">Ver detalhes e fontes ›</small>
      </button>)}
      {!doses.length && <p role="status">Sem registros para esta seleção.</p>}
    </div>
  </>;
}

export function Caderneta({c,idade,fonte,abrir}: Props) {
  const [feitas, marcar] = useState(new Set<string>());
  const [conferir, mostrar] = useState(false);
  const {linhas,faltam} = caderneta(c,idade,fonte,feitas);
  const colunas = [...new Set(linhas.map(r => r.d.idade))];
  function alternar(chave:string) {
    const copia = new Set(feitas);
    if (!copia.delete(chave)) copia.add(chave);
    marcar(copia);
  }
  function carimbo(r:Registro) {
    const marcada = feitas.has(r.chave);
    return <button className="vac-carimbo" aria-pressed={marcada} onClick={() => alternar(r.chave)}
      aria-label={[r.v.nome,r.d.idade,r.d.rotulo].join(", ")}>
      {marcada && <Check aria-hidden size={21}/>}{r.d.rotulo}
    </button>;
  }
  return <>
    <p>Esta simulação inclui registros condicionais e não calcula doses em atraso.</p>
    <div className="vac-linha">
      <button aria-pressed={conferir} onClick={() => mostrar(!conferir)}>{conferir ? "Voltar à caderneta" : "Ver o que falta"}</button>
      <button onClick={() => { marcar(new Set()); mostrar(false); }}>Recomeçar</button>
      <strong role="status">{conferir ? faltam.length+" sem marcação" : (linhas.length-faltam.length)+" de "+linhas.length+" marcadas"}</strong>
    </div>
    {conferir ? faltam.map(item => <div className="vac-item" key={item.chave}>
      <strong>{item.d.idade} · {item.v.nome}</strong>
      {carimbo(item)}
      <button aria-haspopup="dialog" onClick={() => abrir(item)}>
        <Citacao item={item} fonte={fonte}/><small className="vac-mais">Ver detalhes e fontes ›</small>
      </button>
    </div>) : !!linhas.length && <div className="vac-grade vac-caderneta" tabIndex={0} role="region" aria-label="Caderneta por idade, com rolagem">
      <table><thead><tr><th scope="col">Vacina</th>{colunas.map(i => <th scope="col" key={i}>{i}</th>)}</tr></thead>
        <tbody>{c.vacinas.map(v => {
          const grupo = linhas.filter(r => r.v === v);
          return grupo.length ? <tr key={v.id}><th scope="row">{v.nome}</th>
            {colunas.map(i => <td key={i}>{grupo.filter(r => r.d.idade === i).map(r =>
              <div key={r.chave}>{carimbo(r)}
                <button aria-label={"Detalhes de "+v.nome+", "+i+", "+r.d.rotulo} aria-haspopup="dialog" onClick={() => abrir(r)}>
                  <BookOpen aria-hidden size={17}/> Fonte
                </button>
              </div>)}</td>)}
          </tr> : null;
        })}</tbody>
      </table>
    </div>}
  </>;
}
