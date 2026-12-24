import {useState} from "react";
import {GRATIS,LIVRE_ATE,usarMeuAcesso} from "../treino/cota";
import "../admin/faixa.css";

const chave="ped:aviso-limite:v1";
/** Quem já tinha conta quando as assinaturas abriram fica sem limite até LIVRE_ATE e é avisado antes (Termos, 7.1). */
export default function AvisoLimite(){
  const acesso=usarMeuAcesso();
  const [fechado,fechar]=useState(()=>{try{return localStorage.getItem(chave)==="1"}catch{return false}});
  if(!acesso||acesso.limite||acesso.assinante||fechado||Date.now()>=Date.parse(LIVRE_ATE.fim)) return null;
  return <div className="ped-comunicado ped-comunicado-destaque" role="status">
    <b>As assinaturas abriram.</b> Sua conta segue sem limite até {LIVRE_ATE.texto}. Depois, a conta grátis responde
    até {GRATIS.questao} questões e estuda até {GRATIS.flashcard} flashcards a cada 24 horas. <a href="#/planos">Ver os planos</a>
    <button type="button" onClick={()=>{fechar(true);try{localStorage.setItem(chave,"1")}catch{/* Fechado só nesta visita. */}}}>Fechar aviso</button>
  </div>;
}
