import {lazy, Suspense} from "react";
import type {configurarConta} from "./configConta";

declare const __CONTA_PED__: ReturnType<typeof configurarConta>;
const Painel = lazy(() => import("./PainelConta"));

import type {Dados, Questao} from "./tipos";
export type ContaProps = {dados:Dados; mapa:Map<string,Questao>; salvar:(acao:(d:Dados)=>Dados)=>boolean};

export function Conta(props: ContaProps) {
  if (!__CONTA_PED__) return <p>O acesso à conta está indisponível neste ambiente.</p>;
  return <Suspense fallback={<p>Carregando conta…</p>}>
    <Painel {...__CONTA_PED__} {...props}/>
  </Suspense>;
}

export function prepararRetorno() {
  if (!__CONTA_PED__) return;
  const conf=__CONTA_PED__;
  try {
    if(localStorage.getItem("ped-auth-"+new URL(conf.url).hostname)){
      void import("./PainelConta").then(m=>m.iniciar(conf.url,conf.chave)).catch(()=>{});
    }
  } catch { /* O estudo local também funciona sem sessão. */ }
  const url = new URL(location.href);
  if (url.searchParams.get("ped_login") !== "1") return;
  url.hash = "/minha-pagina";
  void import("./PainelConta").then(m=>m.iniciar(conf.url,conf.chave));
  history.replaceState(null, "", url);
}
