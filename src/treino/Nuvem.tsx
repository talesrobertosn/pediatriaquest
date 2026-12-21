import {useState,useSyncExternalStore} from "react";
import type {SupabaseClient} from "@supabase/supabase-js";
import type {Dados,Questao,Tentativa} from "./tipos";
import {importar} from "./Backup";
import {acrescentar} from "./historico";

type Props = {
  cliente:SupabaseClient;
  usuario:string;
  dados:Dados;
  mapa:Map<string,Questao>;
  salvar:(acao:(d:Dados)=>Dados)=>boolean;
};
type Preferencia = "local"|"conta";
type Remoto = {versao:string; dados:Dados};
type Consulta = {remoto:Remoto|null; local:Dados; origem:Dados};
const tabela="ped_progresso";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const vazio:Dados={historico:[],favoritas:[],notas:{}};
class Aviso extends Error {}
const conflito="A cópia da conta mudou. Consulte novamente antes de gravar.";
const mudou="O histórico deste navegador mudou. Consulte novamente para comparar.";
const invalido="Cópia incompatível com este acervo. Nenhum dado foi substituído.";
const empacotar=({historico,favoritas,notas}:Dados)=>({
  aplicativo:"Ped Questões",versao:1,exportadoEm:new Date().toISOString(),historico,favoritas,notas
});
const chave=(t:Tentativa)=>t.id+"/"+t.data;

function conferir(bruto:unknown,mapa:Props["mapa"]):Dados {
  try {
    if(!bruto || typeof bruto!=="object" || Object.keys(bruto).some(k=>!Object.hasOwn(empacotar(vazio),k)))throw Error();
    const texto=JSON.stringify(bruto);
    if(new Blob([texto]).size>8*1024*1024)throw new Aviso("A cópia ultrapassa o limite de 8 MB.");
    const d=importar(texto,mapa);
    const vistos=new Map<string,string>();
    for(const t of d.historico){
      const k=chave(t), valor=JSON.stringify(t);
      if(vistos.has(k)&&vistos.get(k)!==valor)throw Error();
      vistos.set(k,valor);
    }
    return {...acrescentar(vazio,d.historico),notas:d.notas,favoritas:[...new Set(d.favoritas)]};
  } catch(e) {throw e instanceof Aviso?e:new Aviso(invalido)}
}

export function comparar(local:Dados,conta:Dados,prioridade:Preferencia) {
  const tentativas=new Map(conta.historico.map(t=>[chave(t),t]));
  const respostas=local.historico.filter(t=>{
    const outra=tentativas.get(chave(t));
    return outra && JSON.stringify(t)!==JSON.stringify(outra);
  }).length;
  const notas=Object.keys(local.notas).filter(k=>Object.hasOwn(conta.notas,k)&&local.notas[k]!==conta.notas[k]).length;
  const [base,preferida]=prioridade==="local"?[conta,local]:[local,conta];
  const unidos:Dados={
    ...acrescentar(base,preferida.historico),
    favoritas:[...new Set([...local.favoritas,...conta.favoritas])],
    notas:{...base.notas,...preferida.notas}
  };
  return {unidos,respostas,notas};
}

export async function consultarCopia({cliente,usuario,mapa,dados}:Omit<Props,"salvar">):Promise<Consulta>{
  const local=conferir(empacotar(dados),mapa);
  const {data,error}=await cliente.from(tabela).select("versao,dados").eq("usuario",usuario).maybeSingle();
  if(error)throw new Aviso("Não foi possível consultar a conta. Confira sua sessão e tente novamente.");
  if(data===null)return {origem:dados,local,remoto:null};
  if(typeof data.versao!=="string"||!uuid.test(data.versao))throw new Aviso(invalido);
  return {origem:dados,local,remoto:{versao:data.versao,dados:conferir(data.dados,mapa)}};
}

