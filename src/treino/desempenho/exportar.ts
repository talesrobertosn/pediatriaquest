import {FUSO_DIA} from "../../util/dia";
import {estimada,origemChave} from "../chaves";
import {campo} from "../csv";
import type {Questao,Tentativa} from "../tipos";

export function csvDesempenho(tentativas:Tentativa[],mapa:Map<string,Questao>,limite:number){
  const formato=new Intl.DateTimeFormat("pt-BR",{timeZone:FUSO_DIA,dateStyle:"short",timeStyle:"medium"});
  return ["Data e hora (Brasília);Questão;Prova;Área;Tema;Subtema;Modo;Resultado;Confiança;Segundos;Origem da correção",
    ...tentativas.filter(t=>t.data>=limite).map(t=>{
      const q=mapa.get(t.id);
      return [formato.format(t.data),t.id,q?.prova.nome??"",q?.area??"",q?.tema??"",q?.subtema??"",
        t.modo,!q||estimada(q)||t.certa===null?"Sem nota":t.certa?"Acerto":"Erro",t.confianca==="duvida"?"dúvida":t.confianca??"",t.segundos,q?origemChave(q):"Questão indisponível"]
        .map(campo).join(";");
    })].join("\r\n");
}
