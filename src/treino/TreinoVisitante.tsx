import "./acesso.css";
import {useState} from "react";
import type {ContaProps} from "./Conta";
import {importar} from "./Backup";
import {contagemVisitante,treinoVisitante,vigiarConta} from "./historico";
import {combinarNotas} from "./notasCopia";
import {copiaCompletaAtiva} from "./Nuvem";
import {unirHistorico} from "./sincronia";
import type {Dados,Questao} from "./tipos";

export function copiarVisitante(local:Dados,origem:Dados,mapa:Map<string,Questao>){
  const {historico,favoritas,notas}=origem;
  const copia=importar(JSON.stringify({aplicativo:"Ped Questões",versao:1,historico,favoritas,notas}),mapa);
  const unidas={...local.notas};
  for(const [id,nota] of Object.entries(copia.notas))unidas[id]=combinarNotas(unidas[id]??"",nota);
  return {historico:unirHistorico(local.historico,copia.historico),
    favoritas:[...new Set([...local.favoritas,...copia.favoritas])],notas:unidas};
}

export function TreinoVisitante({usuario,email,mapa,salvar}:ContaProps&{usuario:string;email?:string}){
  const [previa,ler]=useState(treinoVisitante);
  const [vigente]=useState(()=>vigiarConta(usuario));
  const [aceito,aceitar]=useState(false);
  const [erro,falhar]=useState("");
  const [feito,concluir]=useState(false);
  if(!previa||!vigente())return null;
  if(feito)return <p role="status">Treino copiado neste aparelho. Confira a sincronização das respostas acima. Para levar as notas e favoritas à nuvem, use Progresso na nuvem.</p>;
  function copiar(){
    if(!aceito||!previa||!vigente())return;
    aceitar(false);
    if(copiaCompletaAtiva()){
      falhar("Desative o salvamento da cópia completa em Progresso na nuvem antes de copiar o treino.");return;
    }
    const atual=treinoVisitante();
    if(JSON.stringify(atual)!==JSON.stringify(previa)){
      ler(atual);falhar("O treino sem login mudou. Confira os números antes de copiar.");return;
    }
    try{
      if(!salvar(d=>copiarVisitante(d,previa,mapa))){
        falhar("Sem espaço para guardar a cópia. O treino de visitante foi mantido.");return;
      }
      concluir(true);
    }catch{falhar("Há respostas incompatíveis com o acervo ou com seu histórico. O treino de visitante foi mantido.")}
  }
  return <details className="pa-visitante" onToggle={e=>{if(!e.currentTarget.open)aceitar(false)}}>
    <summary>Copiar treino sem login</summary>
    <p>{contagemVisitante(previa)}</p>
    {email&&<p style={{overflowWrap:"anywhere"}}><strong>Conta de destino</strong> · {email}</p>}
    <p>As respostas entram no desempenho e sincronizam com esta conta. Notas e favoritas são unidas neste aparelho. O treino original continua disponível sem login.</p>
    <label><input type="checkbox" checked={aceito} onChange={e=>aceitar(e.target.checked)}/> Reconheço este treino como meu e quero copiá-lo para esta conta.</label>
    <button type="button" className="botao" disabled={!aceito} onClick={copiar}>Confirmar cópia do treino</button>
    {erro&&<p role="alert">{erro}</p>}
  </details>;
}
