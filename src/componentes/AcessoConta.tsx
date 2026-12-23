import {UserRound} from "lucide-react";
import {guardarVoltar,rotaAtual} from "../treino/passagem";
import {usarSituacao} from "../treino/situacaoConta";

export const caminhoConta="/conta";
export const usarContaAtiva=()=>usarSituacao()==="ativa";

export function AcessoConta({ fechar }: { fechar?: () => void }) {
  const ativa = usarContaAtiva();
  const rotulo = ativa ? "Minha conta" : "Entrar";

  const destino = ativa?"#/minha-pagina":"#"+caminhoConta;
  return <a href={destino} className="ped-link-conta"
    onClick={()=>{if(!ativa&&!rotaAtual().startsWith(caminhoConta))guardarVoltar({rota:rotaAtual()});fechar?.()}}
    aria-label={rotulo} title={rotulo} aria-current={location.hash === destino ? "page" : undefined}>
    <UserRound size={17} aria-hidden="true" /><span>{rotulo}</span>
  </a>;
}
