import {localDaConta,compararRetomada} from "./retomada";
import {combinarNotas} from "./notasCopia";
import {useState,useSyncExternalStore} from "react";
import type {SupabaseClient} from "@supabase/supabase-js";
import type {Dados,Questao,Tentativa} from "./tipos";
import {combinarRitmo,descreverRitmo,exportarRitmo,prepararRitmo,unirRitmo,validarRitmo,type RitmoSalvo,type PreviaRitmo} from "./backupRitmo";
import {importar} from "./Backup";
import {aoMudarFlashcards,lerProgresso,unir,unirNoAparelho,validar,exportarFlashcards,type Progresso as Flashcards} from "../flashcards/progresso";
import {confirmarCoincidentes,confirmarHistorico} from "./sincronia";
import {acrescentar,chaveDados,lerDados,vigiarConta} from "./historico";
import {chavesPerfil,exportarPerfil,salvarPerfil,unirPerfil,validarPerfil,type BackupPerfil} from "./backupPerfil";

type Props = {
  cliente:SupabaseClient;
  usuario:string;
  email?:string;
  dados:Dados;
  mapa:Map<string,Questao>;
  salvar:(acao:(d:Dados)=>Dados)=>boolean;
};
type Preferencia = "local"|"conta";
type Remoto = {versao:string; dados:Dados; pessoal:BackupPerfil; flashcards?:Flashcards};
type Consulta = {plano?:PreviaRitmo; ritmo?:RitmoSalvo; vigente:()=>boolean;remoto:Remoto|null; local:Dados; origem:Dados; pessoal:BackupPerfil};
const tabela="ped_progresso";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const vazio:Dados={historico:[],favoritas:[],notas:{}};
class Aviso extends Error {}
const conflito="A cópia da conta mudou. Consulte novamente antes de gravar.";
const mudou="Os dados deste navegador mudaram. Consulte novamente para comparar.";
const invalido="Cópia incompatível com este acervo. Nenhum dado foi substituído.";
const empacotar=({historico,favoritas,notas}:Dados,pessoal?:BackupPerfil,ritmo?:RitmoSalvo,flashcards?:Flashcards)=>({
  aplicativo:"Ped Questões",versao:1,exportadoEm:new Date().toISOString(),historico,favoritas,notas,pessoal,ritmo,flashcards
});
const chave=(t:Tentativa)=>t.id+"/"+t.data;

function lerPessoal(){
  try{return exportarPerfil()}
  catch{throw new Aviso("Não foi possível conferir o perfil e as conquistas deste navegador.")}
}
function checarPessoal(antes:BackupPerfil){
  if(JSON.stringify(lerPessoal())!==JSON.stringify(antes))throw new Aviso(mudou);
}

export function compararPessoal(local:BackupPerfil,conta:BackupPerfil,prioridade:Preferencia) {
  const campos=(["nome","etapa","prova"] as const).filter(k=>
    local.perfil?.[k] && conta.perfil?.[k] && local.perfil[k]!==conta.perfil[k]);
  const avisos=!!(local.conquistas&&conta.conquistas&&local.conquistas.avisos!==conta.conquistas.avisos);
  const unido=prioridade==="local"?unirPerfil(local,conta):unirPerfil(conta,local);
  return {unido,diferencas:campos.length+Number(avisos)};
}

