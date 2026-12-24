import {useCallback,useEffect,useRef,useState} from "react";
import {iniciar} from "../treino/PainelConta";
import {contaPed} from "../treino/imagens";
import {vigiarAcesso,type Acesso} from "./acesso";
import {Casca} from "./Casca";
import "./painel.css";
import "./casca.css";

const titulos={carregando:"Verificando acesso…",restrito:"Acesso restrito",indisponivel:"Página indisponível"};

export default function Admin({rota}:{rota:string[]}){
  const [acesso,mostrar]=useState<Acesso>({estado:"carregando"});
  const [vez,tentar]=useState(0);
  const vigia=useRef<ReturnType<typeof vigiarAcesso>>();
  useEffect(()=>{
    const conta=contaPed();
    if(!conta){mostrar({estado:"indisponivel"});return}
    const cliente=iniciar(conta.url,conta.chave);
    const v=vigia.current=vigiarAcesso({auth:cliente.auth,rpc:funcao=>cliente.rpc(funcao)},mostrar);
    return ()=>{vigia.current=undefined;v.encerrar()};
  },[vez]);
  const conferir=useCallback(async()=>await vigia.current?.conferir()??false,[]);
  if(acesso.estado!=="aberto")return <main id="conteudo" tabIndex={-1} className="pn pn-porta" aria-live="polite">
    <h1>{titulos[acesso.estado]}</h1>
    {acesso.estado==="indisponivel"&&<button type="button" className="pn-botao" onClick={()=>{mostrar({estado:"carregando"});tentar(n=>n+1)}}>Tentar novamente</button>}
    <a href="#/">Voltar ao início</a>
  </main>;
  return <Casca rota={rota} dados={acesso.dados} conferir={conferir}/>;
}
