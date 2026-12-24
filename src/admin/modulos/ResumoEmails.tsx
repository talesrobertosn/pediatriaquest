import {numero} from "../indicadores";
import type {EmailEnviado} from "../dados/fontes";
import {andar,curto,diaDe} from "../dados/tempo";
import {Barras} from "../ui/graficos";
import {Numeros,Quadro,Vazio} from "../ui/kit";
import {Torres} from "../ui/serie";
import {ruins} from "./Emails";
import "../crescer.css";

/** Os números do histórico do Orto (modulos/Envios.tsx): a última semana contra a anterior, e cada dia de duas semanas. */
export default function ResumoEmails({lista}:{lista:EmailEnviado[]}){
  const agora=Date.now(),entre=(de:number,ate:number)=>lista.filter(e=>{const d=(agora-Date.parse(e.criado))/864e5;return d>=de&&d<ate}),semana=entre(0,7),antes=entre(7,14).length,saiu=semana.filter(e=>e.situacao!=="fila"),ruim=saiu.filter(e=>ruins.includes(e.situacao)).length;
  const hoje=diaDe(agora),dias=Array.from({length:14},(_,i)=>andar(hoje,i-13)),modelos=[...new Set(semana.map(e=>e.modelo))].map(nome=>({nome,valor:semana.filter(e=>e.modelo===nome).length})).sort((a,b)=>b.valor-a.valor).slice(0,8);
  return <><section className="pn-quadro pn-destaque" aria-label="Últimos 7 dias"><Numeros itens={[{nome:"Em 7 dias",valor:semana.length,nota:"antes, "+numero(antes)},{nome:"Pessoas",valor:new Set(semana.map(e=>e.para)).size},{nome:"Com problema",valor:ruim,nota:saiu.length?Math.round(100*ruim/saiu.length)+"% do que saiu":undefined},{nome:"Na fila agora",valor:lista.filter(e=>e.situacao==="fila").length}]}/></section>
    <div className="pn-duas larga"><Quadro titulo="E-mails por dia" descricao="As últimas duas semanas, no registro que o servidor guarda."><Torres titulo="E-mails por dia" altura={190} series={[{nome:"Sem problema",cor:"agua"},{nome:"Com problema",cor:"castanho"}]} pontos={dias.map((d,i)=>{const l=lista.filter(e=>e.situacao!=="fila"&&diaDe(e.criado)===d),r=l.filter(e=>ruins.includes(e.situacao)).length;return {curto:curto(d),longo:curto(d),partes:[l.length-r,r],parcial:i===13}})}/></Quadro>
      <Quadro titulo="Modelos da semana">{modelos.length?<Barras itens={modelos} total={semana.length}/>:<Vazio titulo="Nada saiu em 7 dias."/>}</Quadro></div></>;
}