export async function gravarCopia({cliente,usuario,mapa,dados}:Omit<Props,"salvar">,anterior:string|null) {
  const versao=crypto.randomUUID();
  const valores={dados:empacotar(conferir(empacotar(dados),mapa)),versao};
  const consulta=anterior===null
    ?cliente.from(tabela).insert({usuario,...valores})
    :cliente.from(tabela).update(valores).eq("usuario",usuario).eq("versao",anterior);
  const {data,error}=await consulta.select("versao").maybeSingle();
  if(error?.code==="23505"||(!error && data?.versao!==versao))throw new Aviso(conflito);
  if(error)throw new Aviso("Não foi possível confirmar a gravação na conta. Consulte novamente.");
  return versao;
}

const eventos=new EventTarget();
const ouvir=(cb:()=>void)=>{
  eventos.addEventListener("estado",cb);
  return ()=>eventos.removeEventListener("estado",cb);
};
let estado="";
function comunicar(texto:string){
  estado=texto;
  eventos.dispatchEvent(new Event("estado"));
}

let desligar: (()=>void)|undefined;
function parar(){
  desligar?.();
  desligar=undefined;
  comunicar("");
}

export function acompanhar(props:Omit<Props,"salvar">,versao:string){
  parar();
  const normalizar=(dados:Dados)=>JSON.stringify(conferir(empacotar(dados),props.mapa));
  let anterior=normalizar(props.dados);
  let ativo=true;
  let fila=Promise.resolve();
  const salvo="Salvamento automático ativo nesta aba até recarregar ou sair.";
  const pausa=()=>{
    if(!ativo)return;
    parar();
    comunicar("Salvamento pausado. Confira a cópia na conta antes de continuar.");
  };
  function alterar(e:Event){
    const {antes,dados}=(e as CustomEvent<{antes:Dados;dados:Dados}>).detail;
    try {
      if(normalizar(antes)!==anterior){pausa();return}
      anterior=normalizar(dados);
    }catch{pausa();return}
    const alvo=anterior;
    comunicar("Salvando na conta…");
    fila=fila.then(async()=>{
      if(!ativo)return;
      versao=await gravarCopia({...props,dados},versao);
      if(ativo && alvo===anterior)comunicar(salvo);
    }).catch(pausa);
  }
  const {data}=props.cliente.auth.onAuthStateChange((_,s)=>{
    if(ativo&&s?.user.id!==props.usuario)parar();
  });
  window.addEventListener("ped:alteracao",alterar);
  desligar=()=>{
    ativo=false;
    window.removeEventListener("ped:alteracao",alterar);
    data.subscription.unsubscribe();
  };
  comunicar(salvo);
}

function contagem(d:Dados) {
  return [d.historico.length+" respostas",d.favoritas.length+" favoritas",Object.keys(d.notas).length+" notas"].join(" · ");
}

export function Nuvem(props:Props) {
  return <Painel key={props.usuario} {...props}/>;
}

