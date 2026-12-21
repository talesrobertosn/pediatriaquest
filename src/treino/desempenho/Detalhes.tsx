import {useState} from "react";
import type {Tentativa} from "../tipos";
import {chaveDoDia, diaDaSemana, somarDias} from "../../util/dia";
import {curto, resumo, taxa, tempo} from "./metricas";

const modos=["Confiança","Dia da semana","Semanas","Modalidade"];
const rotulos=["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"];
export function Detalhes({ts}:{ts:Tentativa[]}) {
  const [por,trocar]=useState(modos[0]);
  const linhas=new Map<string,Tentativa[]>();
  for(const t of ts) {
    const d=chaveDoDia(t.data);
    const semana=somarDias(d,-((diaDaSemana(d)+6)%7));
    const k=por===modos[0]?({seguro:"Certeza",duvida:"Dúvida",chute:"Chute"}[t.confianca??"seguro"]):
      por===modos[1]?rotulos[diaDaSemana(d)]:por===modos[2]?semana:t.modo==="treino"?"Treino":"Simulado";
    const nome=por===modos[0]&&!t.confianca?"Não informada":k;
    if(!linhas.has(nome)) linhas.set(nome,[]);
    linhas.get(nome)!.push(t);
  }
  const grupos=[...linhas.entries()];
  if(por===modos[2]) grupos.reverse();
  if(por===modos[1]) grupos.sort(([a],[b])=>rotulos.indexOf(a)-rotulos.indexOf(b));
  return <section className="ds-papel">
    <div className="ds-cabeca"><h2>Por dentro das respostas</h2>
      <select aria-label="Detalhar respostas" value={por} onChange={e=>trocar(e.target.value)}>
        {modos.map(m=><option key={m}>{m}</option>)}
      </select></div>
    <p>{por===modos[0]?"Compare como se sentiu ao responder com o resultado da correção.":"Todas as tentativas do período selecionado."}</p>
    <div className="ds-lista">
      {grupos.map(([k,t])=>{
        const r=resumo(t);
        const titulo=por===modos[2]?curto(k)+" a "+curto(somarDias(k,6))+" · "+k.slice(0,4):k;
        return <div className="ds-linha" key={k}><div><strong>{titulo}</strong>
          <small>{r.tentativas} respostas · {tempo(r.segundos/r.tentativas)} em média</small></div>
          <div><b>{taxa(r.certas,r.total)}</b><small>{r.certas} de {r.total} corrigidas</small></div>
        </div>
      })}
    </div>
  </section>;
}
