import { useSyncExternalStore } from "react";
import { CircleUserRound, LogIn } from "lucide-react";

export const caminhoConta = "/minha-pagina/dados";
let conectado = false;

// O cabeçalho fica montado enquanto o portal abre e fecha. Só guardamos o estado visual.
function acompanhar(mudar: () => void) {
  function atualizar(e: Event) {
    const valor = (e as CustomEvent<unknown>).detail;
    if (typeof valor !== "boolean") return;
    conectado = valor;
    mudar();
  }
  window.addEventListener("ped:conta", atualizar);
  return () => window.removeEventListener("ped:conta", atualizar);
}

export function AcessoConta({ fechar }: { fechar?: () => void }) {
  const ativa = useSyncExternalStore(acompanhar, () => conectado, () => false);
  const rotulo = ativa ? "Minha conta" : "Entrar";
  const Icone = ativa ? CircleUserRound : LogIn;
  const destino = "#" + caminhoConta;
  return <a href={destino} className="ped-link-conta" onClick={fechar}
    aria-label={rotulo} title={rotulo} aria-current={location.hash === destino ? "page" : undefined}>
    <Icone size={18} aria-hidden="true" /><span>{rotulo}</span>
  </a>;
}
