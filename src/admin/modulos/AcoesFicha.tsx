import {useMemo,useRef,useState,type FormEvent,type ReactNode} from "react";
import {ChevronDown} from "lucide-react";
import {conferirTexto} from "../../../supabase/functions/_shared/cartas";
import {cartaPessoal} from "../../../supabase/functions/_shared/carta-pessoal";
import {reais} from "../dados/dinheiro";
import {nomeDaAcao,type FichaDaConta} from "../dados/ficha";
import {andar,data,dataHora,diaDe} from "../dados/tempo";
import {usarAcoes,type Resposta} from "../dados/usarFonte";
import {Faixa,Selo,Vazio} from "../ui/kit";
import {Janela,Motivo} from "./Reembolso";

/** Uma ação por linha. Abre o próprio formulário, diz o que muda e mostra a resposta do servidor. */
function Acao({titulo,nota,botao,perigo,desligada,campos,fazer,feito}:{titulo:string;nota:ReactNode;botao:string;perigo?:boolean;desligada?:boolean;campos?:ReactNode;fazer:()=>Promise<Resposta>;feito:()=>void}){
  const [ocupada,ocupar]=useState(false),[resposta,mostrar]=useState<Resposta|null>(null);
  async function enviar(e:FormEvent){
    e.preventDefault();
    if(ocupada)return;
    ocupar(true);mostrar(null);
    const r=await fazer();
    ocupar(false);mostrar(r);
    if(r.certo)feito();
  }
  return <details className="gx-acao"><summary><span><b>{titulo}</b><small>{nota}</small></span><ChevronDown size={18} aria-hidden="true"/></summary>
    <form onSubmit={enviar}>{campos}
      {resposta&&(resposta.certo?<p className="gx-certo" role="status">Pronto. O registro está no fim desta parte.</p>:<Faixa tom="erro">{resposta.recado}</Faixa>)}
      <button className={"pn-botao"+(perigo?" gx-perigo":"")} disabled={ocupada||desligada}>{ocupada?"Gravando…":botao}</button></form></details>;
}
const prazos=[["7","7 dias"],["30","30 dias"],["90","3 meses"],["180","6 meses"],["365","1 ano"]] as const;
function Cortesia({f,feito}:{f:FichaDaConta;feito:()=>void}){
  const acoes=usarAcoes(),hoje=diaDe(Date.now()),tem=f.especial?.tipo==="cortesia"&&f.especial.vale,base=tem&&f.especial?.ate?diaDe(f.especial.ate):hoje;
  const [ate,escolher]=useState(andar(base,30)),[sem,semPrazo]=useState(false),[motivo,escrever]=useState("");
  return <Acao titulo={tem?"Prorrogar a cortesia":"Dar acesso de cortesia"} nota={tem?(f.especial?.ate?"Vale até "+data(f.especial.ate):"Hoje vale sem prazo"):"Tudo liberado, sem cobrança, até o dia escolhido"} botao={sem?"Liberar sem prazo":"Liberar até "+data(ate+"T12:00:00Z")} desligada={motivo.trim().length<3}
    fazer={()=>acoes.naConta(f.conta.id,"cortesia",{motivo:motivo.trim(),...(sem?{sem_prazo:true}:{ate})})} feito={()=>{escrever("");feito()}} campos={<>
      <div className="pn-escolha" role="group" aria-label="Prazo">{prazos.map(([n,nome])=><button key={n} type="button" aria-pressed={!sem&&ate===andar(base,Number(n))} onClick={()=>{semPrazo(false);escolher(andar(base,Number(n)))}}>{tem?"mais ":""}{nome}</button>)}
        <button type="button" aria-pressed={sem} onClick={()=>semPrazo(!sem)}>Sem prazo</button></div>
      {!sem&&<label className="pn-campo">Vale até o fim do dia<input type="date" value={ate} min={andar(hoje,1)} max={andar(hoje,1830)} required onChange={e=>e.target.value&&escolher(e.target.value)}/></label>}
      <Motivo valor={motivo} mudar={escrever}/></>}/>;
}
function Simples({f,feito,acao,titulo,nota,botao,perigo,obrigatorio,semMotivo}:{f:FichaDaConta;feito:()=>void;acao:string;titulo:string;nota:string;botao:string;perigo?:boolean;obrigatorio?:boolean;semMotivo?:boolean}){
  const acoes=usarAcoes(),[motivo,escrever]=useState("");
  const fazer=()=>acao==="encerrar"?acoes.servidor({acao,conta:f.conta.id,motivo:motivo.trim()}):acoes.naConta(f.conta.id,acao,{motivo:motivo.trim()});
  return <Acao titulo={titulo} nota={nota} botao={botao} perigo={perigo} desligada={obrigatorio&&motivo.trim().length<3} fazer={fazer} feito={()=>{escrever("");feito()}}
    campos={!semMotivo&&<Motivo valor={motivo} mudar={escrever} rotulo={obrigatorio?"Motivo":"Motivo, se quiser"}/>}/>;
}
export function Acoes({f,feito}:{f:FichaDaConta;feito:()=>void}){
  const pagante=!!f.assinatura,comum={f,feito};
  return <div className="gx-acoes">
    {f.especial?.tipo!=="teste"&&<Cortesia key={String(f.especial?.ate)} f={f} feito={feito}/>}
    {f.especial?.tipo==="cortesia"&&<Simples {...comum} acao="retirar_cortesia" titulo="Retirar a cortesia" nota={pagante?"O plano pago continua valendo":"A conta volta ao acesso gratuito agora"} botao="Retirar a cortesia" perigo obrigatorio/>}
    {f.assinatura?.meio==="cartao"&&f.assinatura.renova&&<Simples {...comum} acao="encerrar" titulo="Encerrar a renovação" nota={"O acesso continua até "+data(f.assinatura.ate)+" e o cartão não é mais cobrado"} botao="Encerrar a renovação" perigo obrigatorio/>}
    <Observar f={f} feito={feito}/>
    {!f.conta.equipe&&<Simples {...comum} acao="desconectar" titulo="Desconectar dos aparelhos" nota="Todos os acessos abertos caem e a pessoa entra de novo com a senha ou o Google" botao="Desconectar agora" perigo/>}
    {f.ranking.oculto?<Simples {...comum} acao="mostrar_ranking" titulo="Devolver ao ranking" nota="Hoje esta conta não aparece na lista" botao="Devolver ao ranking" semMotivo/>
      :<Simples {...comum} acao="ocultar_ranking" titulo="Tirar do ranking" nota={f.ranking.apelido?"Aparece como "+f.ranking.apelido:"Para apelido impróprio ou pontos que não são de estudo"} botao="Tirar do ranking" perigo obrigatorio/>}
    {f.especial?.tipo==="teste"?<Simples {...comum} acao="retirar_teste" titulo="Deixar de ser conta de teste" nota="Volta a contar como uma pessoa comum" botao="Tirar a marca de teste" semMotivo/>
      :!f.especial?.vale&&<Simples {...comum} acao="teste" titulo="Marcar como conta de teste" nota="Sai dos números, da receita e do ranking. Continua usando o site com os limites do gratuito" botao="Marcar como teste"/>}
  </div>;
}
function Observar({f,feito}:{f:FichaDaConta;feito:()=>void}){
  const acoes=usarAcoes(),[texto,escrever]=useState("");
  return <Acao titulo="Anotar uma observação" nota="Só a equipe lê. Não escreva dados de saúde nem documentos" botao="Guardar a observação" desligada={texto.trim().length<2} fazer={()=>acoes.naConta(f.conta.id,"observacao",{texto:texto.trim()})} feito={()=>{escrever("");feito()}}
    campos={<label className="pn-campo">Observação<textarea rows={3} maxLength={2000} value={texto} onChange={e=>escrever(e.target.value)}/></label>}/>;
}

