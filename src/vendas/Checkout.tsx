import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {CalendarClock,Check,Copy,LockKeyhole,X} from "lucide-react";
import {Animado,type Acao} from "../componentes/Animado";
import {useTurma} from "../componentes/Turma";
import {tabularDialogo} from "../componentes/usarFocoModal";
import {guardarVoltar} from "../treino/passagem";
import {cpfValido,dia,explicar,FalhaCompra,formatarCpf,hora,type Meio} from "./cobranca";
import {IconeCartao,IconePix} from "./IconesPagamento";
import {cobranca,economia,porMes,reais,type Plano} from "./planos";
import {servico} from "./servico";
import {condicoes} from "./termos";
import type {Compra} from "./usarCompra";
import "./checkout.css";

const gestos={
  escolher:["pagina","escuta","aceno"],
  aguardar:["pensa","escuta","pagina"],
  sucesso:["comemora","concorda","comemora","aceno"],
  ajuda:["escuta","pensa"]
} as const;
function GigiPagamento({momento}:{momento:keyof typeof gestos}){
  const {pausa}=useTurma();
  const opcoes:readonly Acao[]=gestos[momento];
  const [pose,mudar]=useState<Acao>(opcoes[0]);
  useEffect(()=>{
    if(pausa)return;
    let id=0;
    function agendar(){
      id=window.setTimeout(()=>{
        if(!document.hidden){
          const proxima=opcoes.filter(p=>p!==pose);
          mudar(proxima[Math.floor(Math.random()*proxima.length)]);
        }else agendar();
      },(momento==="sucesso"?4800:6500)+Math.random()*3400);
    }
    agendar();
    return ()=>window.clearTimeout(id);
  },[pausa,pose,opcoes,momento]);
  return <span className="ck__gigi" data-momento={momento} aria-hidden="true">
    <Animado personagem="gigi" acao={pose} tamanho="100%" compacto/>
  </span>;
}

const periodo=(p:Plano)=>p.meses===1?"1 mês":p.meses+" meses";
const FINAIS={
  expired:["O prazo deste Pix acabou","Se você já pagou, confira de novo: a confirmação pode demorar um pouco. Se não pagou, gere outro código."],
  rejected:["Este Pix não foi aceito","O pagamento não foi concluído. Você pode gerar outro código ou pagar com cartão."],
  cancelled:["Este Pix foi cancelado","O código não vale mais. Não pague por ele. Você pode gerar outro."],
  refunded:["Este Pix foi devolvido","O valor voltou para quem pagou, e este período não está ativo."]
} as const;

/**
 * A janela de pagamento, do Orto Questões (src/paginas/Assinatura.tsx, classe ck). Mesmos passos: plano, forma de
 * pagamento, aceite e, no Pix, o código na própria janela. O cartão é digitado só no Mercado Pago.
 */
