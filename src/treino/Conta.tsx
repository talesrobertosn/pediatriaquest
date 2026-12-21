import {lazy, Suspense} from "react";
import type {configurarConta} from "./configConta";

declare const __CONTA_PED__: ReturnType<typeof configurarConta>;
const Painel = lazy(() => import("./PainelConta"));

export function Conta() {
  if (!__CONTA_PED__) return null;
  return <Suspense fallback={<p>Carregando conta…</p>}>
    <Painel {...__CONTA_PED__}/>
  </Suspense>;
}

export function prepararRetorno() {
  if (!__CONTA_PED__) return;
  const url = new URL(location.href);
  if (url.searchParams.get("ped_login") !== "1") return;
  url.hash = "/minha-pagina";
  history.replaceState(null, "", url);
}
