import {useEffect,useRef,useState} from "react";
import {ImagePlus} from "lucide-react";
import {Janela} from "../../treino/sessao/Leitura";
import type {FiguraQuestao,Questao} from "../../treino/tipos";
import {legendaValida,limparLegenda,type Destino} from "./formulario";
import {imagemDaTransferencia} from "./imagensQuestao";
import {enviarImagem} from "./servico";
import "./editor.css";

/**
 * Uma imagem por vez: colar, arrastar ou escolher, escrever a legenda com a fonte e dizer onde ela entra.
 * Quem abre decide o que fazer com a figura pronta (o atalho da sessão já salva; o editor só põe no formulário).
 */
export function JanelaImagem({q,destinos,inicial,acao,confirmar,fechar}:{
  q:Questao; destinos:Destino[]; inicial?:string; acao:string;
  confirmar:(destino:string,figura:FiguraQuestao)=>Promise<void>|void; fechar:()=>void;
}){
  const [arquivo,receber]=useState<File>();
  const [previa,mostrar]=useState("");
  const [legenda,escrever]=useState("Fonte: ");
  const [destino,escolher]=useState(destinos.some(d=>d.valor===inicial)?inicial!:destinos[0].valor);
  const [semPaciente,confirmarPaciente]=useState(false);
  const [sobre,arrastar]=useState(false);
  const [ocupado,aguardar]=useState(false);
  const [erro,falhar]=useState("");
  const seletor=useRef<HTMLInputElement>(null);
  useEffect(()=>{
    if(!arquivo) return;
    const url=URL.createObjectURL(arquivo);
    mostrar(url);
    return ()=>URL.revokeObjectURL(url);
  },[arquivo]);
  function pegar(f?:File){
    if(!f){falhar("Não achei uma imagem aqui. Copie a própria imagem, e não o link dela, e cole de novo.");return}
    falhar("");confirmarPaciente(false);receber(f);
  }
  // Ctrl+V vale na janela inteira; texto colado na legenda segue normal.
  useEffect(()=>{
    const colar=(e:ClipboardEvent)=>{
      const f=imagemDaTransferencia(e.clipboardData);
      if(!f&&(e.target as Element|null)?.closest?.("textarea,input,select")) return;
      e.preventDefault();
      pegar(f);
    };
    document.addEventListener("paste",colar);
    return ()=>document.removeEventListener("paste",colar);
  },[]);
  const pronta=!!arquivo&&legendaValida(legenda)&&semPaciente&&!ocupado;
  async function concluir(){
    if(!pronta) return;
    aguardar(true);falhar("");
    try{
      await confirmar(destino,await enviarImagem(arquivo,q,limparLegenda(legenda)));
      fechar();
    }catch(e){
      falhar(e instanceof Error?e.message:"Não deu para concluir. Tente de novo.");
      aguardar(false);
    }
  }
  return <Janela titulo="Adicionar imagem" fechar={()=>{if(!ocupado) fechar()}}>
    <form className="eq-imagem" onSubmit={e=>{e.preventDefault();void concluir()}} aria-busy={ocupado}
      onKeyDown={e=>{if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();void concluir()}}}>
      <p>{q.prova.nome} · Questão {q.numero}</p>
      <button type="button" className="eq-zona" data-sobre={sobre} disabled={ocupado} onClick={()=>seletor.current?.click()}
        onDragOver={e=>{e.preventDefault();arrastar(true)}} onDragLeave={()=>arrastar(false)}
        onDrop={e=>{e.preventDefault();arrastar(false);pegar(imagemDaTransferencia(e.dataTransfer))}}>
        {arquivo?<img src={previa} alt="Prévia da imagem escolhida" data-dimensoes="reserva" width={800} height={600} decoding="async" loading="lazy"/>:<ImagePlus aria-hidden="true"/>}
        <span>{sobre?"Solte aqui":arquivo?"Trocar a imagem":"Cole com Ctrl+V, arraste ou toque para escolher"}</span>
      </button>
      <input ref={seletor} type="file" accept="image/*" hidden onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f) pegar(f)}}/>
      <label>Legenda
        <textarea rows={3} value={legenda} disabled={ocupado} onChange={e=>escrever(e.target.value)} aria-describedby="eq-dica-legenda"/>
      </label>
      <small id="eq-dica-legenda">Comece por "Fonte:", com livro, edição, capítulo, figura e página. Depois, o que olhar na imagem.{destino==="questao"&&" Na questão, a legenda aparece antes da resposta: não conte o diagnóstico."}</small>
      <label>Onde entra
        <select value={destino} disabled={ocupado} onChange={e=>escolher(e.target.value)}>{destinos.map(d=><option key={d.valor} value={d.valor}>{d.rotulo}</option>)}</select>
      </label>
      {destinos.length===1&&<small>Esta questão ainda não tem comentário, então a imagem só pode entrar na própria questão.</small>}
      <label className="eq-marcar"><input type="checkbox" checked={semPaciente} disabled={ocupado} onChange={e=>confirmarPaciente(e.target.checked)}/> Conferi: a imagem não mostra rosto nem nome, data ou outro dado de paciente.</label>
      <p role="alert">{erro}</p>
      <div className="ped-linha">
        <button type="button" disabled={ocupado} onClick={fechar}>Cancelar</button>
        <button type="submit" className="ped-principal" disabled={!pronta}>{ocupado?"Enviando…":acao}</button>
      </div>
    </form>
  </Janela>;
}
