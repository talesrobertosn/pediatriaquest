import {useState} from "react";
import {numero} from "../indicadores";
import type {Pessoa} from "../pessoas";
import type {Parte} from "../rotas";
import {agrupar,estudantes,funil,porPeriodo,type Escala} from "../dados/calculos";
import {andar,curto,diaDe} from "../dados/tempo";
import {Barras,Colunas,Horarios} from "../ui/graficos";
import {Cabeca,ComFonte,Escolha,Numeros,Quadro,Vazio} from "../ui/kit";

const quantos={dia:30,semana:12,mes:12};
export function Crescimento({parte}:{parte:Parte}){
  return <>
    <Cabeca parte={parte}/>
    <ComFonte fonte="pessoas">{todas=>{
      const lista=estudantes(todas);
      return lista.length?<Chegada lista={lista}/>:<Vazio titulo="Ainda não há contas de estudantes."/>;
    }}</ComFonte>
    <ComFonte fonte="dias">{dias=><Quadro titulo="Acessos nos últimos 30 dias" descricao="Contas que fizeram login no dia, com a equipe. Acessos antigos podem faltar depois que a sessão termina.">
      <Colunas titulo="Acessos por dia" parcial rotulos={dias.map(d=>curto(d.dia))} series={[{nome:"Contas",valores:dias.map(d=>d.acessos)}]}/></Quadro>}</ComFonte>
    <ComFonte fonte="permanencia" promessa={{oque:"Permanência, origem e horários",itens:["De cada semana de cadastro, quantas pessoas voltaram nas semanas seguintes","De onde as pessoas chegam ao site","Em que dia e hora a turma mais estuda"]}}>{d=><>
      <Quadro titulo="Quem volta depois do cadastro" descricao="Cada linha é uma semana de cadastro. As colunas dizem que parte estudou de novo.">
        {d.semanas.length?<div className="pn-rolagem"><table className="pn-permanencia"><thead><tr><th scope="col">Semana</th><th scope="col">Contas</th>{d.semanas[0].voltaram.map((_,i)=><th key={i} scope="col">+{i+1}</th>)}</tr></thead>
          <tbody>{d.semanas.map(s=><tr key={s.inicio}><th scope="row">{curto(s.inicio)}</th><td>{numero(s.contas)}</td>{s.voltaram.map((v,i)=><td key={i}>{v===null||!s.contas?"":Math.round(100*v/s.contas)+"%"}</td>)}</tr>)}</tbody></table></div>:<Vazio titulo="Ainda não há semanas completas."/>}
      </Quadro>
      <div className="pn-duas"><Quadro titulo="De onde chegam">{d.origens.length?<Barras itens={d.origens.map(o=>({nome:o.origem,valor:o.contas}))} total={d.origens.reduce((t,o)=>t+o.contas,0)}/>:<Vazio titulo="Nenhuma origem registrada."/>}</Quadro>
        <Quadro titulo="Quando estudam" descricao="Respostas por dia da semana e hora, no horário de Brasília.">{d.horas.length?<Horarios horas={d.horas}/>:<Vazio titulo="Nenhum horário registrado."/>}</Quadro></div>
    </>}</ComFonte>
  </>;
}
function Chegada({lista}:{lista:Pessoa[]}){
  const [escala,mudar]=useState<Escala>("dia");
  const pontos=porPeriodo(lista.map(p=>p.cadastro),escala,quantos[escala]);
  const hoje=diaDe(Date.now());
  const entre=(de:number,ate:number)=>lista.filter(p=>{const d=diaDe(p.cadastro);return d>andar(hoje,de)&&d<=andar(hoje,ate)}).length;
  const semana=entre(-7,0),antes=entre(-14,-7),etapas=funil(lista);
  return <>
    <section className="pn-quadro pn-destaque" aria-label="Resumo"><Numeros itens={[
      {nome:"Cadastros em 7 dias",valor:semana,nota:"nos 7 dias antes: "+numero(antes)},
      {nome:"Cadastros em 30 dias",valor:entre(-30,0),nota:"nos 30 dias antes: "+numero(entre(-60,-30))},
      {nome:"Estudaram em 7 dias",valor:lista.filter(p=>p.semana>0).length,nota:Math.round(100*lista.filter(p=>p.semana>0).length/lista.length)+"% das contas"},
      {nome:"Estudantes",valor:lista.length,nota:"sem a equipe"}]}/></section>
    <Quadro titulo="Cadastros" descricao="Contas de estudantes ainda ativas, pela data em que foram criadas." acoes={<Escolha rotulo="Escala" valor={escala} opcoes={[["dia","Dia"],["semana","Semana"],["mes","Mês"]]} mudar={mudar}/>}>
      <Colunas key={escala} titulo="Cadastros" parcial rotulos={pontos.map(p=>p.rotulo)} series={[{nome:"Cadastros",valores:pontos.map(p=>p.valor)}]}/></Quadro>
    <div className="pn-duas">
      <Quadro titulo="Do cadastro ao estudo" descricao="A porcentagem é sempre sobre as contas criadas."><Barras itens={etapas} total={lista.length}/></Quadro>
      <Quadro titulo="Etapa da formação" descricao="O que cada pessoa informou no perfil."><Barras itens={agrupar(lista.map(p=>p.etapa),"Não informada")} total={lista.length}/></Quadro>
    </div>
    <Quadro titulo="Prova que estão estudando"><Barras itens={agrupar(lista.map(p=>p.prova),"Não informada")} total={lista.length}/></Quadro>
  </>;
}
