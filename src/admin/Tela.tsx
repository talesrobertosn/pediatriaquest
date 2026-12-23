import {ArrowLeft} from "lucide-react";
import type {ReactNode} from "react";
import type {Indicadores} from "./indicadores";
import {enderecoDe,type Parte} from "./rotas";
import {Cabeca} from "./ui/kit";
import {Acervo} from "./Acervo";
import {Avisos} from "./EditorAviso";
import {NotasComentarios} from "./NotasComentarios";
import {Simulados} from "./Simulados";
import {EditorQuestao} from "./questoes/EditorQuestao";
import {Agora} from "./modulos/Agora";
import {Pessoas} from "./modulos/Pessoas";
import {Crescimento} from "./modulos/Crescimento";
import {Assinantes} from "./modulos/Assinantes";
import {AvisosMercadoPago,Extrato,Financeiro} from "./modulos/Financeiro";
import {Metas} from "./modulos/Metas";
import {EmailsHistorico,EmailsHoje,Modelos} from "./modulos/Emails";
import {AcessoPagamentos,Exportar,UsoSupabase} from "./modulos/Ajustes";

/** As telas que já existiam continuam com o próprio desenho, dentro da moldura nova. */
const Mantida=({parte,titulo,acoes,children}:{parte:Parte;titulo?:string;acoes?:ReactNode;children:ReactNode})=>
  <><Cabeca parte={parte} titulo={titulo} pergunta={titulo&&"Corrija o texto, o gabarito, o tema ou a imagem. Nada muda no site antes de salvar."} acoes={acoes}/><div className="ped-admin">{children}</div></>;

export function Tela({parte,detalhe,dados,versao}:{parte:Parte;detalhe:string;dados:Indicadores;versao:number}){
  switch(parte.id){
    case "comando":return <Agora parte={parte} dados={dados}/>;
    case "usuarios":return <Pessoas parte={parte} id={detalhe}/>;
    case "crescimento":return <Crescimento parte={parte}/>;
    case "assinantes":return <Assinantes parte={parte}/>;
    case "financeiro":return <Financeiro parte={parte}/>;
    case "metas":return <Metas parte={parte}/>;
    case "extrato":return <Extrato parte={parte}/>;
    case "pagamentos":return <AvisosMercadoPago parte={parte}/>;
    // Só as listas recomeçam com o Atualizar. O editor, o aviso e os simulados guardam o que está sendo escrito.
    case "notas":return <Mantida parte={parte}><NotasComentarios key={versao}/></Mantida>;
    case "questoes":return detalhe
      ?<Mantida parte={parte} titulo="Editar questão" acoes={<a className="pn-botao contorno" href={enderecoDe("questoes")}><ArrowLeft size={16} aria-hidden="true"/>Voltar às provas</a>}><EditorQuestao key={detalhe} id={detalhe}/></Mantida>
      :<Mantida parte={parte}><Acervo key={versao}/></Mantida>;
    case "simulados":return <Mantida parte={parte}><Simulados/></Mantida>;
    case "emails":return <EmailsHoje parte={parte}/>;
    case "historico":return <EmailsHistorico parte={parte}/>;
    case "modelos":return <Modelos parte={parte}/>;
    case "ajustes":return <AcessoPagamentos parte={parte}/>;
    case "aviso":return <Mantida parte={parte}><Avisos/></Mantida>;
    case "exportar":return <Exportar parte={parte}/>;
    case "supabase":return <UsoSupabase parte={parte}/>;
  }
}
