import {chaveDados,contaDoEstudo,gravar,ler} from "./historico";
import {contaPed} from "./imagens";
import type {MotivoNota} from "./notasComentario";

/**
 * As notas dos comentários guardadas no aparelho e o envio para a conta (do Orto, componentes/AvaliarComentario.tsx).
 * Sem rede, sem servidor ou antes da migração avaliacoes_comentario_ped, a nota fica aqui e segue numa próxima visita.
 */
export type Avaliacao={nota:number;util:boolean;motivo?:MotivoNota;observacao?:string;versao?:string|null;enviada:boolean};
type Todas=Record<string,Avaliacao>;
/** No mesmo espaço do histórico: cada conta deste aparelho tem as suas. */
export const chaveAvaliacoes=()=>chaveDados.replace("ped:estudo:v1","ped:avaliacoes:v1");
export const lerAvaliacoes=():Todas=>{
  const v=ler<unknown>(chaveAvaliacoes(),{});
  return v&&typeof v==="object"&&!Array.isArray(v)?v as Todas:{};
};
export function guardarAvaliacao(id:string,a:Avaliacao){return gravar(chaveAvaliacoes(),{...lerAvaliacoes(),[id]:a})}

type Envio=(id:string,a:Avaliacao)=>Promise<boolean>;
/** A linha que vai para o banco. Nota boa não leva motivo. */
export const linhaDaAvaliacao=(id:string,a:Avaliacao)=>({
  item:id,nota:a.nota,motivo:a.util?null:a.motivo??null,observacao:a.observacao?.trim()||null,versao:a.versao?.slice(0,32)??null
});
let semServidor=false;
const enviarParaConta:Envio=async(id,a)=>{
  const conta=contaPed();
  if(!conta||semServidor||!contaDoEstudo()) return false;
  try{
    const {error}=await (await import("./PainelConta")).iniciar(conta.url,conta.chave).rpc("ped_avaliar_comentario",linhaDaAvaliacao(id,a));
    // A migração ainda não foi aplicada: não insiste nesta visita e a tela não mostra erro.
    if(error?.code==="PGRST202") semServidor=true;
    return !error;
  }catch{return false}
};

/** Guarda primeiro, envia depois. Se a pessoa mudar a nota ou a conta durante o envio, a marca de enviada não vale. */
export async function salvarAvaliacao(id:string,nova:Omit<Avaliacao,"enviada">,enviar:Envio=enviarParaConta){
  const chave=chaveAvaliacoes(),a:Avaliacao={...nova,enviada:false};
  guardarAvaliacao(id,a);
  if(!await enviar(id,a)||chaveAvaliacoes()!==chave) return false;
  if(JSON.stringify(lerAvaliacoes()[id])!==JSON.stringify(a)) return false;
  guardarAvaliacao(id,{...a,enviada:true});
  return true;
}
/** Até dez por visita, uma de cada vez. Para na primeira falha. */
export async function reenviarPendentes(enviar:Envio=enviarParaConta){
  const chave=chaveAvaliacoes();
  for(const [id,a] of Object.entries(lerAvaliacoes()).filter(([,v])=>!v.enviada).slice(0,10)){
    if(chaveAvaliacoes()!==chave) return;
    if(!await enviar(id,a)||chaveAvaliacoes()!==chave) return;
    if(JSON.stringify(lerAvaliacoes()[id])===JSON.stringify(a)) guardarAvaliacao(id,{...a,enviada:true});
  }
}
