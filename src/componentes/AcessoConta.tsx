import { useSyncExternalStore } from "react";
import {UserRound} from "lucide-react";

export const caminhoConta="/conta";
let conectado=false;
const mudancas=new EventTarget();
export function refletirConta(ativa:boolean) {
  conectado=ativa;
  mudancas.dispatchEvent(new Event("change"));
}
function acompanhar(mudar:()=>void) {
  mudancas.addEventListener("change",mudar);
  return ()=>mudancas.removeEventListener("change",mudar);
}
export function usarContaAtiva() {
  return useSyncExternalStore(acompanhar,()=>conectado,()=>false);
}

export function AcessoConta({ fechar }: { fechar?: () => void }) {
  const ativa = usarContaAtiva();
  const rotulo = ativa ? "Minha conta" : "Entrar";

  const destino = ativa?"#/minha-pagina/dados":"#"+caminhoConta;
  return <a href={destino} className="ped-link-conta" onClick={fechar}
    aria-label={rotulo} title={rotulo} aria-current={location.hash === destino ? "page" : undefined}>
    <UserRound size={17} aria-hidden="true" /><span>{rotulo}</span>
  </a>;
}
