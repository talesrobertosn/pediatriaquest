import {Retrato} from "../componentes/Retrato";
import {useEffect,useRef,useState,type DragEvent,type FormEvent,type ReactNode} from "react";
import {ArrowRight,BadgeCheck,Check,Copy,FileText,ImagePlus,KeyRound,Mail,Send,ShieldAlert,TriangleAlert,UserRound,X} from "lucide-react";
import gigi from "../arte/turma/aceno-gigi.webp";
import festa from "../arte/turma/festa-gigi.webp";
import {lerConsulta} from "../rota";
import {usarNome} from "../treino/nome";
import {usarSituacao} from "../treino/situacaoConta";
import {AVISOS_IMAGEM,emailValido,FALHAS,MAX_IMAGENS,MEIOS_SUPORTE,motivo,motivoInicial,MOTIVOS,PLANOS_SUPORTE,TEXTO_EXCLUSAO,type IdMotivo} from "./suporte";
import {contextoDoAparelho,enviarSuporte,prepararImagem,type Imagem} from "./envio";
import "./contato.css";

const ICONES={pagar:TriangleAlert,assinatura:BadgeCheck,acesso:KeyRound,questao:FileText,dados:UserRound,outro:Mail};
type Estado={fase:"editando"|"enviando"}|{fase:"enviado";para:string}|{fase:"falhou";codigo:string};

/**
 * Suporte (#/contato), do Orto Questões (src/paginas/Contato.tsx): motivo, mensagem e envio. A mensagem vai pela função
 * "suporte" para a caixa da equipe, com "responder para" no e-mail de quem escreveu. Se falhar, o texto fica na tela.
 */