function conferir(bruto:unknown,mapa:Props["mapa"]):Dados {
  try {
    if(!bruto || typeof bruto!=="object" || Object.keys(bruto).some(k=>k!=="retomada"&&!Object.hasOwn(empacotar(vazio),k)))throw Error();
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

export function comparar(local:Dados,conta:Dados,prioridade:Preferencia,ambas=false) {
  const tentativas=new Map(conta.historico.map(t=>[chave(t),t]));
  const divergentes=local.historico.flatMap(t=>{
    const outra=tentativas.get(chave(t));
    return outra && JSON.stringify(t)!==JSON.stringify(outra)?[{local:t,conta:outra}]:[];
  });
  const respostas=divergentes.length;
  const diferentes=Object.keys(local.notas).filter(k=>Object.hasOwn(conta.notas,k)&&local.notas[k]!==conta.notas[k]);
  const [base,preferida]=prioridade==="local"?[conta,local]:[local,conta];
  const unidos:Dados={
    ...acrescentar(base,preferida.historico),
    favoritas:[...new Set([...local.favoritas,...conta.favoritas])],
    notas:{...base.notas,...preferida.notas}
  };
  if(ambas)for(const k of diferentes)unidos.notas[k]=combinarNotas(local.notas[k],conta.notas[k]);
  return {unidos,respostas,divergentes,notas:diferentes.length,diferentes};
}

export async function consultarCopia({cliente,usuario,mapa,dados}:Omit<Props,"salvar">):Promise<Consulta>{
  const vigente=vigiarConta(usuario);
  const local=conferir(empacotar(dados),mapa);
  const pessoal=lerPessoal();
  const {data,error}=await cliente.from(tabela).select("versao,dados").eq("usuario",usuario).maybeSingle();
  if(error)throw new Aviso("Não foi possível consultar a conta. Confira sua sessão e tente novamente.");
  const ritmo=typeof localStorage==="undefined"?undefined:exportarRitmo();
  if(data===null)return {ritmo,vigente,origem:dados,local,pessoal,remoto:null};
  if(typeof data.versao!=="string"||!uuid.test(data.versao))throw new Aviso(invalido);
  const remoto=conferir(data.dados,mapa);
  if(vigente())compararRetomada(usuario,data.dados.retomada);
  try{
    return {ritmo,plano:prepararRitmo(data.dados.ritmo),vigente,origem:dados,local,pessoal,remoto:{versao:data.versao,dados:remoto,pessoal:validarPerfil(data.dados.pessoal),
      flashcards:data.dados.flashcards===undefined?undefined:validar(data.dados.flashcards)}};
  }catch{throw new Aviso(invalido)}
}

export async function gravarCopia({cliente,usuario,mapa,dados}:Omit<Props,"salvar">,anterior:string|null,pessoal=lerPessoal(),ritmo?:RitmoSalvo,daConta?:Flashcards) {
  const vigente=vigiarConta(usuario);
  const versao=crypto.randomUUID();
  const validado=validarPerfil(pessoal);
  const plano=validarRitmo(ritmo);
  // A cópia inteira substitui a anterior: os flashcards da conta entram unidos aos deste aparelho, para nada se perder.
  const flashcards=daConta?unir(daConta,lerProgresso()):typeof localStorage==="undefined"?undefined:exportarFlashcards();
  const retomada=localDaConta(usuario);
  const valores={dados:{...(retomada?{retomada}:{}),...empacotar(conferir(empacotar(dados,validado,plano),mapa),validado,plano,flashcards)},versao};
  const consulta=anterior===null
    ?cliente.from(tabela).insert({usuario,...valores})
    :cliente.from(tabela).update(valores).eq("usuario",usuario).eq("versao",anterior);
  const {data,error}=await consulta.select("versao").maybeSingle();
  if(error?.code==="23505"||(!error && data?.versao!==versao))throw new Aviso(conflito);
  if(error)throw new Aviso("Não foi possível confirmar a gravação na conta. Consulte novamente.");
  if(vigente())confirmarCoincidentes(usuario,valores.dados.historico,lerDados().historico);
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
  if(typeof window!=="undefined")window.dispatchEvent(new Event("ped:confirmacao"));
  eventos.dispatchEvent(new Event("estado"));
}

export const copiaCompletaAtiva=()=>Boolean(desligar);
let desligar: (()=>void)|undefined;
function parar(){
  desligar?.();
  const estavaAtiva=Boolean(desligar);
  desligar=undefined;
  comunicar("");
  if(estavaAtiva)window.dispatchEvent(new Event("ped:conferir-conta"));
}

export function acompanhar(props:Omit<Props,"salvar">,versao:string,pessoal:BackupPerfil={},ritmo?:RitmoSalvo,comPerfil=false,daConta?:Flashcards){
  parar();
  const normalizar=(dados:Dados)=>JSON.stringify(conferir(empacotar(dados),props.mapa));
  let anterior=normalizar(props.dados);
  let ultimo=props.dados;
  let revisao=0;
  let ativo=true;
  let fila=Promise.resolve();
  const salvo="Salvamento automático ativo nesta aba até recarregar ou sair.";
  const pausa=()=>{
    if(!ativo)return;
    parar();
    comunicar("Salvamento pausado. Confira a cópia na conta antes de continuar.");
  };
  function enviar(dados:Dados,perfil:BackupPerfil){
    const alvo=++revisao;
    comunicar("Salvando na conta…");
    fila=fila.then(async()=>{
      if(!ativo)return;
      versao=await gravarCopia({...props,dados},versao,perfil,ritmo,daConta);
      if(ativo && alvo===revisao)comunicar(salvo);
    }).catch(pausa);
  }
  function alterar(e:Event){
    try {
      const {antes,dados}=(e as CustomEvent<{antes:Dados;dados:Dados}>).detail;
      if(normalizar(antes)!==anterior){pausa();return}
      anterior=normalizar(dados);
      ultimo=dados;
      enviar(dados,pessoal);
    }catch{pausa()}
  }
  function alterarPerfil(){
    try{
      const novo=lerPessoal();
      if(JSON.stringify(novo)===JSON.stringify(pessoal))return;
      // Uma perda de armazenamento não deve apagar o álbum já guardado na conta.
      if((pessoal.perfil&&!novo.perfil)||(pessoal.conquistas&&!novo.conquistas)){pausa();return}
      pessoal=unirPerfil(novo,pessoal);
      enviar(ultimo,pessoal);
    }catch{pausa()}
  }
  let esperando:ReturnType<typeof setTimeout>|undefined;
  const pararFlashcards=aoMudarFlashcards(()=>{
    if(esperando)return;
    esperando=setTimeout(()=>{esperando=undefined;if(ativo)enviar(ultimo,pessoal)},4000);
  });
  function outraAba(e:StorageEvent){
    if(e.key===null||e.key===chaveDados||comPerfil&&chavesPerfil.includes(e.key))pausa();
  }
  const {data}=props.cliente.auth.onAuthStateChange((_,s)=>{
    if(ativo&&s?.user.id!==props.usuario)parar();
  });
  let atraso=0;
  const mover=()=>{
    clearTimeout(atraso);
    atraso=window.setTimeout(()=>{if(ativo)enviar(ultimo,pessoal)},500);
  };
  window.addEventListener("ped:retomada",mover);
  window.addEventListener("ped:alteracao",alterar);
  if(comPerfil)window.addEventListener("ped:perfil-alterado",alterarPerfil);
  window.addEventListener("storage",outraAba);
  desligar=()=>{
    ativo=false;
    clearTimeout(esperando);
    clearTimeout(atraso);
    window.removeEventListener("ped:retomada",mover);
    pararFlashcards();
    window.removeEventListener("ped:alteracao",alterar);
    window.removeEventListener("ped:perfil-alterado",alterarPerfil);
    window.removeEventListener("storage",outraAba);
    data.subscription.unsubscribe();
  };
  comunicar(salvo);
}

function resumoPerfil(p:BackupPerfil){
  const perfil=p.perfil;
  return [perfil?[perfil.nome,perfil.etapa,perfil.prova].filter(Boolean).join(" · ")||"Perfil sem nome":"Sem perfil",
    Object.keys(p.conquistas?.ganhas??{}).length+" conquistas"].join(" · ");
}
function contagem(d:Dados,p?:BackupPerfil) {
  return [d.historico.length+" respostas",d.favoritas.length+" favoritas",Object.keys(d.notas).length+" notas",
    ...(p?[p.perfil?"com perfil":"sem perfil",Object.keys(p.conquistas?.ganhas??{}).length+" conquistas"]:[])].join(" · ");
}

export function Nuvem(props:Props) {
  return <Painel key={props.usuario} {...props}/>;
}

function Painel({cliente,usuario,email,dados,mapa,salvar}:Props) {
  const [comPerfil,incluirPerfil]=useState(false);
  const automatico=useSyncExternalStore(ouvir,()=>estado);
  const [incluir,selecionar]=useState(false);
  const [origemPlano,escolherPlano]=useState<Preferencia>();
  const [aceito,aceitar]=useState(false);
  const [ambas,preservar]=useState(true);
  const [previa,mostrar]=useState<Consulta>();
  const [prioridade,preferir]=useState<Preferencia>();
  const [destino,escolher]=useState<Preferencia>();
  const [ocupado,aguardar]=useState(false);
  const [erro,falhar]=useState("");
  const [sucesso,informar]=useState("");
  const comparacao=previa && comparar(previa.local,previa.remoto?.dados??vazio,prioridade??"local",ambas);
  const remoto=previa?.remoto?.pessoal??{};
  const pessoal=previa && (comPerfil?compararPessoal(previa.pessoal,remoto,prioridade??"local"):{unido:remoto,diferencas:0});
  const plano=previa?.plano;
  const previsto=plano?combinarRitmo(plano,origemPlano==="conta"):previa?.ritmo;
  const faltaEscolha=incluir&&plano?.conflito&&!origemPlano;
  const conflitos=!!((!ambas && comparacao?.notas)||comparacao?.respostas||pessoal?.diferencas);
  const mudouLocal=previa && previa.origem!==dados;
  function limpar(){
    incluirPerfil(false);selecionar(false);escolherPlano(undefined);preservar(true);aceitar(false);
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
  function conferirVinculo(vigente:()=>boolean){
    if(!vigente())throw new Aviso("A conta mudou. Consulte a cópia novamente.");
  }
  function consultar(){
    limpar();
    void executar(async()=>{
      conferirVinculo(vigiarConta(usuario));
      const consulta=await consultarCopia({cliente,usuario,dados,mapa});
      conferirVinculo(consulta.vigente);
      mostrar(consulta);
    });
  }
  function confirmar(){
    if(faltaEscolha||!previa||!comparacao||!pessoal||!destino||mudouLocal||ocupado||(conflitos&&!prioridade))return;
    void executar(async()=>{
      conferirVinculo(previa.vigente);
      if(comPerfil)checarPessoal(previa.pessoal);
      if(incluir&&JSON.stringify(exportarRitmo())!==JSON.stringify(previa.ritmo))throw new Aviso(mudou);
      const ritmo=incluir?previsto:plano?.recebido;
      parar();
      const envio={cliente,usuario,mapa,dados:comparacao.unidos};
      const versao=destino==="conta"
        ?await gravarCopia(envio,previa.remoto?.versao??null,pessoal.unido,ritmo,previa.remoto?.flashcards)
        :null;
      conferirVinculo(previa.vigente);
      if(destino==="local"||aceito){
        if(comPerfil)checarPessoal(previa.pessoal);
        const ok=salvar(atual=>{
          if(JSON.stringify(atual)!==JSON.stringify(previa.origem))throw new Aviso(mudou);
          return comparacao.unidos;
        });
        if(!ok)throw new Aviso(versao?"Cópia salva na conta, mas sem espaço neste navegador.":"Não foi possível guardar o histórico neste navegador. Confira o espaço disponível.");
        if(versao&&aceito)confirmarHistorico(usuario,comparacao.unidos.historico);
        if(comPerfil&&!salvarPerfil(pessoal.unido))throw new Aviso("Histórico unido, mas não foi possível salvar o perfil e as conquistas. O salvamento automático está desligado.");
        if(incluir&&plano&&!unirRitmo(plano,origemPlano==="conta"))throw new Aviso("Histórico unido. Não foi possível atualizar o cronograma neste navegador. Confira o plano novamente.");
        if(previa.remoto?.flashcards)unirNoAparelho(previa.remoto.flashcards,"conta");
        if(versao&&aceito)acompanhar(envio,versao,pessoal.unido,ritmo,comPerfil,previa.remoto?.flashcards);
      }
      if(destino==="conta"&&!aceito&&comparacao.respostas)window.dispatchEvent(new Event("ped:conferir-conta"));
      limpar();informar(aceito?"Cópia unida neste navegador e na conta.":destino==="conta"?"Cópia salva na conta. O navegador permaneceu igual.":"Histórico unido neste navegador. A conta permaneceu igual.");
    });
  }
  return <details className="bloco" onToggle={e=>{if(!e.currentTarget.open&&!ocupado)limpar()}}>
    <summary>Progresso na nuvem</summary>
    {automatico && <p role="status">{automatico} <button type="button" className="botao" onClick={parar}>Desativar</button></p>}
    <p>O desempenho e os flashcards sincronizam automaticamente. Você escolhe se quer unir notas e favoritas à conta. Perfil, conquistas e cronograma são opcionais. Evite dados de pacientes nas notas.</p>
    <p>Leituras, filtros e sessões ficam neste aparelho. Se o navegador for compartilhado, confira se o histórico é seu.</p>
    {ocupado && <p role="status">Aguarde…</p>}
    {erro && <p role="alert">{erro}</p>}
    {sucesso && <p role="status">{sucesso}</p>}
    {mudouLocal && <p role="alert">{mudou}</p>}
    {!ocupado && (!previa || mudouLocal) && <button type="button" className="botao" onClick={consultar}>Consultar minha cópia</button>}
    {!ocupado && previa && comparacao && pessoal && !mudouLocal && <>
      <p><strong>Neste navegador</strong> · {contagem(previa.local,previa.pessoal)}</p>
      <p><strong>Na conta</strong> · {previa.remoto?contagem(previa.remoto.dados,previa.remoto.pessoal):"Ainda sem cópia"}</p>
      <p><strong>Após unir</strong> · {contagem(comparacao.unidos,comPerfil?pessoal.unido:undefined)}</p>
      <fieldset disabled={!!destino} style={{minWidth:0,overflowWrap:"anywhere"}}>
        <legend>Perfil e conquistas</legend>
        <p>Neste navegador · {resumoPerfil(previa.pessoal)}</p>
        <p>Na conta · {resumoPerfil(remoto)}</p>
        <label><input type="checkbox" checked={comPerfil} onChange={e=>incluirPerfil(e.target.checked)}/> Incluir perfil e conquistas nesta união</label>
        <p>{comPerfil?"Após unir · "+resumoPerfil(pessoal.unido):"Cada lado mantém seu perfil e suas conquistas. Em aparelho compartilhado, confira a quem pertencem os dados antes de unir."}</p>
      </fieldset>
      {(previa.ritmo||plano)&&<fieldset disabled={!!destino} style={{minWidth:0}}>
        <legend>Ritmo do cronograma</legend>
        <p>Neste navegador · {previa.ritmo?descreverRitmo(previa.ritmo):"Sem plano"}</p>
        <p>Na conta · {plano?descreverRitmo(plano.recebido):"Sem plano"}</p>
        <label><input type="checkbox" checked={incluir} onChange={e=>selecionar(e.target.checked)}/> Incluir o cronograma nesta união</label>
        {incluir&&plano?.conflito&&<div>
          <p>Qual plano tem prioridade nos campos diferentes?</p>
          <label><input type="radio" name="origem-plano" checked={origemPlano==="local"} onChange={()=>escolherPlano("local")}/> Plano do navegador</label>{" "}
          <label><input type="radio" name="origem-plano" checked={origemPlano==="conta"} onChange={()=>escolherPlano("conta")}/> Plano da conta</label>
        </div>}
        {incluir&&!faltaEscolha&&previsto&&<p>Após unir · {descreverRitmo(previsto)}</p>}
        <p>O plano só é transferido nesta operação. Para copiar mudanças futuras, consulte novamente.</p>
      </fieldset>}
      {comparacao.notas>0 && previa.remoto && <fieldset disabled={!!destino} style={{minWidth:0}}>
        <legend>Notas diferentes na mesma questão</legend>
        {comparacao.diferentes.map(id=>{
          const q=mapa.get(id)!;
          return <details key={id}>
            <summary>{q.prova.nome} · Questão {q.numero}</summary>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,15rem),1fr))",gap:"1rem",overflowWrap:"anywhere",whiteSpace:"pre-wrap"}}>
              <div><strong>Neste navegador</strong><p>{previa.local.notas[id]||"Nota vazia"}</p></div>
              <div><strong>Na conta</strong><p>{previa.remoto?.dados.notas[id]||"Nota vazia"}</p></div>
            </div>
          </details>;
        })}
        <label><input type="checkbox" checked={ambas} onChange={e=>preservar(e.target.checked)}/> Guardar os dois textos na mesma nota, primeiro o deste navegador.</label>
      </fieldset>}
      {conflitos && <fieldset disabled={!!destino}>
        <legend>Diferenças em respostas ({comparacao.respostas}), notas a substituir ({ambas?0:comparacao.notas}), perfil e avisos ({pessoal.diferencas})</legend>
        {comparacao.divergentes.map(({local,conta})=>{
          const q=mapa.get(local.id);
          return <details key={chave(local)}>
            <summary>{q?q.prova.nome+" · Questão "+q.numero:local.id} · {new Date(local.data).toLocaleString("pt-BR")}</summary>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,15rem),1fr))",gap:"1rem",overflowWrap:"anywhere"}}>
              {[local,conta].map((t,i)=><div key={i}>
                <strong>{i===0?"Neste navegador":"Na conta"}</strong>
                <p>Resposta {t.resposta} · {t.modo} · {t.segundos} s · {t.confianca==="duvida"?"dúvida":t.confianca??"sem confiança registrada"}</p>
              </div>)}
            </div>
          </details>;
        })}
        <p>A escolha vale para todas as diferenças. As notas marcadas para guardar os dois textos ficam de fora dessa escolha.</p>
        <label><input type="radio" name="preferencia-nuvem" checked={prioridade==="local"} onChange={()=>preferir("local")}/> Manter a do navegador</label>{" "}
        <label><input type="radio" name="preferencia-nuvem" checked={prioridade==="conta"} onChange={()=>preferir("conta")}/> Manter a da conta</label>
      </fieldset>}
      <p>Ao unir, as favoritas e notas excluídas em um aparelho podem reaparecer.</p>
      {email&&<p style={{overflowWrap:"anywhere"}}><strong>{destino==="local"?"Conta de origem":"Conta de destino"}</strong> · {email}</p>}
      {destino==="conta" && <label><input type="checkbox" checked={aceito} onChange={e=>aceitar(e.target.checked)}/> Unir também neste navegador e salvar automaticamente {comPerfil?"respostas, favoritas, notas, perfil e conquistas":"respostas, favoritas e notas"} desta aba até recarregar ou sair.</label>}
      {destino ? <p><button className="botao" type="button" onClick={confirmar}>
        {destino==="conta"?"Confirmar envio para a conta":"Confirmar união no navegador"}
      </button></p> : <p>
        <button type="button" className="botao" disabled={faltaEscolha||conflitos&&!prioridade} onClick={()=>escolher("conta")}>Salvar união na conta</button>{" "}
        {previa.remoto&&<button type="button" className="botao" disabled={faltaEscolha||conflitos&&!prioridade} onClick={()=>escolher("local")}>Trazer para este navegador</button>}
      </p>}
      <button type="button" className="botao" onClick={limpar}>Cancelar</button>
    </>}
  </details>;
}