export default function Checkout({plano,compra,fechar}:{plano:Plano;compra:Compra;fechar:()=>void}){
  const caixa=useRef<HTMLDialogElement>(null),titulo=useRef<HTMLHeadingElement>(null),vivo=useRef(true);
  const [meio,escolher]=useState<Meio>("pix");
  const [cpf,digitar]=useState("");
  const [aceite,aceitar]=useState(false);
  const [ocupado,ocupar]=useState(false);
  const [erro,mostrar]=useState<{texto:string;entrar?:boolean}|null>(null);
  const [copiado,marcar]=useState(false);
  const {conta,pix}=compra;
  const nome=plano.nome.toLowerCase();
  // Renovando nos dias finais do Pix, o período novo começa quando o atual termina.
  const comeca=compra.assinatura?.renovar?compra.assinatura.ate:null;
  const etapa=!pix?"dados":pix.estado;
  const momento=etapa==="approved"?"sucesso":etapa==="pending"?"aguardar":etapa==="dados"&&!erro?"escolher":"ajuda";

  useLayoutEffect(()=>{const el=caixa.current!;el.showModal();return ()=>el.close()},[]);
  useEffect(()=>{
    vivo.current=true;
    // Voltar do Mercado Pago pelo botão do navegador traz a página como estava: o botão não pode ficar travado.
    const voltou=(e:PageTransitionEvent)=>{if(e.persisted) ocupar(false)};
    window.addEventListener("pageshow",voltou);
    return ()=>{vivo.current=false;window.removeEventListener("pageshow",voltou)};
  },[]);
  // Cada etapa nova começa pelo título, também para quem usa leitor de tela.
  const primeira=useRef(true);
  useEffect(()=>{if(primeira.current){primeira.current=false;return}mostrar(null);titulo.current?.focus({preventScroll:true});if(caixa.current) caixa.current.scrollTop=0},[etapa]);

  const cpfCheio=cpf.replace(/\D/g,"").length===11,cpfErrado=cpfCheio&&!cpfValido(cpf);
  const pronto=aceite&&!ocupado&&(meio==="cartao"||cpfValido(cpf));
  const trocar=(m:Meio)=>{escolher(m);aceitar(false);mostrar(null);if(m==="cartao") digitar("")};
  const sair=()=>{if(!ocupado) fechar()};

  async function confirmar(){
    if(!pronto||!conta) return;
    ocupar(true);mostrar(null);
    try{
      if(meio==="pix"){
        const novo=await servico.criarPix(plano.id,cpf);
        if(vivo.current) digitar("");
        compra.guardarPix(novo,plano,conta);
      }else{
        const endereco=await servico.criarCartao(plano.id);
        // Fechada a janela ou trocada a conta, ninguém é levado ao pagamento.
        if(vivo.current){window.location.assign(endereco);return}
      }
    }catch(e){
      if(e instanceof FalhaCompra&&e.codigo==="plano_existente") void compra.conferir();
      if(vivo.current) mostrar({texto:explicar(e),entrar:e instanceof FalhaCompra&&e.codigo==="sessao"});
    }
    if(vivo.current) ocupar(false);
  }
  async function copiar(){
    try{await navigator.clipboard.writeText(pix!.pix.codigo);marcar(true);mostrar(null)}
    catch{marcar(false);mostrar({texto:"Não deu para copiar sozinho. Toque no código, selecione tudo e copie."})}
  }
  async function conferirPix(){
    ocupar(true);mostrar(null);
    try{const estado=await compra.consultarPix();if(vivo.current&&estado===pix?.estado) mostrar({texto:"Conferimos agora. Se você acabou de pagar, espere um pouco e confira de novo."})}
    catch{if(vivo.current) mostrar({texto:"Não deu para conferir agora. Tente de novo em instantes."})}
    if(vivo.current) ocupar(false);
  }

  return <dialog ref={caixa} className="ck" aria-labelledby="ck-titulo" onKeyDown={tabularDialogo}
    onCancel={e=>{e.preventDefault();sair()}} onClick={e=>{if(e.target===e.currentTarget) sair()}}>
    <div className="ck__corpo">
      <button type="button" className="ck__fechar" aria-label="Fechar" disabled={ocupado} onClick={sair}><X size={22} aria-hidden="true"/></button>
      <header className="ck__resumo">
        <div>
          <p className="ck__selo">Plano {nome}</p>
          <p className="ck__preco"><strong>{reais(porMes(plano))}</strong><small>/mês</small></p>
          <p className="ck__total">{plano.meses===1?"Um mês de acesso":cobranca(plano)}{economia(plano)>0&&<> · economia de {reais(economia(plano))}</>}</p>
        </div>
        <GigiPagamento key={momento} momento={momento}/>
      </header>
      {etapa==="dados"&&<form className="ck__form" onSubmit={e=>{e.preventDefault();void confirmar()}}>
        <h2 id="ck-titulo" ref={titulo} tabIndex={-1}>Como você prefere pagar?</h2>
        <fieldset className="ck__meios" disabled={ocupado}>
          <legend>Forma de pagamento</legend>
          <label className="ck__meio"><input type="radio" name="ck-meio" checked={meio==="pix"} onChange={()=>trocar("pix")}/>
            <span className="ck__icone ck__icone--pix"><IconePix tamanho={24}/></span>
            <span><strong>Pix</strong><small>Pagamento único de {reais(plano.centavos)}. {comeca?"O novo período, de "+periodo(plano)+", começa em "+dia(comeca)+".":"Vale por "+periodo(plano)+" e não renova sozinho."}</small></span>
            <span className="ck__marca" aria-hidden="true"><Check size={14}/></span></label>
          <label className="ck__meio"><input type="radio" name="ck-meio" checked={meio==="cartao"} onChange={()=>trocar("cartao")}/>
            <span className="ck__icone"><IconeCartao tamanho={24}/></span>
            <span><strong>Cartão de crédito</strong><small>{comeca?"Nada é cobrado hoje. "+reais(plano.centavos)+" em "+dia(comeca)+", quando o Pix termina,":reais(plano.centavos)+" agora"} e de novo a cada {plano.meses===1?"mês":periodo(plano)}, até você cancelar.</small></span>
            <span className="ck__marca" aria-hidden="true"><Check size={14}/></span></label>
        </fieldset>
        {meio==="pix"&&<label className="ck__cpf"><span>CPF de quem vai pagar</span>
          <input name="ck-cpf" inputMode="numeric" autoComplete="off" maxLength={14} placeholder="000.000.000-00" value={cpf} disabled={ocupado}
            aria-invalid={cpfErrado} aria-describedby="ck-cpf-ajuda" onChange={e=>{digitar(formatarCpf(e.target.value));mostrar(null)}}/>
          <small id="ck-cpf-ajuda" className={cpfErrado?"ck__erro":undefined}>{cpfErrado?"Este CPF não é válido. Confira os números.":"Vai para o Mercado Pago gerar o código. Não fica guardado no Ped Questões."}</small></label>}
        <label className="ck__aceite"><input type="checkbox" checked={aceite} disabled={ocupado} onChange={e=>aceitar(e.target.checked)}/>
          <span>Li e aceito as <a href="#/condicoes-assinatura" target="_blank" rel="noopener noreferrer">Condições da Assinatura</a> (versão {condicoes.versao}) e os <a href="#/termos" target="_blank" rel="noopener noreferrer">Termos de uso</a>, para este plano e este valor{meio==="cartao"?", com renovação automática":""}.</span></label>
        <button type="submit" className="botao vd-botao-destaque botao--largo ck__cta" disabled={!pronto}>
          {ocupado?"Preparando o pagamento…":meio==="pix"?<><IconePix tamanho={18}/> Gerar Pix de {reais(plano.centavos)}</>:<><LockKeyhole size={16} aria-hidden="true"/> Continuar no Mercado Pago</>}</button>
      </form>}
      {etapa==="pending"&&pix&&<div className="ck__estado">
        <h2 id="ck-titulo" ref={titulo} tabIndex={-1}>Seu Pix de {reais(pix.plano.centavos)} está pronto</h2>
        <img className="ck__qr" src={"data:image/png;base64,"+pix.pix.imagem} alt="QR Code do Pix" width={200} height={200} decoding="async" loading="lazy"/>
        <p>Aponte a câmera no aplicativo do banco ou copie o código e use o Pix Copia e Cola.</p>
        <label className="ck__copia"><span>Pix Copia e Cola</span><input readOnly value={pix.pix.codigo} onFocus={e=>e.currentTarget.select()}/></label>
        <button type="button" className="botao vd-botao-destaque botao--largo ck__cta" onClick={()=>void copiar()}>{copiado?<Check size={17} aria-hidden="true"/>:<Copy size={17} aria-hidden="true"/>} {copiado?"Código copiado":"Copiar código Pix"}</button>
        <p className="ck__espera"><CalendarClock size={16} aria-hidden="true"/> Esperando o pagamento. O código vale até {hora(pix.pix.expira)}.</p>
        <p className="ck__nota">Quando o Mercado Pago confirmar, o acesso aparece aqui. Se fechar esta janela, o código continua nesta página.</p>
        <button type="button" className="ck__link" disabled={ocupado} onClick={()=>void conferirPix()}>{ocupado?"Conferindo…":"Já paguei, conferir agora"}</button>
      </div>}
      {etapa==="approved"&&<div className="ck__estado">
        <h2 id="ck-titulo" ref={titulo} tabIndex={-1}>Pagamento confirmado</h2>
        {compra.assinatura?.ativa&&compra.assinatura.ate?<>
          <p>Seu acesso está ativo até <strong>{dia(compra.assinatura.ate)}</strong>. Bons estudos!</p>
          <a className="botao vd-botao-destaque botao--largo ck__cta" href="#/cronograma">Montar o meu cronograma</a>
          <button type="button" className="ck__link" onClick={sair}>Fechar</button>
        </>:<>
          <p>O pagamento caiu, mas ainda não conseguimos mostrar o seu acesso. Você não precisa pagar de novo.</p>
          <button type="button" className="botao vd-botao-verde botao--largo" onClick={()=>void compra.conferir()}>Conferir o acesso</button>
        </>}
      </div>}
      {(etapa==="expired"||etapa==="rejected"||etapa==="cancelled"||etapa==="refunded")&&<div className="ck__estado">
        <h2 id="ck-titulo" ref={titulo} tabIndex={-1}>{FINAIS[etapa][0]}</h2>
        <p>{FINAIS[etapa][1]}</p>
        <button type="button" className="botao vd-botao-verde botao--largo" disabled={ocupado} onClick={()=>{mostrar(null);aceitar(false);compra.esquecerPix()}}>Escolher de novo como pagar</button>
        {etapa==="expired"&&<button type="button" className="botao vd-botao-contorno botao--largo" disabled={ocupado} onClick={()=>void conferirPix()}>{ocupado?"Conferindo…":"Já paguei, conferir de novo"}</button>}
      </div>}
      <div role="status">{erro&&<p className="ck__mensagem">{erro.texto} {erro.entrar&&<a href="#/conta" onClick={()=>guardarVoltar({rota:"/planos?plano="+plano.id})}>Entrar de novo</a>}</p>}</div>
      {erro&&<p className="ck__ajuda">Não deu certo? <a href="#/contato?assunto=pagar">Fale com a gente</a>.</p>}
      {etapa!=="approved"&&<p className="ck__seguro"><LockKeyhole size={14} aria-hidden="true"/> <span>O pagamento é feito pelo Mercado Pago. O Ped Questões não recebe os dados do seu cartão.</span></p>}
    </div>
  </dialog>;

}
