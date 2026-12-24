import {EsperaTurma} from "../componentes/EsperaTurma";
import {lerRetorno} from "./retorno";
import {refletirConta} from "./situacaoConta";
import {seguirDepoisDeEntrar} from "./depoisDeEntrar";
import {lazy, Suspense} from "react";
import type {configurarConta} from "./configConta";

declare const __CONTA_PED__: ReturnType<typeof configurarConta>;
const Painel = lazy(() => import("./PainelConta"));

import type {Dados, Questao} from "./tipos";
export type ContaProps = {dados:Dados; mapa:Map<string,Questao>; salvar:(acao:(d:Dados)=>Dados)=>boolean};

export function Conta(props: ContaProps) {
  if (!__CONTA_PED__) return <p>O acesso à conta está indisponível neste ambiente.</p>;
  return <Suspense fallback={<EsperaTurma>Carregando conta…</EsperaTurma>}>
    <Painel {...__CONTA_PED__} {...props}/>
  </Suspense>;
}

export let retorno:Promise<string>|undefined;

export function prepararRetorno() {
  const conf=__CONTA_PED__;
  const pedido=lerRetorno(new URL(location.href));
  // Limpar o endereço antes de carregar o cliente ou mostrar qualquer tela.
  if(pedido)history.replaceState(null,"",location.pathname+pedido.rota);
  if(!conf)return;
  const codigo=pedido?.codigo;
  if(codigo){
    retorno=import("./PainelConta").then(async m=>{
      const {error,data}=await m.iniciar(conf.url,conf.chave).auth.exchangeCodeForSession(codigo);
      if(error&&(!error.status||error.status>=500))return "#/conta/sem-conexao";
      return !error&&data.session?"#/minha-pagina":"#/conta/link-invalido";
    }).catch(()=>"#/conta/sem-conexao").finally(()=>{retorno=undefined});
    void retorno.then(destino=>{
      if(location.hash!=="#/conta/confirmando")return;
      if(destino==="#/minha-pagina")seguirDepoisDeEntrar();else location.replace(destino);
    });
    return;
  }
  try {
    if(localStorage.getItem("ped-auth-"+new URL(conf.url).hostname)){
      // Se o cliente não carregar, a página não pode ficar para sempre conferindo a conta.
      void import("./PainelConta").then(m=>m.iniciar(conf.url,conf.chave)).catch(()=>refletirConta(false));
    }
  } catch { /* O estudo local também funciona sem sessão. */ }
}
