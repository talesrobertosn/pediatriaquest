import {abrirComVolta,guardarRecarga,lerRecarga,pontoDeVolta,prepararRecarga} from "../biblioteca/volta";
import {FolhaRespostas} from "./sessao/FolhaRespostas";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Clock, Ellipsis, Flag, Flame, Grid3X3, Keyboard, Pause, Play, Settings, Timer } from "lucide-react";
import type { Questao, SessaoProps } from "./tipos";
import { Janela } from "./sessao/Leitura";
import { Cartao } from "./sessao/Questao";
import { autoavaliavel, abrir, confirmar, cronometrar, duracaoSessao, prazoEsgotado, tempoOculto, discursiva, estadoItem, formatar, type Avaliacao, type Estado, type Item } from "./sessao/motor";
import { espacos, FONTE, opcoes, usarPreferenciasSessao, usarPomodoro, type Espaco } from "./sessao/preferencias";
import { correndo, formatarRelogio, restante, RITMOS } from "./sessao/pomodoro";
import { lembrarPosicao, prepararOrdens, validarOrdem } from "./sessao/ordemAlternativas";
import {PortaoConta} from "../componentes/ConviteConta";
import {escolhaTrazida,esquecerEscolha} from "./passagem";
import {SaldoCota,usarCota} from "../componentes/Cota";
import {acessoCompleto} from "./cota";
import {fechado,usarAcesso} from "./niveis";
import {SaldoTreino} from "./sessao/SaldoTreino";
import {FimSessao} from "./sessao/FimSessao";
import {ResultadoSessao} from "./sessao/ResultadoSessao";
import {montarResultado} from "./sessao/calculosDaSessao";
import {questoesDoTema} from "./sessao/treinarTema";
import {fraseDaSequencia} from "./sessao/devolutiva";
import {usarDeslizar} from "./sessao/usarDeslizar";
import {usarNome} from "./nome";
import {chaveDoDia} from "../util/dia";
import {anteciparFigura} from "./sessao/anteciparFigura";
import {entregaMaisRecente,entregarUmaVez,pausaMaisRecente,posicaoMaisRecente,mudouDurantePausaLocal,podeSalvarAoOcultar,tempoSalvoMaisRecente} from "./sessao/entrega";
import {marcarRetomada} from "./retomada";
import {entregaIncompleta,chaveDados as chaveDoHistorico,chaveSessao,ler,lerDados as lerHistorico,registros,vigiarConta} from "./historico";
import "./sessao.css";

type Modal = "Mapa" | "Encerrar sessão" | "Atalhos" | "Preferências" | "Pausa" | "Conta" | "Fim";
type Desfeito = {id:string;nome:string;favorita?:true;item?:Item};
const atalhos = [
  ["1 a 5","Selecionar alternativa"], ["Shift + número","Riscar ou restaurar"],
  ["Enter","Confirmar ou avançar"], ["S / D / C","Certeza, dúvida ou chute"],
  ["← / →","Questão anterior ou próxima (também P e N)"], ["F / R","Favoritar ou marcar para rever"],
  ["A","Anotar na questão"], ["Esc","Fechar a nota e voltar à questão"],
  ["M","Mapa de questões"], ["E","Mostrar ou ocultar temas"], ["L","Modo leitura, depois do gabarito"], ["?","Atalhos"]
];
const semMovimento=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Quantas das últimas respostas corrigidas, todas desta sessão, foram acertos em sequência. */
function contarSeguidas(historico:SessaoProps["dados"]["historico"],itens:Record<string,Item>) {
  let n=0;
  for(let i=historico.length-1;i>=0&&historico[i].certa&&itens[historico[i].id]?.enviada;i--) n++;
  return n;
}
const vista=(chave:string)=>{try{return sessionStorage.getItem(chave)==="1"}catch{return true}};
const marcarVista=(chave:string)=>{try{sessionStorage.setItem(chave,"1")}catch{ /* sem armazenamento: pode aparecer de novo */ }};

export function Sessao(props:SessaoProps) {
  if (!props.questoes.length) return <section><h1>Sessão vazia</h1><button onClick={props.sair}>Voltar ao treino</button></section>;
  return <Conferida {...props}/>;
}
/** Quem entra ou sai no meio recomeça a tela no espaço certo: o do visitante nunca mostra resposta corrigida. */
function Conferida(props:SessaoProps){
  const soLer=usarAcesso("responder")==="fechado";
  return <Caderno key={chaveSessao(props.chave)+(soLer?":visita":"")} {...props} soLer={soLer}/>;
}
/** Respostas dadas neste navegador antes de o site pedir a conta: ficam guardadas, e a visita usa outra gaveta. */
function jaRespondida(chave:string){
  const s=ler<Partial<Estado>|null>(chave,null);
  return !!s&&(!!s.fim||Object.values(s.itens??{}).some(i=>i.enviada));
}

