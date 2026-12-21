import { useEffect, useState } from "react";
import { iniciar } from "../treino/PainelConta";
import type { configurarConta } from "../treino/configConta";
import "./painel.css";

declare const __CONTA_PED__: ReturnType<typeof configurarConta>;
type Indicadores = { cadastros:number; recentes:number; copias:number; atualizado:string };
type Estado = "carregando" | "restrito" | "indisponivel" | Indicadores;

export default function Admin(){
  const [estado, mostrar] = useState<Estado>("carregando");
  const [vez, atualizar] = useState(0);
  useEffect(()=>{
    const conf = __CONTA_PED__;
    if(!conf){ mostrar("indisponivel"); return; }
    const cliente = iniciar(conf.url, conf.chave);
    let sequencia = 0;
    let timer:number | undefined;
    const {data} = cliente.auth.onAuthStateChange((_,sessao)=>{
      const atual = ++sequencia;
      window.clearTimeout(timer);
      if(!sessao){ mostrar("restrito"); return; }
      mostrar("carregando");
      // Consultar fora do callback do Auth para não bloquear a troca de sessão.
      timer = window.setTimeout(async ()=>{
        try {
          const resposta = await cliente.rpc("ped_painel");
          if(atual !== sequencia) return;
          const d = resposta.data;
          if(resposta.error?.code === "42501") mostrar("restrito");
          else if(resposta.error || !d || ![d.cadastros,d.recentes,d.copias].every(Number.isSafeInteger)
            || !Number.isFinite(Date.parse(d.atualizado))) mostrar("indisponivel");
          else mostrar(d);
        } catch { if(atual === sequencia) mostrar("indisponivel"); }
      },0);
    });
    return ()=>{ sequencia++; window.clearTimeout(timer); data.subscription.unsubscribe(); };
  },[vez]);
  const recarregar = ()=>{ mostrar("carregando"); atualizar(n=>n+1); };
  if(typeof estado==="string") return <section aria-live="polite">
    <h1>{estado==="carregando"?"Verificando acesso…":estado==="restrito"?"Acesso restrito":"Página indisponível"}</h1>
    {estado==="indisponivel" && <button className="botao" onClick={recarregar}>Tentar novamente</button>}
    <a href="#/">Voltar ao início</a>
  </section>;
  const itens = [
    ["Contas cadastradas",estado.cadastros,"Inclui contas da equipe."],
    ["Acessos recentes",estado.recentes,"Contas com login nos últimos sete dias."],
    ["Cópias na nuvem",estado.copias,(estado.cadastros-estado.copias)+" contas sem cópia no Ped."],
    ["Relatos de questões",null,"Os relatos aparecerão aqui quando o envio estiver integrado."],
    ["Pagamentos",null,"As transações aparecerão após a integração com o Mercado Pago."]
  ] as const;
  return <section className="ped-admin">
    <h1>Administração do Ped Questões</h1>
    <header>Atualizado em {new Date(estado.atualizado).toLocaleString("pt-BR")} <button className="botao" onClick={recarregar}>Atualizar</button></header>
    <div>{itens.map(([titulo,valor,nota])=><article key={titulo}>
      <h2>{titulo}</h2>
      {valor!==null && <strong>{valor.toLocaleString("pt-BR")}</strong>}
      <p>{nota}</p>
    </article>)}</div>
  </section>;
}
