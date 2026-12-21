import {lazy, Suspense} from "react";
import type {configurarConta} from "./configConta";

declare const __CONTA_PED__: ReturnType<typeof configurarConta>;
const Painel = lazy(() => import("./PainelConta"));

import type {Dados, Questao} from "./tipos";
export type ContaProps = {dados:Dados; mapa:Map<string,Questao>; salvar:(acao:(d:Dados)=>Dados)=>boolean};

export function Conta(props: ContaProps) {
  if (!__CONTA_PED__) return null;
  // Convite visual para o piloto. O Supabase continua responsável pela autenticação.
  const params = new URLSearchParams(location.search);
  if (params.get("equipe") !== "1" && params.get("ped_login") !== "1") return null;
  return <Suspense fallback={<p>Carregando conta…</p>}>
    <Painel {...__CONTA_PED__} {...props}/>
  </Suspense>;
}

export function prepararRetorno() {
  if (!__CONTA_PED__) return;
  const url = new URL(location.href);
  if (url.searchParams.get("ped_login") !== "1") return;
  url.hash = "/minha-pagina";
  history.replaceState(null, "", url);
}
