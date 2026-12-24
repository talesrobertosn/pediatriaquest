import {CalendarClock} from "lucide-react";
import {hora,type Assinatura} from "./cobranca";

const curto=(ms:number)=>new Date(ms).toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit",timeZone:"America/Sao_Paulo"});
/**
 * A renovação do Pix explicada à vista (do Orto, src/componentes/RenovacaoPix.tsx): hoje, quando ela abre, o fim do acesso
 * atual e o período novo encaixado depois. Quem diz que a renovação está aberta é o servidor.
 */
export function RenovacaoPix({a,agora=Date.now()}:{a:Assinatura;agora?:number}){
  if(!a.renovarDesde||!a.ate) return null;
  const fim=Date.parse(a.ate),abre=Date.parse(a.renovarDesde),dias=Math.max(1,Math.ceil((fim-agora)/864e5)),aberta=!!a.renovar;
  const antes=aberta||abre-agora<1.5*864e5?0:Math.min(Math.ceil((abre-agora)/864e5),21);
  return <div className="vd-renova" role="group" aria-label="Renovar o acesso">
    <div className="vd-renova__linha" aria-hidden="true">
      {antes>0&&<span style={{flexGrow:Math.max(antes,7)}}><b>Hoje</b><small>{curto(agora)}</small></span>}
      <span className="vd-renova__janela" style={{flexGrow:7}}><b>{aberta?"Hoje":"Abre"}</b><small>{curto(aberta?agora:abre)}</small></span>
      <span className="vd-renova__novo" style={{flexGrow:16}}><b>Período novo</b><small>começa em {curto(fim)}</small></span>
    </div>
    <p>{aberta?<><strong>{dias===1?"Falta 1 dia":"Faltam "+dias+" dias"}, e você não perde nenhum renovando agora.</strong> O período novo só começa quando o atual termina. Se passar para o cartão, nada é cobrado hoje: a primeira cobrança sai em {curto(fim)}.</>:
      <><CalendarClock size={17} aria-hidden="true"/> A renovação abre em <strong>{hora(a.renovarDesde)}</strong>, 7 dias antes do fim. Os dias que faltarem se somam ao período novo.</>}</p>
  </div>;
}
