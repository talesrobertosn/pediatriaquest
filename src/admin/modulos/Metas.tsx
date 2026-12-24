import {useId,useState} from "react";
import {numero} from "../indicadores";
import type {Parte} from "../rotas";
import {estudantes,faltaPorDia,recebido,resumoAssinantes,ritmo} from "../dados/calculos";
import {reais} from "../dados/dinheiro";
import {diaDe,mesDe,nomeMes} from "../dados/tempo";
import {Colunas} from "../ui/graficos";
import {Cabeca,ComFonte,Faixa,Pares,Quadro} from "../ui/kit";

export function Metas({parte}:{parte:Parte}){
  const mes=mesDe(Date.now());
  return <>
    <Cabeca parte={parte} pergunta={"No ritmo de agora, onde "+nomeMes(mes)+" termina?"}/>
    <Faixa>Digite uma meta para fazer a conta na hora. Ela não fica guardada. A projeção repete a média por dia do mês até agora e é só uma estimativa.</Faixa>
    <ComFonte fonte="pessoas">{lista=>{
      const doMes=estudantes(lista).filter(p=>mesDe(p.cadastro)===mes).map(p=>Number(diaDe(p.cadastro).slice(8)));
      const dias=Array.from({length:ritmo(0).passados},(_,i)=>i+1);
      return <><Meta titulo="Cadastros no mês" descricao="Contas de estudantes criadas neste mês." feito={doMes.length}/>
        <Quadro titulo="Cadastros acumulados no mês"><Colunas titulo="Cadastros acumulados" parcial rotulos={dias.map(d=>"dia "+d)} series={[{nome:"Cadastros até o dia",valores:dias.map(d=>doMes.filter(x=>x<=d).length)}]}/></Quadro></>;
    }}</ComFonte>
    <div className="pn-duas">
      <ComFonte fonte="assinantes" curto promessa={{oque:"Assinaturas novas no mês",itens:["Quantas começaram e a projeção do mês","Quanto falta por dia para a sua meta"]}}>{l=><Meta titulo="Assinaturas novas no mês" feito={resumoAssinantes(l).novasNoMes}/>}</ComFonte>
      <ComFonte fonte="cobrancas" curto promessa={{oque:"Recebido no mês",itens:["Quanto entrou e a projeção do mês","Quanto falta por dia para a sua meta"]}}>{l=><Meta titulo="Recebido no mês" feito={recebido(l).mes} dinheiro/>}</ComFonte>
    </div>
  </>;
}
function Meta({titulo,descricao,feito,dinheiro}:{titulo:string;descricao?:string;feito:number;dinheiro?:boolean}){
  const id=useId(),[escrita,escrever]=useState("");
  const formato=dinheiro?reais:(n:number)=>n.toLocaleString("pt-BR",{maximumFractionDigits:1});
  const inteiro=/^\d{1,9}$/.test(escrita)?Number(escrita):0,meta=dinheiro?inteiro*100:inteiro;
  const r=ritmo(feito),f=faltaPorDia(meta,feito);
  return <Quadro titulo={titulo} descricao={descricao}>
    <p className="pn-grande">{formato(feito)} <small>até hoje, dia {r.passados} de {r.total}</small></p>
    <Pares itens={[["Média por dia",formato(r.porDia)],["Projeção para o fim do mês",r.projecao===null?"A partir do terceiro dia":formato(r.projecao)]]}/>
    <label className="pn-campo" htmlFor={id}>Sua meta para o mês{dinheiro?", em reais":""}<input id={id} inputMode="numeric" value={escrita} onChange={e=>escrever(e.target.value.replace(/\D/g,"").slice(0,9))}/></label>
    {meta>0&&<div role="status"><progress max={meta} value={Math.min(feito,meta)} aria-label="Parte da meta já feita"/>
      <Pares itens={[["Já feito",numero(Math.floor(100*feito/meta))+"%"],["Falta",f.falta?formato(f.falta):"Meta alcançada"],...(f.falta?[["Precisa por dia, contando hoje",formato(f.porDia)] as [string,string]]:[])]}/></div>}
  </Quadro>;
}