function Caderno({questoes,dados,chave,modo,registrar,favoritar,anotar,sair,reiniciar,acervo,iniciar,revisao,titulo,minutos,soLer}:SessaoProps&{soLer:boolean}) {
  const [armazenamento] = useState(()=>chaveSessao(chave)+(soLer&&jaRespondida(chaveSessao(chave))?":visita":""));
  // Questão aberta pelo link, fora de uma sessão: responde sozinha e não tem mapa, próxima nem resultado.
  const avulsa = chave.startsWith("questao-");
  const simulado = modo==="simulado";
  const comFolha = simulado || chave.startsWith("prova-");
  const {prefs,alternar,ajustar,espacar} = usarPreferenciasSessao();
  const nome = usarNome();
  const oculto = useRef({desde:document.visibilityState==="hidden"?Date.now():0,ms:0});
  const interrompida=useRef<string|null>(null);
  function prepararRecuperacao(salvo:Estado){
    // Só desfaça os envios desta tentativa. Preserve os anteriores e o relógio.
    interrompida.current=JSON.stringify(salvo);
    for(const id of salvo.recibo?.pendentes??[]){
      if(Object.hasOwn(salvo.itens,id)&&salvo.itens[id])delete salvo.itens[id].enviada;
    }
    // A última marca de tempo da aba interrompida vale também para outras
    // abas que voltarem do cache depois de o recibo já ter sido removido.
    salvo.ocultadaEm=salvo.inicio;
    delete salvo.recibo;
    salvo.fim=false;
  }
  const [estado, salvar] = useState(()=>{
    let salvo=abrir(armazenamento,questoes,modo,minutos);
    if(simulado&&!soLer&&entregaIncompleta(salvo))prepararRecuperacao(salvo);
    if(avulsa&&salvo.itens[questoes[0].id]?.enviada){
      // Recarregar no mesmo dia mostra a resposta dada; em outro dia, a questão volta em branco.
      const ultima=dados.historico.filter(t=>t.id===questoes[0].id).at(-1);
      if(ultima&&chaveDoDia(ultima.data)!==chaveDoDia()) salvo={...salvo,itens:{},ordens:undefined,fim:false,decorrido:0,inicio:Date.now(),criada:Date.now()};
    }
    // Com o site fechado ninguém está lendo: no treino o relógio recomeça agora; no simulado ele correu, a questão não.
    if(!salvo.fim&&!salvo.pausada){
      if(simulado) oculto.current.ms=tempoOculto(salvo,salvo.inicio,Date.now());
      else salvo={...salvo,inicio:Date.now()};
    }
    // Quem estava nesta questão antes de entrar volta a ela, com a alternativa marcada, ainda por confirmar.
    const trazida=escolhaTrazida();
    const lugar=trazida&&!salvo.fim?questoes.findIndex(v=>v.id===trazida.id):-1;
    if(lugar>=0) salvo={...salvo,pos:lugar};
    if(trazida?.valor&&lugar>=0&&!salvo.itens[trazida.id]?.valor)
      salvo={...salvo,itens:{...salvo.itens,[trazida.id]:{...salvo.itens[trazida.id],valor:trazida.valor}}};
    if (salvo.ordens || simulado) return salvo;
    return prepararOrdens(salvo,questoes,dados.historico,chave,prefs.embaralhar);
  });
  const [agora, relogio] = useState(Date.now);
  const [erro, falhou] = useState(false);
  const [falhaEntrega,definirFalhaEntrega]=useState(interrompida.current!==null);
  const emEntrega=useRef(0);
  const repetirEntrega=useRef<HTMLButtonElement>(null);
  const cota=usarCota("questao");
  const [liberado,liberar]=useState<{acao:"confirmar"|"finalizar"|"desmarcar";ids:string[]}|null>(null);
  const [modal, exibir] = useState<Modal | null>(null);
  const [volta]=useState(()=>{
    const id=questoes[estado.pos].id;
    return pontoDeVolta(id)??(estado.fim||estado.itens[id]?.enviada?lerRecarga(armazenamento,id):undefined);
  });
  useLayoutEffect(()=>prepararRecarga(volta),[volta]);
  const [revisando, revisar] = useState(!!volta);
  const [leitura, lerSo] = useState(!!volta?.vista?.leitura);
  const [motivo, motivar] = useState<"responder"|"guardar">("responder");
  const [naProva, mostrarNaProva] = useState(!!volta?.vista?.naProva);
  const [reveladas, revelar] = useState<string[]>([]);
  const [desfeito, lembrar] = useState<Desfeito>();
  const [elogio, elogiar] = useState("");
  const [avisoTempo, avisar] = useState("");
  const [dica, dicar] = useState<""|"dedo"|"teclas">("");

  const {fonte}=prefs;
  const temas=simulado?"etiquetasSimulado":"etiquetas";
  const pomo=usarPomodoro(prefs.pomodoro&&!estado.fim&&!estado.pausada,prefs.somPomodoro);
  const ativo=correndo(pomo.estado);
  const area = useRef<HTMLElement>(null);
  const barra = useRef<HTMLDivElement>(null);
  const palco = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const topo = useRef<HTMLHeadingElement>(null);
  const caixaNotas=useRef<HTMLDetailsElement>(null);
  const {pos,itens,fim,pausada,limite} = estado;
  const q = questoes[pos], total=questoes.length;
  const item = itens[q.id] ?? {};
  const proxima=questoes[pos+1];
  const proximaFigura=proxima?.imagem;
  useEffect(()=>{
    if(!fim&&!pausada&&!q.imagem&&proximaFigura)return anteciparFigura(proximaFigura);
  },[fim,pausada,q.imagem,proximaFigura]);
  const guardada=simulado?null:validarOrdem(q,estado.ordens?.[q.id]);
  const ordem=naProva?null:guardada;
  const corrigir = fim || !!item.enviada;
  // No recarregamento o navegador tenta rolar antes de o comentário assíncrono chegar.
  useEffect(()=>{
    if(!corrigir)return;
    const endereco=location.href;
    function guardar(e:PageTransitionEvent){
      if(e.persisted||location.href!==endereco)return;
      const comentario=area.current?.querySelector(".ped-comentario");
      if(comentario&&!pontoDeVolta(q.id))guardarRecarga(armazenamento,q.id,comentario,{leitura,naProva});
    }
    window.addEventListener("pagehide",guardar);
    return ()=>window.removeEventListener("pagehide",guardar);
  },[armazenamento,corrigir,q.id,leitura,naProva]);
  const encerrada = useRef(fim);
  const duracao = duracaoSessao(estado,agora);
  const esgotado = prazoEsgotado(estado,agora);
  const status = (v:Questao) => estadoItem(v,itens[v.id],simulado,fim);
  const pendente=(v:Questao)=>["Em branco","Rascunho"].includes(status(v)) ||
    (!simulado&&autoavaliavel(v)&&!itens[v.id]?.avaliacao);
  const feitas = questoes.filter(v=>!pendente(v)).length;
  const marcadas = questoes.filter(v=>itens[v.id]?.revisar);
  const rascunhos = questoes.filter(v=>status(v)==="Rascunho").length;
  const acertos = questoes.filter(v=>status(v)==="Acerto").length;
  const avaliadas = acertos+questoes.filter(v=>status(v)==="Erro").length;
  const seguidas = contarSeguidas(dados.historico,itens);
  const lembrarAntes = !!revisao?.recuperacaoAtiva&&!discursiva(q)&&!corrigir&&!item.valor&&!reveladas.includes(q.id);
  const completa = feitas===total&&!fim&&!avulsa;

  const [vigente]=useState(()=>vigiarConta());
  const atual=useRef(estado);
  const montada=useRef(false);
  const baseDaPausa=useRef<string|null>(null);
  const botaoSalvarPausa=useRef<HTMLButtonElement>(null);
  const botaoRetomar=useRef<HTMLButtonElement>(null);
  const esperandoHistorico=useRef(false);
  function conferirOutraAba(){
    if(!vigente())return true;
    const salvo=abrir(armazenamento,questoes,modo,minutos);
    // Sem Web Locks o aviso de fim pode chegar antes de o histórico ser aceito.
    // Bloqueie alterações nessa janela e releia ao receber a gravação do histórico.
    const recibo=salvo.recibo;
    esperandoHistorico.current=!!(salvo.fim&&!atual.current.fim&&recibo&&
      !lerHistorico().historico.some(t=>t.id===recibo.id&&t.data===recibo.data));
    if(esperandoHistorico.current)return true;
    if(!entregaMaisRecente(atual.current,salvo)&&!pausaMaisRecente(atual.current,salvo)&&
       !posicaoMaisRecente(atual.current,salvo)&&!tempoSalvoMaisRecente(atual.current,salvo)&&!mudouDurantePausaLocal(atual.current,baseDaPausa.current,salvo))return false;
    return adotarSessao(salvo);
  }
  function adotarSessao(salvo:Estado){
    baseDaPausa.current=null;
    falhou(false);
    // O intervalo oculto anterior já foi contabilizado pelo aparelho que gravou.
    const instante=Date.now();
    oculto.current={desde:document.visibilityState==="hidden"?instante:0,
      ms:simulado?tempoOculto(salvo,salvo.inicio,instante):0};
    relogio(instante);
    atual.current=salvo;
    encerrada.current=salvo.fim;
    if(salvo.fim)definirFalhaEntrega(false);
    salvar(salvo);exibir(null);revisar(false);
    return true;
  }
  function gravar(novo:Estado,entrega?:{registrar:()=>boolean|void;retomar:Estado;recibo:NonNullable<Estado["recibo"]>}) {
    if(estado!==atual.current&&(!novo.pausada||!posicaoMaisRecente(estado,atual.current)))return false;
    if(conferirOutraAba()||estado!==atual.current){
      const recente=atual.current;
      if(!vigente())return false;
      if(novo.pausada&&!esperandoHistorico.current&&posicaoMaisRecente(estado,recente)){
        // O clique pode anteceder o evento storage ou a renderização que ele pediu.
        if(prazoEsgotado(recente,novo.inicio))return false;
        novo={...cronometrar(recente,questoes[recente.pos],novo.inicio,oculto.current.ms),
          pausada:true,pausaEm:novo.pausaEm};
        oculto.current.ms=0;
      }else{
        // A pausa vale nesta aba desde o clique, mesmo que o recibo ainda
        // aguarde a fila. Só a recuperação exclusiva pode substituir o recibo.
        if(!esperandoHistorico.current||!interrompida.current||
           (!novo.pausada&&!estado.pausada)||novo.fim)return false;
        baseDaPausa.current??=JSON.stringify(estado);
        atual.current=novo;
        salvar(novo);
        falhou(true);
        recuperar();
        return true;
      }
    }
    const mudou=atual.current!==novo||baseDaPausa.current!==null;
    const base=novo.pausada?(baseDaPausa.current??JSON.stringify(ler<Estado|null>(armazenamento,null))):null;
    try {
      const anterior=entrega?localStorage.getItem(armazenamento):null;
      const valor=JSON.stringify(entrega?{...novo,recibo:entrega.recibo}:novo);
      localStorage.setItem(armazenamento,valor);
      // A entrega ainda está na fila exclusiva. Se só o histórico não couber,
      // devolva a sessão à posição anterior antes de liberar a próxima aba.
      if(entrega&&entrega.registrar()===false){
        definirFalhaEntrega(true);
        if(localStorage.getItem(armazenamento)!==valor)return false;
        if(anterior!==null&&anterior!==JSON.stringify(estado)){
          localStorage.setItem(armazenamento,anterior);
          return false;
        }
        // Guarde o tempo já lido, sem marcar o lote como entregue.
        const aberto=entrega.retomar;
        localStorage.setItem(armazenamento,JSON.stringify(aberto));
        oculto.current.ms=0;
        if(oculto.current.desde)oculto.current.desde=aberto.inicio;
        atual.current=aberto;
        salvar(aberto);
        return false;
      }
      if(entrega){
        // O histórico já foi salvo. Se a limpeza falhar, o recibo ainda permite
        // às demais abas verificar o registro, sem repetir a entrega.
        try{
          if(localStorage.getItem(armazenamento)===valor)
            localStorage.setItem(armazenamento,JSON.stringify(novo));
        }catch{ /* O recibo continua válido. */ }
      }
      baseDaPausa.current=null;
      falhou(false);
    }catch{
      falhou(true);
      // A outra aba precisa enxergar o fim antes de liberar o histórico.
      if(simulado&&novo.fim&&!estado.fim){definirFalhaEntrega(true);return false}
      baseDaPausa.current=base;
      atual.current=novo;
      salvar(novo);
      return true;
    }
    atual.current=novo;
    salvar(novo);
    if(mudou&&!soLer&&!avulsa){
      try{marcarRetomada(chave,novo,titulo||questoes[0].prova.nome)}catch{falhou(true)}
    }
    return true;
  }
  /** Fecha a conta do tempo até `data`. Aba escondida não conta como tempo na questão. */
  function marcarTempo(data:number,consumir=true){
    const o=oculto.current,ms=o.ms+(o.desde?tempoOculto(estado,o.desde,data):0);
    if(consumir){o.ms=0;if(o.desde)o.desde=data}
    return cronometrar(estado,q,data,ms);
  }
  function guardarTempoSimulado(instante:number){
    if(!simulado||soLer||!limite||fim||pausada||estado!==atual.current||!vigente())return;
    if(!podeSalvarAoOcultar(estado,ler<Estado|null>(armazenamento,null)))return;
    const novo=marcarTempo(instante);
    if(novo.decorrido>estado.decorrido)gravar({...novo,ocultadaEm:instante});
  }
  useEffect(()=>{
    function mudou(){
      const o=oculto.current;
      if(document.visibilityState==="hidden"){
        if(o.desde)return;
        const instante=Date.now();
        o.desde=instante;
        // Não troque o estado que a entrega aguarda para confirmar.
        if(!emEntrega.current)guardarTempoSimulado(instante);
      }else {
        if(conferirOutraAba())return;
        const instante=Date.now();
        if(o.desde){o.ms+=tempoOculto(atual.current,o.desde,instante);o.desde=0}
        relogio(instante);
      }
    }
    document.addEventListener("visibilitychange",mudou);
    return ()=>document.removeEventListener("visibilitychange",mudou);
  },[estado,simulado,soLer]);
  useEffect(()=>{
    montada.current=true;
    esquecerEscolha();
    if(interrompida.current)recuperar();
    else gravar(estado);
    function retornar(e:PageTransitionEvent){
      // O cache de navegação restaura o componente sem passar pela inicialização.
      if(!e.persisted||!simulado||soLer||!vigente()||atual.current.fim)return;
      const salvo=abrir(armazenamento,questoes,modo,minutos);
      if(!entregaIncompleta(salvo))return;
      prepararRecuperacao(salvo);
      adotarSessao(salvo);
      definirFalhaEntrega(true);
      recuperar();
    }
    function receber(e:StorageEvent){
      if(esperandoHistorico.current&&e.key===chaveDoHistorico){conferirOutraAba();return}
      if(e.key!==armazenamento)return;
      // A leitura não depende da abertura do IndexedDB. Sem Web Locks,
      // conferirOutraAba verifica o recibo diretamente no histórico local.
      if(simulado&&navigator.locks&&e.newValue&&ler<Estado|null>(armazenamento,null)?.fim){
        const atualizar=()=>{if(montada.current)conferirOutraAba()};
        void entregarUmaVez(armazenamento,atualizar).catch(atualizar);
      }else conferirOutraAba();
    }
    window.addEventListener("pageshow",retornar);
    window.addEventListener("storage",receber);
    return ()=>{montada.current=false;window.removeEventListener("pageshow",retornar);window.removeEventListener("storage",receber)};
  },[armazenamento]);
  // A aba que escreveu o recibo pode ainda estar salvando. Releia na mesma
  // fila exclusiva da entrega, antes de permitir alterações ou nova tentativa.
  function recuperar(){
    void entregarUmaVez(armazenamento,recuperarEntrega).catch(()=>{
      if(montada.current&&vigente()&&interrompida.current)definirFalhaEntrega(true);
    });
  }
  function recuperarEntrega(){
    if(!montada.current||!vigente()||!interrompida.current)return;
    const salvo=abrir(armazenamento,questoes,modo,minutos);
    const copia=JSON.stringify(salvo);
    // Outra aba pode ter recuperado exatamente o estado anterior à pausa.
    // Se já avançou ou entregou, prevalece o que ela salvou.
    const local=atual.current;
    // As duas abas pausaram juntas, mas esta já retomou. Só substitua a
    // pausa se todo o restante da sessão continuar exatamente igual.
    const retomou=baseDaPausa.current!==null&&salvo.pausada&&!local.pausada&&
      pausaMaisRecente(salvo,local)&&
      JSON.stringify({...local,pausada:true,inicio:salvo.inicio,pausaEm:salvo.pausaEm})===copia;
    if((copia===interrompida.current&&entregaIncompleta(salvo))||copia===baseDaPausa.current||retomou){
      localStorage.setItem(armazenamento,JSON.stringify(atual.current));
      esperandoHistorico.current=false;
      if(botaoSalvarPausa.current===document.activeElement)botaoRetomar.current?.focus();
      baseDaPausa.current=null;
      falhou(false);
    }else if(!conferirOutraAba()&&JSON.stringify(salvo)!==JSON.stringify(atual.current)){
      adotarSessao(salvo);
    }
    interrompida.current=null;
  }
  async function entregar(acao:()=>void){
    emEntrega.current++;
    try{
      let provisoria=false;
      const executar=()=>{
        if(!montada.current||!vigente()||estado!==atual.current)return;
        recuperarEntrega();
        if(estado!==atual.current)return;
        if(!conferirOutraAba())acao();
        else provisoria=esperandoHistorico.current;
      };
      await entregarUmaVez(armazenamento,executar);
      // Sem o evento de armazenamento a aba pode ver só o recibo provisório,
      // mesmo após a reversão. Releia uma vez na fila, sem repetir uma ação.
      if(provisoria){
        await new Promise<void>(resolver=>window.setTimeout(resolver,50));
        if(montada.current&&vigente()&&estado===atual.current)
          await entregarUmaVez(armazenamento,executar);
      }
    }catch{
      if(montada.current&&estado===atual.current&&!conferirOutraAba()){
        if(simulado&&!fim&&!pausada)definirFalhaEntrega(true);
        else falhou(true);
      }
    }finally{emEntrega.current--}
  }
  function trocar(parcial:Item) {
    gravar({...estado,itens:{...itens,[q.id]:{...item,...parcial}}});
  }
  /** Marcar de novo a mesma alternativa não desmarca (como no Orto). No simulado, marcar já responde. */
  function escolher(letra:string) {
    if (corrigir || pausada || lembrarAntes || item.valor===letra || esgotado&&!soLer) return;
    trocar({valor:letra, riscos:item.riscos?.filter(l=>l!==letra)});
    if(!simulado) return;
    if(fechado("responder")) pedirConta("responder");
    // No simulado, marcar já responde: a contagem corre por trás e só volta atrás se a cota tiver acabado.
    else if(acessoCompleto()!==true&&!item.valor) void cota.pedir([pedidoDe(q.id)],true).then(pode=>{
      if(pode&&!pode.has(q.id)) liberar({acao:"desmarcar",ids:[q.id]});
    });
  }
  const pedidoDe=(id:string)=>({id,semente:armazenamento+"|"+(estado.criada??0)});
  function riscar(letra:string) {
    if (corrigir || pausada || lembrarAntes) return;
    const riscos = item.riscos ?? [];
    lembrar({id:q.id,nome:"alternativa riscada",item:{riscos,valor:item.valor}});
    trocar({riscos:riscos.includes(letra)?riscos.filter(r=>r!==letra):[...riscos,letra],
      valor:item.valor===letra?"":item.valor});
  }
  function pedirConta(m:"responder"|"guardar"){motivar(m);exibir("Conta")}
  /** Marcar e riscar são da leitura. Guardar qualquer coisa além disso (certeza, grifo, nota, favorita) pede a conta. */
  function guardar(acao:()=>void){if(fechado("responder")) pedirConta("guardar");else acao()}
  const trocarNoCartao=(parcial:Item)=>"valor" in parcial?trocar(parcial):guardar(()=>trocar(parcial));
  function marcar(){lembrar({id:q.id,nome:"marca para rever",item:{revisar:!!item.revisar}});trocar({revisar:!item.revisar})}
  function favorita(){lembrar({id:q.id,nome:"favorita",favorita:true});favoritar(q.id)}
  function desfazer(){
    if(!desfeito) return;
    if(desfeito.favorita) favoritar(q.id);
    else if(desfeito.item&&!(corrigir&&"riscos" in desfeito.item)) trocar(desfeito.item);
    lembrar(undefined);
  }
  function focarTitulo() {
    requestAnimationFrame(()=>{
      if(!document.activeElement?.matches("textarea,input,select,[contenteditable=true]")&&!document.querySelector("dialog[open]")){
        topo.current?.focus({preventScroll:true});
      }
    });
  }
  // Trocar de questão só sobe, e só até o começo do cartão, logo abaixo da barra. Sem animação de rolagem.
  const anterior=useRef(pos);
  useLayoutEffect(()=>{
    if(anterior.current===pos) return;
    const el=palco.current;
    if(el&&!el.dataset.deslizou&&!semMovimento()) el.animate?.(
      [{transform:"translateX("+(pos>anterior.current?32:-32)+"px)",opacity:.25},{transform:"none",opacity:1}],{duration:220,easing:"cubic-bezier(.2,.8,.2,1)"});
    anterior.current=pos;
    const fixo=barra.current?.getBoundingClientRect().bottom ?? 0;
    const cartao=el?.querySelector(".ped-cartao")?.getBoundingClientRect().top ?? fixo;
    if(cartao<fixo) window.scrollBy({top:cartao-fixo-12,behavior:"instant" as ScrollBehavior});
    focarTitulo();
  },[pos]);
  function ir(n:number) {
    if (n<0 || n>=total) return;
    const instante=Date.now();
    const cronometrada=simulado&&limite&&!fim&&!soLer;
    if(cronometrada&&prazoEsgotado(estado,instante)){relogio(instante);return}
    const novo=marcarTempo(instante);
    if(cronometrada&&n!==pos)novo.posicaoEm=Math.max(instante,(estado.posicaoEm??0)+1);
    if(!gravar({...novo,pos:n})) return;
    if(menu.current) menu.current.open=false;
    lerSo(false);mostrarNaProva(false);dicar("");
    exibir(null);
    if(fim&&!revisando) window.scrollTo(0,0);
    revisar(true);
  }
  function verResultado(){revisar(false);window.scrollTo(0,0)}
  // Sem conta dá para ler e marcar; registrar e ver o gabarito pedem a conta. Nada do que foi marcado se perde.
  function comConta(acao:()=>void){if(fechado("responder")) pedirConta("responder");else entregar(acao)}
  /**
   * Na conta grátis, registrar espera o servidor contar. A ação roda no desenho seguinte (liberado), sobre o estado do
   * momento: enquanto se esperava, a pessoa pode ter mudado de questão ou outra aba pode ter respondido.
   */
  function comCota(acao:"confirmar"|"finalizar",ids:string[]){
    const agir=()=>acao==="confirmar"?confirmarItem():finalizar();
    if(fechado("responder")||acessoCompleto()===true||!ids.length){comConta(agir);return}
    void cota.pedir(ids.map(pedidoDe)).then(pode=>{if(pode&&montada.current) liberar({acao,ids:ids.filter(id=>pode.has(id))})});
  }
  useEffect(()=>{
    if(!liberado) return;
    liberar(null);
    const {acao,ids}=liberado;
    if(acao==="desmarcar"){
      const alvo=ids[0];
      if(!fim&&itens[alvo]&&!itens[alvo].enviada) gravar({...estado,itens:{...itens,[alvo]:{...itens[alvo],valor:""}}});
    }else if(acao==="confirmar"){if(ids[0]===q.id) entregar(confirmarItem)}
    // Sem nada respondido e nenhuma resposta permitida, a sessão continua aberta e nada do que foi marcado se perde.
    else if(ids.length||!porEntregar.length||questoes.some(v=>itens[v.id]?.enviada)) entregar(()=>finalizar(new Set(ids)));
  },[liberado]);
  const porEntregar=questoes.filter(v=>itens[v.id]?.valor?.trim()&&!itens[v.id].enviada).map(v=>v.id);
  const respondivel=!!item.valor?.trim()||autoavaliavel(q);
  function responder(){if(!corrigir&&!simulado&&!lembrarAntes&&respondivel) comCota("confirmar",[q.id])}
  function confirmarItem() {
    if (corrigir || pausada) return;
    const data=Date.now();
    const novo=marcarTempo(data);
    novo.itens[q.id].enviada=true;
    if(!gravar(novo))return;
    lembrarPosicao(q,ordem,data);
    // A discursiva com resposta esperada entra no histórico quando a pessoa diz como foi.
    if(!autoavaliavel(q)) registrar([confirmar(q,novo.itens[q.id],modo,data)]);
  }
  function avaliar(avaliacao:Avaliacao,notasItens?:Item["notasItens"]){
    if(!corrigir||item.avaliacao) return;
    entregar(()=>{
      const novo={...item,enviada:true,avaliacao,notasItens};
      if(gravar({...estado,itens:{...itens,[q.id]:novo}})) registrar([confirmar(q,novo,modo,Date.now())]);
    });
  }
  useLayoutEffect(()=>{
    const botao=repetirEntrega.current;
    if(!botao)return;
    botao.focus({preventScroll:true});
    botao.scrollIntoView({block:"center",behavior:"instant"});
  },[falhaEntrega,pausada]);
  function concluir(){exibir(null);comCota("finalizar",porEntregar)}
  function finalizar(permitidas?:Set<string>) {
    if (encerrada.current||pausada) return;
    const data=Date.now();
    // Se a gravação falhar, a próxima tentativa ainda precisa descontar a ausência.
    const novo=marcarTempo(data,false);
    const pendentes = questoes.filter(v=>novo.itens[v.id]?.valor?.trim() && !novo.itens[v.id].enviada && (!permitidas||permitidas.has(v.id)));
    const lote=pendentes.filter(v=>!autoavaliavel(v)).map(v=>confirmar(v,novo.itens[v.id],modo,data));
    const entrega=simulado&&lote.length?{
      registrar:()=>registrar(lote,true),
      recibo:{id:lote[0].id,data:lote[0].data,pendentes:pendentes.map(v=>v.id)},
      retomar:{...novo,itens:{...novo.itens}}
    }:undefined;
    for (const v of pendentes) novo.itens[v.id]={...novo.itens[v.id],enviada:true};
    // O que passou da cota grátis fica em branco no resultado. O texto que a pessoa escreveu na discursiva fica.
    if(permitidas) for(const id of porEntregar) if(!permitidas.has(id)&&questoes.find(v=>v.id===id)?.prova.tipo!=="discursiva") novo.itens[id]={...novo.itens[id],valor:""};
    if(!gravar({...novo,fim:true,pausada:false},entrega))return;
    encerrada.current=true;
    definirFalhaEntrega(false);
    if (!simulado) for (const v of pendentes) lembrarPosicao(v,validarOrdem(v,estado.ordens?.[v.id]),data);
    if (!simulado&&lote.length) registrar(lote);
    exibir(null); verResultado();
  }
  function avancar() {
    if (pos+1<total) ir(pos+1);
    else if (avulsa) return;
    else if (fim) verResultado();
    else if (completa) concluir();
    else exibir("Encerrar sessão");
  }
  function pausar() {
    const agora=Date.now();
    // O clique pode chegar antes da atualização de 500 ms que dispara a entrega.
    if(!pausada&&prazoEsgotado(estado,agora)){relogio(agora);return}
    gravar({...marcarTempo(agora),inicio:agora,pausada:!pausada,
      ...(simulado&&limite?{pausaEm:Math.max(agora,(estado.pausaEm??0)+1)}:{})});
    relogio(agora); exibir(null);
  }

  useEffect(()=>{
    if (fim || pausada) return;
    const timer=window.setInterval(()=>relogio(Date.now()),500);
    return ()=>window.clearInterval(timer);
  },[fim,pausada]);
  useEffect(()=>{
    if (esgotado && !fim && !pausada && !soLer) concluir();
  },[esgotado,fim,pausada,estado.posicaoEm]);

  // Ao responder a última, o fim da sessão se apresenta sozinho, uma vez.
  const feitasAntes=useRef(feitas);
  useEffect(()=>{
    const antes=feitasAntes.current;
    feitasAntes.current=feitas;
    const chaveFim="ped:fim-visto:"+armazenamento;
    if(soLer||!completa||antes>=feitas||vista(chaveFim)) return;
    const t=window.setTimeout(()=>{
      if(document.querySelector("dialog[open]")) return;
      marcarVista(chaveFim);exibir("Fim");
    },simulado?300:900);
    return ()=>window.clearTimeout(t);
  },[feitas,completa]);
  // Cinco e dez acertos seguidos, na barra do alto, por um instante.
  const seguidasAntes=useRef(seguidas);
  useEffect(()=>{
    const antes=seguidasAntes.current;
    seguidasAntes.current=seguidas;
    if(simulado||seguidas!==antes+1) return;
    const frase=fraseDaSequencia(seguidas,nome);
    if(frase) elogiar(frase);
  },[seguidas]);
  useEffect(()=>{
    if(!elogio) return;
    const t=window.setTimeout(()=>elogiar(""),3600);
    return ()=>window.clearTimeout(t);
  },[elogio]);
  // Simulado com tempo: um aviso calmo com 15 e com 5 minutos, uma vez cada.
  const falta=limite?limite-duracao:Infinity;
  const faixaTempo=!limite||fim?0:falta<=5*60000?5:falta<=15*60000?15:0;
  const faixaAntes=useRef(faixaTempo);
  useEffect(()=>{
    const antes=faixaAntes.current;
    faixaAntes.current=faixaTempo;
    if(!faixaTempo||antes===faixaTempo||limite<=faixaTempo*60000) return;
    avisar(faixaTempo===15?"Faltam 15 minutos. Dá tempo de rever as marcadas.":"Faltam 5 minutos. O que estiver marcado entra na entrega.");
    const t=window.setTimeout(()=>avisar(""),9000);
    return ()=>window.clearTimeout(t);
  },[faixaTempo]);

  // A altura do que fica preso no alto: é até ali que a página sobe e é ali que o comentário começa.
  useEffect(()=>{
    const pagina=area.current,cabecalho=document.querySelector<HTMLElement>(".cabecalho");
    if(!pagina||!barra.current) return;
    const medir=()=>{
      const alto=cabecalho&&getComputedStyle(cabecalho).position==="sticky"?cabecalho.offsetHeight:0;
      pagina.style.setProperty("--ped-cab",alto+"px");
      const total=alto+(barra.current?.offsetHeight??0);
      pagina.style.setProperty("--ped-topo-fixo",total+"px");
      // O site já reserva o cabeçalho (scroll-padding-top): a margem de rolagem é só o que falta para a barra.
      pagina.style.setProperty("--ped-rolagem",Math.max(0,total+12-(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0))+"px");
    };
    const olho=new ResizeObserver(medir);
    olho.observe(barra.current);if(cabecalho) olho.observe(cabecalho);
    medir();
    return ()=>olho.disconnect();
  },[fim&&!revisando]);

  const espiar=usarDeslizar({area,palco,pronto:!fim||revisando,ativo:!modal&&!pausada,podeAvancar:pos+1<total,podeVoltar:pos>0,
    aoAvancar:()=>ir(pos+1),aoVoltar:()=>ir(pos-1)});
  // A dica de trocar de questão: três segundos, uma vez por sessão. Qualquer toque a dispensa.
  const espiarAtual=useRef(espiar);espiarAtual.current=espiar;
  useEffect(()=>{
    const chaveDica="ped:dica-vista:"+armazenamento;
    if(corrigir){dicar("");return}
    if(total<2||fim||vista(chaveDica)) return;
    const dedo=window.matchMedia("(pointer: coarse)").matches;
    let fechar=0;
    const abre=window.setTimeout(()=>{
      if(document.querySelector("dialog[open]")) return;
      marcarVista(chaveDica);dicar(dedo?"dedo":"teclas");
      if(dedo) espiarAtual.current();
      fechar=window.setTimeout(()=>dicar(""),3000);
    },900);
    return ()=>{window.clearTimeout(abre);window.clearTimeout(fechar)};
  },[armazenamento,corrigir,fim]);

  useEffect(()=>{
    function teclado(e:KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || document.querySelector('dialog[open],[role="dialog"][aria-modal="true"]') || pausada || (fim && !revisando) || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
      const alvo=e.target as HTMLElement;
      if (alvo?.closest("textarea,input,select,[contenteditable=true]")) return;
      const k=e.key.toLowerCase();
      const digito=Number(e.code.match(/^(?:Digit|Numpad)(\d)$/)?.[1] ?? k);
      if (digito>0 && digito<=(q.alternativas?.length ?? q.letras?.length ?? 0)) {
        const letra=ordem?.[digito-1] ?? q.letras?.[digito-1] ?? "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[digito-1];
        if (e.shiftKey) riscar(letra); else escolher(letra);
        topo.current?.focus({preventScroll:true});
      // Com o foco na alternativa ou na confiança que a pessoa acabou de clicar, Enter confirma a resposta.
      } else if (k==="enter" && (!alvo?.closest("button,a,summary") || alvo.closest(".ped-opcao>button:first-child,.ped-segmentos button"))) {
        if (corrigir || simulado) avancar(); else if(lembrarAntes) revelar(r=>[...r,q.id]); else responder();
      } else if (k==="arrowright" || k==="n") { if(pos+1<total) ir(pos+1); else if(!avulsa) avancar(); }
      else if (k==="arrowleft" || k==="p") ir(pos-1);
      else if (k==="a") {
        if(!caixaNotas.current) return;
        caixaNotas.current.open=true;
        caixaNotas.current.querySelector("textarea")?.focus();
      }
      else if (k==="m" && !avulsa) exibir("Mapa");
      else if (k==="f") guardar(favorita);
      else if (k==="r") guardar(marcar);
      else if (k==="e") alternar(temas);
      else if (k==="l" && corrigir) lerSo(!leitura);
      else if (k==="?") exibir("Atalhos");
      else if (["s","d","c"].includes(k) && !corrigir && !simulado && !discursiva(q)) trocarNoCartao({confianca:k==="s"?"seguro":k==="d"?"duvida":"chute"});
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown",teclado);
    return ()=>window.removeEventListener("keydown",teclado);
  });

  if (fim && !revisando) return <>{cota.janela}<ResultadoSessao {...{questoes,dados,estado,simulado,reiniciar,acervo,iniciar,revisao,titulo}}
    esgotado={!!limite&&estado.decorrido>=limite} abrir={ir}/></>;

  const mapa = <div className="ped-mapa" aria-label="Questões da sessão">
    {questoes.map((v,n)=><button key={v.id} title={v.prova.nome+" · "+v.numero}
      data-estado={status(v)} aria-current={n===pos?"step":undefined} onClick={()=>ir(n)}
      aria-label={"Questão "+(n+1)+", "+status(v)+(itens[v.id]?.revisar?", marcada":"")}>
      {n+1}{itens[v.id]?.revisar?<Flag/>:status(v)==="Acerto"?<Check/>:null}
    </button>)}
  </div>;
  const lateral = !avulsa&&(prefs.mapa || prefs.atalhos);
  const placar = (prefs.placar||simulado||fim)&&<p>{simulado&&!fim?"Você pode mudar a resposta até a entrega.":avaliadas?acertos+" acertos em "+avaliadas+" corrigidas.":"Sem correção até o momento."}</p>;
  const encerrar=()=>{ if (fim) { exibir(null); verResultado(); } else exibir("Encerrar sessão"); };
  const acoes = <>
        <button onClick={()=>exibir("Atalhos")}><Keyboard/>Atalhos</button>
        <button onClick={encerrar}>{fim?"Resultado":"Encerrar sessão"}</button>
  </>;
  const aberta=pausada?"Pausa":modal;
  const retomar=()=>pausada?pausar():exibir(null);
  const nomeAvancar=pos+1<total?"Próxima questão":fim||completa?"Ver o resultado":"Concluir a sessão";
  const pendentesDepois=questoes.findIndex((v,n)=>n>pos&&pendente(v));
  const proximaPendente=pendentesDepois>=0?pendentesDepois:questoes.findIndex((v,n)=>n!==pos&&pendente(v));
  const viva=avisoTempo||elogio||(prefs.placar&&!simulado&&!avulsa&&(seguidas>=3?seguidas+" acertos seguidos":avaliadas?acertos+" de "+avaliadas+" certas":""));
  const doTema=avulsa&&corrigir?questoesDoTema(acervo,q.tema,registros(dados),new Set([q.id])):[];
  const resumoFim=aberta==="Fim"?montarResultado(questoes,itens,simulado,estado.ordens):null;
  const origem=history.state?.pedOrigem;
  const veioDoResumo=origem?.startsWith("#/resumos/");
  const voltarPara=veioDoResumo?"Resumo":avulsa&&origem?"Questão":null;
  return <section className="ped-sessao ped-gestos" data-espaco={prefs.espaco} data-lateral={!!lateral} ref={area} onClick={e=>{
    if(!(e.target as Element).closest('.ped-comentario a[href^="#/"], a[data-original]')||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    if(!fim&&!gravar(marcarTempo(Date.now()))){e.preventDefault();return}
    abrirComVolta(e,q.id,undefined,{leitura,naProva});
  }}>
    {comFolha&&<FolhaRespostas questoes={questoes} titulo={titulo}/>}
    <div className="ped-topo" ref={barra}>
      <div className="ped-linha ped-barra">
        <button aria-label={voltarPara?"Voltar "+(veioDoResumo?"ao resumo":"à questão anterior"):"Sair da sessão"} onClick={()=>{ if(ativo) pomo.pausar(); if(simulado) guardarTempoSimulado(Date.now()); else if(!fim) gravar({...marcarTempo(Date.now()),pausada:!avulsa}); if(voltarPara)history.back();else sair(); }}><ArrowLeft/><span className="ped-largo">{voltarPara??"Sair"}</span></button>
        <h1 ref={topo} tabIndex={-1}><span className="ped-largo">{fim?"Revisão":simulado?"Simulado":avulsa?"Questão":revisao?"Revisão":"Treino"}</span>{!avulsa&&<span className="ped-posicao">{pos+1} de {total}</span>}</h1>
        {!avulsa&&<span className="ped-viva" data-destaque={!!(avisoTempo||elogio)}>{viva?<>{avisoTempo?<Clock/>:(elogio||seguidas>=3)&&<Flame/>}{viva}</>:feitas+" de "+total+" respondidas"}</span>}
        <span className="ped-oculto" role="status" aria-live="polite">{avisoTempo||elogio}</span>
        <span className="ped-tempo" role="timer" data-acabando={falta<=300000}><Clock/>{formatar(limite&&!fim ? limite-duracao : duracao)}</span>
        {!fim && !avulsa && <button aria-label="Pausar sessão" title="Pausar" onClick={pausar}><Pause/></button>}
        <span className="ped-letras" role="group" aria-label="Tamanho do texto">
          <button aria-label="Diminuir o texto" title={"Diminuir o texto · "+fonte+"%"} disabled={fonte<=FONTE.min} onClick={()=>ajustar(fonte-FONTE.passo)}>A−</button>
          <button aria-label="Aumentar o texto" title={"Aumentar o texto · "+fonte+"%"} disabled={fonte>=FONTE.max} onClick={()=>ajustar(fonte+FONTE.passo)}>A+</button></span>
        <button title="Preferências" aria-label="Preferências" onClick={()=>exibir("Preferências")}><Settings/></button>
        {!avulsa&&<button aria-haspopup="dialog" aria-label="Mapa de questões" title="Mapa (M)" onClick={()=>exibir("Mapa")}><Grid3X3/><span className="ped-largo">Mapa</span></button>}
        {corrigir&&!avulsa&&<button className="ped-principal ped-barra__proxima" onClick={avancar}><span>{pos+1<total?"Próxima":fim?"Resultado":"Concluir"}</span><ArrowRight/></button>}
      </div>
      {avulsa?null:total<=40 ? <div className="ped-trilha" role="group" aria-label={feitas+" de "+total+" respondidas"}>
        {questoes.map((v,n)=><button key={v.id} data-estado={status(v)} data-rever={!!itens[v.id]?.revisar} aria-current={n===pos?"step":undefined}
          aria-label={"Questão "+(n+1)+", "+status(v)} title={"Questão "+(n+1)+" · "+status(v)} onClick={()=>ir(n)}/>)}
      </div> : <progress max={total} value={feitas} aria-label="Questões respondidas"/>}
    </div>
    {prefs.pomodoro&&!fim&&<div className="ped-pomodoro ped-linha">
      <strong role="timer"><Timer/> {pomo.estado.fase==="foco"?"Foco":"Pausa"} · {formatarRelogio(restante(pomo.estado,pomo.agora))}</strong>
      <button onClick={ativo?pomo.pausar:pomo.iniciar} aria-label={ativo?"Pausar Pomodoro":"Iniciar Pomodoro"}>{ativo?<Pause/>:<Play/>}</button>
      <button onClick={pomo.reiniciar}>Reiniciar fase</button>
      <select aria-label="Minutos de foco e pausa" value={pomo.estado.minutosFoco} onChange={e=>{
        const r=RITMOS.find(v=>v.foco===+e.target.value);
        if(r) pomo.trocarRitmo(r.foco,r.pausa);
      }}>{RITMOS.map(r=><option key={r.foco} value={r.foco}>{r.foco} + {r.pausa} min</option>)}</select>
      <span>Ciclos completos · {pomo.estado.ciclos}</span>
      <strong role="status">{pomo.aviso}</strong>
    </div>}
    {cota.janela}
    {!pausada&&(falhaEntrega||erro)&&<div role="alert" className="ped-linha ped-aviso-entrega">
      {falhaEntrega?"Não foi possível salvar a entrega neste navegador.":"Não foi possível salvar esta sessão neste navegador."}
      {simulado&&!fim&&(falhaEntrega||esgotado)&&<button ref={repetirEntrega} className="ped-principal" onClick={concluir}>Tentar entregar novamente</button>}
    </div>}
    <div className={lateral ? "ped-paineis" : undefined}>
      <div className="ped-texto" style={{"--ped-fonte":fonte/100} as CSSProperties}>
        <div className="ped-palco" ref={palco}>
          <Cartao acervo={acervo} key={q.id} posicao={avulsa?undefined:{numero:pos+1,total}} {...{q,item,dados,escolher,riscar,responder,avaliar,corrigir,simulado,caixaNotas,naProva,leitura,avancar}}
            trocar={trocarNoCartao} anotar={(id,texto)=>guardar(()=>anotar(id,texto))} marcar={()=>guardar(marcar)} favoritar={()=>guardar(favorita)}
            ordem={guardada} alternarOrdem={()=>mostrarNaProva(!naProva)} etiquetas={prefs[temas]} alternarEtiquetas={()=>alternar(temas)}
            dicasTeclado={prefs.dicasTeclado} alternarLeitura={()=>lerSo(!leitura)} lembrar={lembrarAntes} revelar={()=>revelar(r=>[...r,q.id])}
            desfazer={desfeito?.id===q.id&&!(corrigir&&desfeito.item&&"riscos" in desfeito.item)?{nome:desfeito.nome,acao:desfazer}:undefined}
            proxima={avulsa?"":nomeAvancar} avulsa={avulsa?{treinarTema:doTema.length?()=>iniciar(doTema,"treino"):undefined}:undefined}/>
        </div>
        {!avulsa&&<div className="ped-linha ped-rodar">
          <button disabled={!pos} onClick={()=>ir(pos-1)}><ArrowLeft/>Anterior</button>
          <details className="ped-menu" ref={menu}><summary aria-label="Mais opções da sessão" title="Mais opções"><Ellipsis/></summary><div>
            {proximaPendente>=0&&!fim&&<button onClick={()=>ir(proximaPendente)}>Próxima não respondida</button>}
            {comFolha&&<button onClick={()=>window.print()}>Imprimir folha de respostas</button>}
            <button onClick={()=>exibir("Mapa")}>Ver o mapa</button>
            <button onClick={encerrar}>{fim?"Ver o resultado":"Encerrar a sessão"}</button></div></details>
          <button className={simulado?"ped-principal":""} onClick={avancar}>{pos+1<total?"Próxima":fim||completa?"Resultado":"Concluir"}<ArrowRight/></button>
        </div>}
        <SaldoCota tipo="questao"/>
        <SaldoTreino historico={dados.historico}/>
      </div>
      {lateral && <aside>
        <h2>{feitas} de {total} respondidas</h2>
        {placar}
        {prefs.mapa && mapa}
        {prefs.atalhos && atalhos.map(([k,t])=><p key={k}><kbd>{k}</kbd> {t}</p>)}
        {acoes}
      </aside>}
    </div>
    {!avulsa&&pos>0&&<button className="ped-seta" data-lado="esquerda" aria-label="Questão anterior" title="Anterior (←)" onClick={()=>ir(pos-1)}><ChevronLeft/></button>}
    {!avulsa&&pos+1<total&&<button className="ped-seta" data-lado="direita" aria-label="Próxima questão" title="Próxima (→)" onClick={()=>ir(pos+1)}><ChevronRight/></button>}
    {completa&&aberta!=="Fim"&&<button className="ped-principal ped-concluir" onClick={concluir}>{simulado?<Flag/>:<Check/>}{simulado?"Entregar o simulado":"Concluir e ver resultado"}</button>}
    {dica&&!corrigir&&!aberta&&<button className="ped-dica" onClick={()=>dicar("")} aria-label="Dica. Toque para fechar">{dica==="dedo"?"Arraste a questão para o lado para trocar":<><kbd>←</kbd> <kbd>→</kbd> trocam de questão</>}</button>}
    {resumoFim&&<FimSessao total={total} acertos={acertos} simulado={simulado} nome={nome} melhorTema={resumoFim.forte} oportunidade={resumoFim.fraco&&resumoFim.fraco.erradas.length>=2?resumoFim.fraco.nome:null}
      folha={simulado?questoes.map(()=>"sem-nota" as const):resumoFim.linhas.map(l=>l.situacao)} segundos={resumoFim.segundos} concluir={concluir} ler={()=>exibir(null)}/>}
    {aberta==="Conta" && <PortaoConta motivo={motivo} fechar={retomar} destino={{escolha:{id:q.id,valor:item.valor?.trim()??""},
      // A sessão montada mora no espaço do visitante: depois de entrar, ela abre de novo na conta, nesta questão.
      ...(avulsa||chave.startsWith("prova-")?{}:{rota:"/treinar",rodada:{ids:questoes.map(v=>v.id),modo,titulo,minutos}})}}/>}
    {aberta && aberta!=="Conta" && aberta!=="Fim" && <Janela titulo={aberta} fechar={retomar}>
      {aberta==="Pausa" && <>
        {erro&&<p className="ped-pausa-local" role="alert">A pausa só vale nesta aba. Se você sair sem salvar, o relógio pode continuar correndo.</p>}
        <div className="ped-linha">
          {erro&&<button ref={botaoSalvarPausa} onClick={()=>{
            gravar(estado);
            if(!baseDaPausa.current)botaoRetomar.current?.focus();
          }}>Tentar salvar a pausa</button>}
          <button ref={botaoRetomar} className="ped-principal" onClick={pausar}><Play/>Retomar sessão</button>
        </div>
      </>}
      {aberta==="Mapa" && <>
        <p>{feitas} de {total} respondidas · {marcadas.length} marcadas para rever</p>
        <div className="ped-linha">
          {feitas<total && <button onClick={()=>ir(questoes.findIndex(pendente))}>Primeira pendente</button>}
          {!!marcadas.length && <button onClick={()=>ir(questoes.indexOf(marcadas[0]))}>Primeira marcada</button>}
        </div>
        {mapa}
        {placar}
        <div className="ped-linha">{acoes}</div>
      </>}
      {aberta==="Encerrar sessão" && <>
        <p>{feitas+rascunhos} respostas e {total-feitas-rascunhos} questões em branco. {marcadas.length} marcadas para rever.</p>
        {!!rascunhos && <p>Ao entregar, você também confirma os {rascunhos} rascunhos.</p>}
        <div className="ped-linha"><button onClick={retomar}>Continuar</button><button className="ped-principal" onClick={concluir}>Entregar respostas</button></div></>}
      {aberta==="Atalhos" && atalhos.map(([k,t])=><p key={k}><kbd>{k}</kbd> {t}</p>)}
      {aberta==="Preferências" && <div className="ped-ajustes">
        <label>Tamanho do texto · {fonte}% <input type="range" min={FONTE.min} max={FONTE.max} step={FONTE.passo} value={fonte} onChange={e=>ajustar(+e.target.value)}/></label>
        <fieldset className="ped-espaco"><legend>Espaço da questão</legend>
          {(Object.keys(espacos) as Espaco[]).map(k=><button key={k} type="button" aria-pressed={prefs.espaco===k} onClick={()=>espacar(k)}>{espacos[k]}</button>)}
          <small>No compacto, a questão e o botão de responder cabem na mesma tela na maioria das vezes.</small></fieldset>
        {(Object.keys(opcoes) as (keyof typeof opcoes)[]).map(k=>{
          if(k==="somPomodoro"&&!prefs.pomodoro) return null;
          return <label key={k} className="ped-ajuste"><input type="checkbox" checked={prefs[k]} onChange={()=>{
            if(k==="embaralhar"&&!simulado) gravar(prepararOrdens(estado,questoes,dados.historico,chave,!prefs[k]));
            alternar(k);
          }}/> <span><strong>{opcoes[k][0]}</strong><small>{opcoes[k][1]}</small></span></label>;
        })}
        {simulado&&!fim&&<label>Tempo total do simulado <select value={limite} onChange={e=>gravar({...estado,limite:+e.target.value})}>
          <option value={0}>Sem limite</option>
          {[15,30,60,90,120,180,240].map(m=><option key={m} disabled={m*60000<=duracao} value={m*60000}>{m} minutos</option>)}
        </select><p>As respostas serão entregues ao final do tempo. O relógio continua ao sair. Use a pausa para interrompê-lo.</p></label>}
        <button onClick={retomar}>Fechar preferências</button>
      </div>}
    </Janela>}
  </section>;
}