function Painel({cliente,usuario,dados,mapa,salvar}:Props) {
  const automatico=useSyncExternalStore(ouvir,()=>estado);
  const [aceito,aceitar]=useState(false);
  const [previa,mostrar]=useState<Consulta>();
  const [prioridade,preferir]=useState<Preferencia>();
  const [destino,escolher]=useState<Preferencia>();
  const [ocupado,aguardar]=useState(false);
  const [erro,falhar]=useState("");
  const [sucesso,informar]=useState("");
  const comparacao=previa && comparar(previa.local,previa.remoto?.dados??vazio,prioridade??"local");
  const conflitos=!!(comparacao?.notas||comparacao?.respostas);
  const mudouLocal=previa && previa.origem!==dados;
  function limpar(){
    aceitar(false);
    mostrar(undefined);escolher(undefined);preferir(undefined);falhar("");informar("");
  }
  async function executar(acao:()=>Promise<void>){
    aguardar(true);falhar("");informar("");
    try {await acao()}
    catch(e){
      limpar();
      falhar(e instanceof Aviso?e.message:"Não foi possível concluir a operação. Consulte novamente.");
    } finally {aguardar(false)}
  }
  function consultar(){
    limpar();
    void executar(async()=>mostrar(await consultarCopia({cliente,usuario,dados,mapa})));
  }
  function confirmar(){
    if(!previa||!comparacao||!destino||mudouLocal||ocupado||(conflitos&&!prioridade))return;
    void executar(async()=>{
      if(destino==="conta"){
        parar();
        const versao=await gravarCopia({cliente,usuario,mapa,dados:comparacao.unidos},previa.remoto?.versao??null);
        if(aceito){
          const ok=salvar(atual=>{
            if(JSON.stringify(atual)!==JSON.stringify(previa.origem))throw new Aviso(mudou);
            return comparacao.unidos;
          });
          if(!ok)throw new Aviso("Cópia salva na conta, mas sem espaço neste navegador.");
          acompanhar({cliente,usuario,mapa,dados:comparacao.unidos},versao);
        }
      }else{
        parar();
        const ok=salvar(atual=>{
          if(JSON.stringify(atual)!==JSON.stringify(previa.origem))throw new Aviso(mudou);
          return comparacao.unidos;
        });
        if(!ok)throw new Aviso("Não foi possível guardar o histórico neste navegador. Confira o espaço disponível.");
      }
      limpar();informar(aceito?"Cópia unida neste navegador e na conta.":destino==="conta"?"Cópia salva na conta. O navegador permaneceu igual.":"Histórico unido neste navegador. A conta permaneceu igual.");
    });
  }
  return <details className="bloco" onToggle={e=>{if(!e.currentTarget.open&&!ocupado)limpar()}}>
    <summary>Progresso na nuvem</summary>
    {automatico && <p role="status">{automatico} <button type="button" className="botao" onClick={parar}>Desativar</button></p>}
    <p>Compare as respostas, favoritas e notas deste navegador com a sua conta. Só enviamos esses dados se você confirmar. Evite informações pessoais ou de pacientes.</p>
    <p>Leituras, filtros e sessões ficam neste aparelho. Se o navegador for compartilhado, confira se o histórico é seu.</p>
    {ocupado && <p role="status">Aguarde…</p>}
    {erro && <p role="alert">{erro}</p>}
    {sucesso && <p role="status">{sucesso}</p>}
    {mudouLocal && <p role="alert">{mudou}</p>}
    {!ocupado && (!previa || mudouLocal) && <button type="button" className="botao" onClick={consultar}>Consultar minha cópia</button>}
    {!ocupado && previa && comparacao && !mudouLocal && <>
      <p><strong>Neste navegador</strong> · {contagem(previa.local)}</p>
      <p><strong>Na conta</strong> · {previa.remoto?contagem(previa.remoto.dados):"Ainda sem cópia"}</p>
      <p><strong>Após unir</strong> · {contagem(comparacao.unidos)}</p>
      {conflitos && <fieldset disabled={!!destino}>
        <legend>Diferenças em respostas ({comparacao.respostas}) e notas ({comparacao.notas})</legend>
        <p>Escolha qual versão manter quando houver diferenças. A outra versão será substituída no destino.</p>
        <label><input type="radio" name="preferencia-nuvem" checked={prioridade==="local"} onChange={()=>preferir("local")}/> Manter a do navegador</label>{" "}
        <label><input type="radio" name="preferencia-nuvem" checked={prioridade==="conta"} onChange={()=>preferir("conta")}/> Manter a da conta</label>
      </fieldset>}
      <p>Ao unir, as favoritas e notas excluídas em um aparelho podem reaparecer.</p>
      {destino==="conta" && <label><input type="checkbox" checked={aceito} onChange={e=>aceitar(e.target.checked)}/> Unir também neste navegador e salvar automaticamente as próximas respostas, favoritas e notas desta aba até recarregar ou sair.</label>}
      {destino ? <p><button className="botao" type="button" onClick={confirmar}>
        {destino==="conta"?"Confirmar envio para a conta":"Confirmar união no navegador"}
      </button></p> : <p>
        <button type="button" className="botao" disabled={conflitos&&!prioridade} onClick={()=>escolher("conta")}>Salvar união na conta</button>{" "}
        {previa.remoto&&<button type="button" className="botao" disabled={conflitos&&!prioridade} onClick={()=>escolher("local")}>Trazer para este navegador</button>}
      </p>}
      <button type="button" className="botao" onClick={limpar}>Cancelar</button>
    </>}
  </details>;
}
