import {useEffect,useMemo,useState} from "react";
import {contaDoEstudo} from "../historico";
import {reciboDe,saldoHistorico} from "../sincronia";
import type {Tentativa} from "../tipos";

export function SaldoTreino({historico}:{historico:Tentativa[]}){
  const usuario=contaDoEstudo();
  const [revisao,atualizar]=useState(0);
  const [online,conectar]=useState(()=>navigator.onLine);
  useEffect(()=>{
    const rede=()=>conectar(navigator.onLine);
    const conferir=()=>atualizar(n=>n+1);
    function outraAba(e:StorageEvent){
      if(usuario&&(e.key===null||e.key===reciboDe(usuario)))conferir();
    }
    window.addEventListener("online",rede);
    window.addEventListener("offline",rede);
    window.addEventListener("ped:confirmacao",conferir);
    window.addEventListener("storage",outraAba);
    return ()=>{
      window.removeEventListener("online",rede);
      window.removeEventListener("offline",rede);
      window.removeEventListener("ped:confirmacao",conferir);
      window.removeEventListener("storage",outraAba);
    };
  },[usuario]);
  const saldo=useMemo(()=>usuario?saldoHistorico(usuario,historico):null,[usuario,historico,revisao]);
  const n=saldo?.pendentes??0;
  const texto=n===1?"1 resposta do histórico aguarda confirmação da conta.":
    n>1?n+" respostas do histórico aguardam confirmação da conta.":
    saldo?.em&&historico.length?"Respostas do histórico confirmadas na conta.":"";
  if(online&&!texto)return null;
  return <p role="status" className="ped-saldo-treino"><small>
    {!online&&"Sem conexão. "}{texto}
    {!usuario&&"Você pode ler as questões abertas; responder pede a sua conta."}
  </small></p>;
}