export default function Contato(){
  const nome=usarNome(),comConta=usarSituacao()==="ativa";
  const [consulta]=useState(lerConsulta);
  const exclusao=consulta.get("assunto")==="exclusao-conta";
  const [tipo,mudarTipo]=useState<IdMotivo>(()=>motivoInicial(consulta));
  const [mensagem,escrever]=useState(exclusao?TEXTO_EXCLUSAO:"");
  const [plano,dizerPlano]=useState(""),[meio,dizerMeio]=useState("");
  const [questao,dizerQuestao]=useState(consulta.get("questao")??"");
  const [email,digitar]=useState(""),[saiuDoEmail,sair]=useState(false);
  const [isca,morder]=useState("");
  const [estado,mudar]=useState<Estado>({fase:"editando"});
  const [aviso,avisar]=useState(""),[avisoImagem,avisarImagem]=useState(""),[copiado,copiar]=useState(false);
  const [imagens,guardar]=useState<Imagem[]>([]);
  const [contexto]=useState(contextoDoAparelho);
  const campoMensagem=useRef<HTMLTextAreaElement>(null),campoEmail=useRef<HTMLInputElement>(null),fim=useRef<HTMLHeadingElement>(null);
  const dados=motivo(tipo),enviando=estado.fase==="enviando";
  // Com a conta aberta, a resposta vai para o e-mail dela quando o campo fica vazio.
  const emailErrado=email.trim()?!emailValido(email):!comConta;

  async function anexar(arquivos:File[]){
    const vagas=MAX_IMAGENS-imagens.length,lista=arquivos.filter(a=>a.size>0);
    if(!lista.length) return;
    avisarImagem(lista.length>vagas?AVISOS_IMAGEM.anexos_demais:"");
    for(const arquivo of lista.slice(0,vagas)){
      try{
        const nova=await prepararImagem(arquivo);
        guardar(atuais=>atuais.length<MAX_IMAGENS?[...atuais,nova]:atuais);
      }catch(e){avisarImagem(AVISOS_IMAGEM[e instanceof Error?e.message:""]??AVISOS_IMAGEM.nao_abriu)}
    }
  }
  // Colar em qualquer lugar da página anexa a imagem; texto colado segue normal.
  const anexarAgora=useRef(anexar);anexarAgora.current=anexar;
  useEffect(()=>{
    if(estado.fase!=="editando"&&estado.fase!=="falhou") return;
    const colar=(e:ClipboardEvent)=>{
      const arquivos=[...(e.clipboardData?.files??[])].filter(a=>a.type.startsWith("image/"));
      if(!arquivos.length) return;
      if(!e.clipboardData?.types.includes("text/plain")) e.preventDefault();
      void anexarAgora.current(arquivos);
    };
    window.addEventListener("paste",colar);
    return ()=>window.removeEventListener("paste",colar);
  },[estado.fase]);
  useEffect(()=>{if(estado.fase==="enviado"){window.scrollTo(0,0);fim.current?.focus({preventScroll:true})}},[estado.fase]);

  async function enviar(e:FormEvent){
    e.preventDefault();
    if(enviando) return;
    const texto=mensagem.trim();
    if(texto.length<10){avisar("Conte em poucas palavras o que aconteceu antes de enviar.");campoMensagem.current?.focus();return}
    if(emailErrado){sair(true);avisar("Coloque um e-mail para a resposta chegar até você.");campoEmail.current?.focus();return}
    avisar("");mudar({fase:"enviando"});
    try{
      await enviarSuporte({motivo:tipo,mensagem:texto,email:email.trim(),site:isca,contexto,exclusao:exclusao&&tipo==="dados",
        campos:dados.pagamento?{Plano:plano,Pagamento:meio}:{},...(tipo==="questao"?{questao:questao.trim()}:{}),
        imagens:imagens.map(({nome,tipo,base64})=>({nome,tipo,base64}))});
      mudar({fase:"enviado",para:email.trim()});
    }catch(erro){
      const codigo=erro instanceof Error?erro.message:"";
      // Imagem recusada: volta para a edição com o aviso ao lado dela.
      if(codigo.startsWith("anexo")){mudar({fase:"editando"});avisarImagem(AVISOS_IMAGEM[codigo]??AVISOS_IMAGEM.anexo_invalido)}
      else mudar({fase:"falhou",codigo});
    }
  }
  const outra=()=>{mudarTipo("outro");escrever("");dizerPlano("");dizerMeio("");dizerQuestao("");guardar([]);avisarImagem("");copiar(false);mudar({fase:"editando"})};

  return <article className="sp">
    <header className="sp-heroi">
      <div>
        <p className="sp-selo">Suporte</p>
        <h1>{nome?nome+", como podemos ajudar?":"Como podemos ajudar?"}</h1>
        <p>Escolha o motivo, escreva e envie. A mensagem chega direto na equipe, e a resposta vem no seu <span style={{whiteSpace:"nowrap"}}>e-mail</span>.</p>
      </div>
      <Retrato cena={estado.fase==="enviado"?"alegria":"boasVindas"} src={estado.fase==="enviado"?festa:gigi} alt="" width={180} height={180} decoding="async" {...{fetchpriority:"high"}} draggable={false}/>
    </header>

    {estado.fase==="enviado"?<section className="sp-cartao sp-sucesso" aria-labelledby="sp-enviada">
      <h2 id="sp-enviada" ref={fim} tabIndex={-1}><Check size={24} aria-hidden="true"/> Mensagem enviada{nome?", "+nome:""}.</h2>
      <p>A resposta vai para {estado.para?<strong>{estado.para}</strong>:"o e-mail da sua conta"}. Se ela não aparecer na caixa de entrada, olhe também em Promoções ou Spam.</p>
      <div className="sp-acoes"><a className="botao principal" href="#/treinar">Voltar a estudar</a><button type="button" className="botao" onClick={outra}>Escrever outra mensagem</button></div>
    </section>:<form className="sp-form" onSubmit={e=>void enviar(e)} noValidate>
      <Passo n={1} id="sp-motivo" titulo="Qual é o motivo?" texto="Escolha o mais perto do que aconteceu.">
        <div className="sp-motivos" role="group" aria-labelledby="sp-motivo">{MOTIVOS.map(m=>{
          const Icone=ICONES[m.id];
          return <button type="button" key={m.id} className="sp-motivo" aria-pressed={tipo===m.id} disabled={enviando} onClick={()=>{mudarTipo(m.id);avisar("")}}>
            <Icone size={20} aria-hidden="true"/><span><strong>{m.titulo}</strong><small>{m.descricao}</small></span></button>;
        })}</div>
      </Passo>

      <Passo n={2} id="sp-conte" titulo="Conte o que aconteceu" texto="Do seu jeito, em poucas linhas. Não mande senha, código, número de cartão nem dado de paciente.">
        {dados.pagamento&&<div className="sp-toques">
          <Escolha rotulo="Qual plano?" opcoes={PLANOS_SUPORTE} valor={plano} mudar={dizerPlano} parado={enviando}/>
          <Escolha rotulo="Pix ou cartão?" opcoes={MEIOS_SUPORTE} valor={meio} mudar={dizerMeio} parado={enviando}/>
        </div>}
        {tipo==="questao"&&<label className="sp-campo sp-campo--curto"><span>Qual questão?</span>
          <input autoComplete="off" maxLength={80} placeholder="Ex.: TEP 2019, questão 12" value={questao} disabled={enviando} onChange={e=>dizerQuestao(e.target.value)}/></label>}
        <div className="sp-escrever">
          <label className="sp-campo"><span>Sua mensagem</span>
            <textarea ref={campoMensagem} rows={6} maxLength={6000} placeholder={dados.exemplo} value={mensagem} disabled={enviando} aria-describedby="sp-dicas" onChange={e=>{escrever(e.target.value);avisar("")}}/></label>
          <aside className="sp-dicas" id="sp-dicas"><p>Ajuda contar:</p><ul>{dados.dicas.map(d=><li key={d}><Check size={14} aria-hidden="true"/> {d}</li>)}</ul></aside>
        </div>
        <Imagens imagens={imagens} aviso={avisoImagem} parado={enviando} anexar={a=>void anexar(a)} tirar={id=>{guardar(l=>l.filter(i=>i.id!==id));avisarImagem("")}}/>
        <label className="sp-campo sp-campo--curto"><span>Para onde vai a resposta?</span>
          <input ref={campoEmail} type="email" inputMode="email" autoComplete="email" maxLength={200} placeholder={comConta?"O e-mail da sua conta":"seu@email.com"} value={email} disabled={enviando}
            aria-invalid={saiuDoEmail&&emailErrado} aria-describedby="sp-email-ajuda" onBlur={()=>{if(email.trim()) sair(true)}} onChange={e=>digitar(e.target.value)}/>
          <small id="sp-email-ajuda" className={saiuDoEmail&&emailErrado?"sp-erro":undefined}>{saiuDoEmail&&emailErrado?"Confira o e-mail: parece faltar alguma parte.":
            comConta?"Deixe em branco para receber no e-mail da sua conta.":"A resposta sai em até 5 dias."}</small></label>
        {/* Campo-isca: escondido de quem usa o site; só robô preenche. */}
        <label className="sp-isca" aria-hidden="true">Site<input tabIndex={-1} autoComplete="off" value={isca} onChange={e=>morder(e.target.value)}/></label>
      </Passo>

      <Passo n={3} id="sp-enviar" titulo="Enviar" texto="Junto vão a página, o navegador e o tamanho da tela, para entendermos o problema mais rápido.">
        {aviso&&<p className="sp-alerta" role="alert"><ShieldAlert size={18} aria-hidden="true"/> {aviso}</p>}
        <div className="sp-acoes">
          <button className="botao principal sp-enviar" disabled={enviando}><Send size={18} aria-hidden="true"/> {enviando?"Enviando…":"Enviar mensagem"}</button>
          <details><summary>Ver o que vai junto</summary><dl>{([["Página",contexto.pagina],["Navegador",contexto.navegador],["Tela",contexto.tela],["Tema",contexto.tema]] as const).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></details>
        </div>
        {estado.fase==="falhou"&&<div className="sp-reserva" role="alert">
          <p><strong>Não deu para enviar agora.</strong> {FALHAS[estado.codigo]??"Sua mensagem continua escrita acima. Confira a internet e tente de novo, ou copie o texto para não perder."}</p>
          <button type="button" className="botao" onClick={()=>void navigator.clipboard?.writeText(mensagem).then(()=>copiar(true),()=>{})}><Copy size={16} aria-hidden="true"/> {copiado?"Mensagem copiada":"Copiar mensagem"}</button>
        </div>}
      </Passo>
    </form>}

    <section className="sp-faq" aria-labelledby="sp-faq">
      <h2 id="sp-faq">Talvez resolva agora</h2>
      <div>
        <article><h3><BadgeCheck size={18} aria-hidden="true"/> Pagamento</h3>
          <p>No Pix, o plano não renova sozinho. No cartão, renova, e você cancela quando quiser na página de Planos.</p>
          <a href="#/planos">Ver minha assinatura <ArrowRight size={15} aria-hidden="true"/></a><a href="#/condicoes-assinatura">Cancelamento e devolução <ArrowRight size={15} aria-hidden="true"/></a></article>
        <article><h3><KeyRound size={18} aria-hidden="true"/> Acesso</h3>
          <p>Esqueceu a senha? Ao entrar, escolha “Entrar sem senha” e use o link que chega no seu e-mail. O progresso fica na conta e aparece em qualquer aparelho.</p>
          <a href="#/conta">Entrar na conta <ArrowRight size={15} aria-hidden="true"/></a><a href="#/minha-pagina/dados">Senha e cópia dos dados <ArrowRight size={15} aria-hidden="true"/></a></article>
        <article><h3><TriangleAlert size={18} aria-hidden="true"/> Erro em questão</h3>
          <p>Na própria questão, use “Relatar erro”, perto do comentário. O relato já leva o número dela.</p>
          <a href="#/treinar">Abrir as questões <ArrowRight size={15} aria-hidden="true"/></a></article>
      </div>
    </section>
  </article>;
}

const Passo=({n,id,titulo,texto,children}:{n:number;id:string;titulo:string;texto:string;children:ReactNode})=><section className="sp-cartao" aria-labelledby={id}>
  <header><span className="sp-numero" aria-hidden="true">{n}</span><div><h2 id={id}>{titulo}</h2><p>{texto}</p></div></header>{children}</section>;

/** Pergunta de um toque: tocar de novo na escolhida desmarca. */
const Escolha=({rotulo,opcoes,valor,mudar,parado}:{rotulo:string;opcoes:readonly string[];valor:string;mudar:(v:string)=>void;parado:boolean})=><div role="group" aria-label={rotulo}>
  <span className="sp-rotulo">{rotulo} <small>(opcional)</small></span>
  <div className="sp-fichas">{opcoes.map(o=><button type="button" key={o} aria-pressed={valor===o} disabled={parado} onClick={()=>mudar(valor===o?"":o)}>{o}</button>)}</div></div>;

function Imagens({imagens,aviso,parado,anexar,tirar}:{imagens:readonly Imagem[];aviso:string;parado:boolean;anexar:(a:File[])=>void;tirar:(id:string)=>void}){
  const [sobre,arrastar]=useState(false),entrada=useRef<HTMLInputElement>(null);
  const soltar=(e:DragEvent)=>{e.preventDefault();arrastar(false);if(!parado) anexar([...e.dataTransfer.files])};
  return <div className="sp-anexos">
    <span className="sp-rotulo">Imagens <small>(opcional, até {MAX_IMAGENS})</small></span>
    <div>{imagens.map(i=><figure key={i.id}><img src={i.previa} alt={"Imagem anexada: "+i.nome} decoding="async" loading="lazy" width={136} height={136}/>
      <button type="button" aria-label={"Tirar a imagem "+i.nome} disabled={parado} onClick={()=>tirar(i.id)}><X size={16} aria-hidden="true"/></button></figure>)}
      {imagens.length<MAX_IMAGENS&&<button type="button" className="sp-soltar" data-sobre={sobre||undefined} disabled={parado} onClick={()=>entrada.current?.click()}
        onDragOver={e=>{e.preventDefault();arrastar(true)}} onDragLeave={()=>arrastar(false)} onDrop={soltar}><ImagePlus size={24} aria-hidden="true"/><strong>{sobre?"Solte aqui":"Anexar imagem"}</strong><small>Arraste, cole ou toque para escolher</small></button>}
    </div>
    <input ref={entrada} type="file" accept="image/*" multiple hidden onChange={e=>{anexar([...(e.target.files??[])]);e.target.value=""}}/>
    {aviso?<small className="sp-erro" role="alert">{aviso}</small>:<small>Um print da tela ajuda muito. Não mande foto de cartão, documento ou paciente.</small>}
  </div>;
}