/** Quem fez o quê nesta conta. */
export function Registros({f}:{f:FichaDaConta}){
  if(!f.registros.length)return <Vazio titulo="Nenhuma ação da equipe nesta conta"/>;
  return <ol className="gx-registros">{f.registros.map(r=>{
    const d=r.detalhe,partes=[typeof d.texto==="string"&&d.texto,typeof d.assunto==="string"&&d.assunto,typeof d.centavos==="number"&&reais(d.centavos),r.acao==="cortesia"&&(typeof d.ate==="string"?"até "+data(d.ate):"sem prazo"),typeof d.acessos==="number"&&d.acessos+(d.acessos===1?" acesso encerrado":" acessos encerrados"),typeof d.motivo==="string"&&d.motivo].filter(Boolean);
    return <li key={r.id}><b>{nomeDaAcao(r)}{r.situacao!=="feito"&&<Selo tom={r.situacao==="falhou"?"erro":"aviso"}>{r.situacao==="falhou"?"Não concluída":"Sem confirmação"}</Selo>}</b>{partes.length>0&&<p>{partes.join(". ")}</p>}<small>{dataHora(r.quando)}{r.autor&&", por "+r.autor}</small></li>})}</ol>;
}

/** A carta escrita para uma pessoa só, com a prévia igual à que ela recebe. */
export function Carta({f,feito}:{f:FichaDaConta;feito:()=>void}){
  const acoes=usarAcoes(),[assunto,titular]=useState(""),[corpo,escrever]=useState(""),[passo,ir]=useState<"escrever"|"conferir"|"enviada">("escrever"),[ocupada,ocupar]=useState(false),[erro,avisar]=useState("");
  // O mesmo número acompanha as novas tentativas: a pessoa nunca recebe duas vezes a mesma carta.
  const envio=useRef(""),problema=conferirTexto({assunto,corpo}),previa=useMemo(()=>cartaPessoal(f.conta.nome,{assunto:assunto.trim()||"Sem assunto",corpo:corpo.trim()||"O texto aparece aqui."}),[assunto,corpo,f.conta.nome]);
  if(!f.conta.email||!f.conta.confirmado)return <Faixa>Esta conta não tem e-mail confirmado, então não dá para escrever por aqui.</Faixa>;
  async function enviar(){
    envio.current||=crypto.randomUUID();
    ocupar(true);avisar("");
    const r=await acoes.servidor({acao:"escrever",conta:f.conta.id,assunto:assunto.trim(),corpo:corpo.trim(),envio:envio.current});
    ocupar(false);
    if(r.certo){ir("enviada");titular("");escrever("");envio.current=""}else{avisar(r.recado);ir("escrever")}
    feito();
  }
  const mudar=(fn:(v:string)=>void)=>(v:string)=>{fn(v);envio.current="";if(passo==="enviada")ir("escrever")};
  return <div className="gx-carta">
    {passo==="enviada"&&<p className="gx-certo" role="status">Carta enviada para {f.conta.email}. A resposta chega na caixa da equipe.</p>}
    <label className="pn-campo">Assunto<input value={assunto} maxLength={120} onChange={e=>mudar(titular)(e.target.value)}/></label>
    <label className="pn-campo">Texto<textarea rows={8} maxLength={6000} value={corpo} onChange={e=>mudar(escrever)(e.target.value)} placeholder="Escreva os parágrafos separados por uma linha em branco. A saudação e a assinatura entram sozinhas."/></label>
    <details className="pn-dados"><summary>Ver a prévia</summary><iframe className="pn-carta" title="Prévia da carta" sandbox="" srcDoc={previa.html}/></details>
    {erro&&<Faixa tom="erro">{erro}</Faixa>}
    <div className="pn-acoes"><button type="button" className="pn-botao" disabled={!!problema||ocupada} onClick={()=>ir("conferir")}>Conferir e enviar</button>{problema&&(assunto||corpo)&&<small className="pn-mudo">{problema}</small>}</div>
    {passo==="conferir"&&<Janela titulo="Enviar esta carta?" fechar={()=>ir("escrever")} ocupada={ocupada}><p>Para {f.conta.nome||"a pessoa"}, em {f.conta.email}.</p>
      <iframe className="pn-carta" title="Carta que será enviada" sandbox="" srcDoc={previa.html}/>
      <div className="pn-acoes"><button type="button" className="pn-botao contorno" autoFocus disabled={ocupada} onClick={()=>ir("escrever")}>Voltar</button><button type="button" className="pn-botao" disabled={ocupada} onClick={()=>void enviar()}>{ocupada?"Enviando…":"Enviar a carta"}</button></div></Janela>}
  </div>;
}
