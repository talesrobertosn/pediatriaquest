import {contaPed} from "./imagens";
import {contaDoEstudo} from "./historico";
import {contaAtiva,metaDaConta} from "./situacaoConta";

/**
 * Avisos que só aparecem uma vez (do Orto, src/conta/avisosVistos.ts). O "já vi" fica no navegador e também na conta
 * (user_metadata.avisos_vistos): vale em qualquer aparelho e depois de limpar os dados do navegador.
 */
const lista=(v:unknown)=>Array.isArray(v)?v.map(String):[];
export const avisoVistoNaConta=(aviso:string)=>contaAtiva()&&lista(metaDaConta().avisos_vistos).includes(aviso);

// Os "já vi" desta visita vão juntos e em fila: cada gravação troca a lista inteira, e uma não pode apagar a outra.
const marcados=new Map<string,Set<string>>();
let fila:Promise<unknown>=Promise.resolve();

/** Sem esperar: se falhar, o "já vi" deste navegador continua valendo. */
export function marcarAvisoNaConta(aviso:string){
  const conta=contaPed(),usuario=contaDoEstudo();
  if(!conta||!usuario||!contaAtiva()||avisoVistoNaConta(aviso)) return;
  const meus=marcados.get(usuario)??new Set<string>();
  if(meus.has(aviso)) return;
  marcados.set(usuario,meus.add(aviso));
  fila=fila.then(async()=>{
    const {auth}=(await import("./PainelConta")).iniciar(conta.url,conta.chave);
    const {data}=await auth.getUser();
    if(data.user?.id!==usuario) return;
    await auth.updateUser({data:{avisos_vistos:[...new Set([...lista(data.user.user_metadata?.avisos_vistos),...meus])]}});
  }).catch(()=>undefined);
}
