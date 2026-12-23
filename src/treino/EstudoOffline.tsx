import {useEffect,useRef,useState} from "react";
import {auditarPacote,consultarPacote,instalado,instalar,removerPacote,tamanho,type Instalado,type Pacote} from "./pacote";

const mb=(bytes:number)=>bytes<100000?Math.ceil(bytes/1000)+" kB":(bytes/1e6).toLocaleString("pt-BR",{maximumFractionDigits:1})+" MB";

export function EstudoOffline(){
  const [local,guardar]=useState<Instalado|null>(null);
  const [oferta,definir]=useState<Pacote>();
  const [reparo,reparar]=useState(false);
  const [mensagem,avisar]=useState("");
  const [ocupado,esperar]=useState(false);
  const [baixados,contar]=useState(0);
  const pedido=useRef<AbortController>();
  useEffect(()=>()=>pedido.current?.abort(),[]);
  if(!import.meta.env.PROD||!("serviceWorker" in navigator)||!("caches" in window))return null;
  async function conferir(){
    if(ocupado)return;
    esperar(true);avisar("");definir(undefined);reparar(false);
    try{
      const atual=await instalado();
      guardar(atual);
      const nova=navigator.onLine?await consultarPacote().catch(()=>undefined):undefined;
      definir(nova);
      const rede=nova?"":"Conecte-se para verificar a versão disponível.";
      if(!atual||nova&&nova.versao!==atual.versao){avisar(rede);return}
      const resultado=await auditarPacote(atual,nova);
      if(!resultado){avisar("Conecte-se para conferir os arquivos desta versão.");return}
      const {falhas,bytes,ativo}=resultado;
      reparar(!!falhas||!ativo);
      const resumo=falhas?(falhas===1?"1 arquivo precisa":falhas+" arquivos precisam")+" de reparo ("+mb(bytes)+").":
        ativo?"Todos os arquivos foram conferidos.":"O acesso offline precisa ser reativado.";
      avisar([resumo,rede].filter(Boolean).join(" "));
    }catch{avisar("Não foi possível conferir o pacote. Verifique o armazenamento e tente novamente.")}
    finally{esperar(false)}
  }
  async function baixar(){
    if(!oferta||ocupado)return;
    const controle=new AbortController();
    pedido.current=controle;
    contar(0);esperar(true);avisar("");
    try{
      guardar(await instalar(oferta,contar,controle.signal));
      reparar(false);
      avisar("Pacote pronto. Salve a página Treinar nos favoritos do navegador para abrir sem rede.");
    }catch{
      avisar(controle.signal.aborted?"Download cancelado.":"Download incompleto. Confira o espaço e a conexão antes de tentar de novo.");
    }finally{pedido.current=undefined;esperar(false)}
  }
  async function remover(){
    if(ocupado)return;
    esperar(true);
    try{
      await removerPacote();
      guardar(null);reparar(false);avisar("Pacote removido. Seu histórico foi mantido.");
    }catch{avisar("Não foi possível confirmar a remoção. Confira o armazenamento do navegador.")}
    finally{esperar(false)}
  }
  return <details className="bloco" onToggle={e=>{if(e.currentTarget.open)void conferir()}}>
    <summary>Estudar sem internet</summary>
    <p>Baixe questões, figuras, comentários, resumos, baralhos publicados e os casos disponíveis do Manual de exantemas e do Investiga neste navegador. Deixe esta página aberta até terminar.</p>
    <p>Você precisa de conexão para entrar, sincronizar, acessar o blog, abrir links externos e receber atualizações. O navegador pode liberar esse espaço. Confira o pacote antes de ficar sem rede.</p>
    {local&&<p>Pacote instalado · {mb(local.bytes)} · versão {local.versao}</p>}
    {oferta&&oferta.versao!==local?.versao&&<p>Disponível · {mb(tamanho(oferta))} · versão {oferta.versao}{local&&". Só vamos baixar arquivos novos ou alterados e repor os que faltam."}</p>}
    {oferta&&!ocupado&&!reparo&&oferta.versao===local?.versao&&<p>Você tem a versão mais recente.</p>}
    {local&&<p>Sem conexão, os textos e gabaritos são os da versão baixada. Atualize o pacote depois de uma revisão.</p>}
    {ocupado&&pedido.current&&oferta?<div>
      <progress value={baixados} max={oferta.arquivos.length} aria-label="Arquivos baixados"/> {baixados} de {oferta.arquivos.length}
      <button className="botao" onClick={()=>pedido.current?.abort()}>Cancelar download</button>
    </div>:ocupado?<p role="status">Conferindo pacote…</p>:<>
      {oferta&&(reparo||oferta.versao!==local?.versao)?<button className="botao" onClick={baixar}>{reparo?"Reparar pacote":local?"Atualizar pacote":"Baixar pacote"}</button>:
        <button className="botao" onClick={conferir}>Verificar versão</button>}
      {local&&<> <button className="botao" onClick={remover}>Remover pacote deste navegador</button></>}
    </>}
    <p role="status">{mensagem}</p>
  </details>;
}
