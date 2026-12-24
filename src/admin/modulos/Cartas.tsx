import {useEffect,useMemo,useRef,useState} from "react";
import {Pause,Play,RotateCcw,Send,Shuffle} from "lucide-react";
import {CATEGORIAS,CENARIOS,MOTIVOS,cenario,conferirTexto,ehTipo,escrever,montar,type Condicoes,type Pessoa,type Tipo} from "../../../supabase/functions/_shared/cartas";
import {numero,texto} from "../indicadores";
import {linkDaPessoa} from "../rotas";
import type {CartasPainel,EstadoCarta} from "../dados/fontes";
import {previaExemplo,SAIR,versoes} from "../dados/cartasExemplo";
import {curto,dataHora,diaDe,haQuanto,hora} from "../dados/tempo";
import {chamarCartas,comandarCartas,usarFonte,usarMesa,type ComandoCartas} from "../dados/usarFonte";
import {Busca,Carregando,Escolha,Faixa,Mostrar,Numeros,Quadro,Quem,Selo,Tabela,Vazio,type Tom} from "../ui/kit";
import {Gaveta} from "../ui/sobreposicoes";

type Pronta={pessoa:Pessoa;tipo:Tipo;ref:string;versao:string};
type Preparo={ligado:boolean;convites:boolean;vendas:boolean;correio:boolean;relogio:boolean;prontas:Pronta[];excluidas:Record<string,number>};
type Texto={versao:string;assunto:string;corpo:string};
const estados:Record<EstadoCarta,[string,Tom]>={pendente:["Na fila","aviso"],processando:["Saindo","aviso"],enviado:["Enviada","ok"],adiado:["Não saiu","neutro"],falhou:["Falhou","erro"],incerto:["Incerta","erro"]};
const erros:Record<string,string>={ausente:"A função que prepara as cartas ainda não está no servidor.",acesso:"O servidor não liberou esta ação para a sua conta.",desligado:"O envio de cartas está desligado. A chave fica em Modelos e regras.",
  email_nao_configurado:"O envio de e-mails ainda não está configurado no servidor.",relogio_parado:"O relógio que move a fila não respondeu nos últimos 10 minutos. Nada foi iniciado.",
  texto_invalido:"Uma das cartas editadas não passou na conferência. Nada foi iniciado.",nada_escolhido:"Nenhuma carta foi escolhida."};
const dito=(e:string)=>erros[e]??"Não foi possível concluir. Tente de novo em instantes.";
const nomeDe=(t:string)=>ehTipo(t)?cenario(t).titulo:t;
const motivoDe=(m:string)=>MOTIVOS[m]??(m==="http_429"?"O serviço de e-mail pediu para esperar":m.startsWith("http_")?"O serviço de e-mail respondeu com erro":"Motivo não informado");
const plural=(n:number,um:string,varios:string)=>numero(n)+" "+(n===1?um:varios);
const promessa={oque:"Cartas aos estudantes",itens:["Quem pode receber uma carta hoje, e qual","A prévia, com o texto que dá para editar antes de enviar","O andamento do envio, com pausa e retomada"]};

/** Guarda o estado que o último comando devolveu, sem perder o que a tela já tinha carregado. */
function usarCartas(inicial:CartasPainel){
  const [painel,definir]=useState(inicial),[ocupado,aguardar]=useState(false),[falhou,avisar]=useState(false);
  const mesa=usarMesa(),vivo=useRef(true);
  useEffect(()=>{definir(inicial)},[inicial]);
  useEffect(()=>{vivo.current=true;return ()=>{vivo.current=false}},[]);
  async function comandar(acao:ComandoCartas){
    if(acao!=="estado")aguardar(true);
    const r=await comandarCartas(acao);
    if(!vivo.current)return;
    aguardar(false);
    if(r.estado==="pronto"){definir(r.dados);avisar(false)}else if(acao!=="estado")avisar(true);
  }
  return {painel,ocupado,falhou,comandar,mesa};
}
export function CartasDoDia(){
  return <Mostrar vista={usarFonte("cartas")} promessa={promessa}>{c=><Dia inicial={c}/>}</Mostrar>;
}
function Dia({inicial}:{inicial:CartasPainel}){
  const {painel,ocupado,falhou,comandar}=usarCartas(inicial);
  const envio=painel.envios.find(e=>e.dia===painel.hoje),n=(e:EstadoCarta)=>envio?.contagem[e]??0,andando=n("pendente")+n("processando")>0&&!envio?.pausado;
  // Enquanto a fila anda, a tela acompanha.
  useEffect(()=>{
    if(!andando)return;
    const relogio=setInterval(()=>{if(!document.hidden)void comandar("estado")},15000);
    return ()=>clearInterval(relogio);
  },[andando]);
  const falhas=n("falhou")+painel.itens.filter(i=>i.estado==="falhou"&&i.automatica).length;
  return <>
    {!painel.ligado&&<Faixa titulo="Envio desligado">Você pode ver as candidatas e os textos. Nada sai enquanto a chave geral estiver desligada, em <a href="#/admin/modelos">Modelos e regras</a>.</Faixa>}
    {falhou&&<Faixa tom="erro">Não foi possível concluir. Confira a conexão e tente de novo.</Faixa>}
    <Candidatas ligado={painel.ligado} aoIniciar={()=>void comandar("estado")}/>
    {(envio||painel.itens.length>0)&&<Quadro titulo="Andamento" justo
      descricao={envio?envio.pausado?"Pausado. O que está na fila espera você retomar, e não passa para amanhã.":andando?"Saindo aos poucos, cerca de 20 por minuto.":"O envio de hoje terminou.":"Nenhum envio iniciado hoje. Abaixo, os avisos automáticos e o que precisa de atenção."}
      acoes={<>
        {envio&&n("pendente")>0&&(envio.pausado
          ?<button type="button" className="pn-botao" disabled={ocupado} onClick={()=>void comandar("retomar")}><Play size={15} aria-hidden="true"/>Retomar</button>
          :<button type="button" className="pn-botao contorno" disabled={ocupado} onClick={()=>void comandar("pausar")}><Pause size={15} aria-hidden="true"/>Pausar</button>)}
        {falhas>0&&<button type="button" className="pn-botao contorno" disabled={ocupado} onClick={()=>void comandar("repetir")}><RotateCcw size={15} aria-hidden="true"/>Repetir o que falhou</button>}</>}>
      {envio&&<Numeros itens={[{nome:"Na fila",valor:n("pendente")+n("processando")},{nome:"Enviadas",valor:n("enviado")},{nome:"Não saíram",valor:n("adiado")},{nome:"Com problema",valor:n("falhou")+n("incerto")}]}/>}
      <Tabela rotulo="Cartas do envio" linhas={painel.itens} chave={i=>i.id} href={i=>linkDaPessoa(i.conta)} vazio="Nenhuma carta por aqui." colunas={[
        {titulo:"Pessoa",celula:i=><><strong>{i.nome||"Nome não informado"}</strong><small>{i.assunto}</small></>},
        {titulo:"Carta",celula:i=><>{nomeDe(i.tipo)}{i.automatica&&<small>Automática</small>}</>},
        {titulo:"Situação",celula:i=><><Selo tom={estados[i.estado][1]}>{estados[i.estado][0]}</Selo>{i.motivo&&<small>{motivoDe(i.motivo)}</small>}</>},
        {titulo:"Quando",numero:true,celula:i=>diaDe(i.atualizado)===painel.hoje?hora(i.atualizado):dataHora(i.atualizado)}]}/>
      {painel.itens.some(i=>i.estado==="incerto")&&<p className="pn-mudo pn-folga">Incerta quer dizer que o e-mail pode ter chegado, sem confirmação. Por isso ela não é enviada de novo.</p>}
    </Quadro>}
  </>;
}

const CHAVE="ped-cartas-puladas";
/** Quem foi pulado hoje, neste navegador. Amanhã a lista recomeça. */
function lerPuladas(dia:string):string[]{
  try{const g=JSON.parse(localStorage.getItem(CHAVE)??"null");return g?.dia===dia&&Array.isArray(g.ids)?g.ids:[]}catch{return []}
}
function Candidatas({ligado,aoIniciar}:{ligado:boolean;aoIniciar:()=>void}){
  const hoje=diaDe(new Date());
  const [vista,mostrar]=useState<Preparo|{erro:string}|null>(null),[vez,repetir]=useState(0);
  const [puladas,pular]=useState(()=>lerPuladas(hoje)),[textos,editar]=useState<Record<string,Texto>>({}),[aberta,abrir]=useState<Pronta|null>(null);
  const [filtro,filtrar]=useState<Tipo|"todas"|"puladas">("todas"),[confirmar,pedir]=useState(false),[iniciando,iniciar]=useState(false),[recado,dizer]=useState<{texto:string;erro?:boolean}|null>(null);
  useEffect(()=>{
    let vivo=true;
    mostrar(null);
    void chamarCartas<Preparo>({acao:"preparar"}).then(r=>{if(vivo)mostrar("dados" in r?r.dados:r)});
    return ()=>{vivo=false};
  },[vez]);
  const cond=useMemo<Condicoes>(()=>({agora:new Date(),vendas:!!vista&&"vendas" in vista&&vista.vendas,convites:!!vista&&"convites" in vista&&vista.convites}),[vista]);
  const textoDe=(x:Pronta):Texto=>textos[x.pessoa.id]??escrever(x.pessoa,x,cond,x.versao);
  function marcar(id:string){
    const novas=puladas.includes(id)?puladas.filter(x=>x!==id):[...puladas,id];
    pular(novas);
    try{localStorage.setItem(CHAVE,JSON.stringify({dia:hoje,ids:novas}))}catch{/* Sem espaço, vale só nesta tela. */}
  }
  if(!vista)return <Quadro titulo="Quem pode receber hoje"><Carregando/></Quadro>;
  if("erro" in vista)return <Quadro titulo="Quem pode receber hoje" acoes={<button type="button" className="pn-botao contorno" onClick={()=>repetir(vez+1)}>Tentar de novo</button>}>
    <Faixa tom={vista.erro==="ausente"?"aviso":"erro"} titulo={vista.erro==="ausente"?"Ainda não ligado":undefined}>{dito(vista.erro)}</Faixa></Quadro>;
  const valem=vista.prontas.filter(x=>!puladas.includes(x.pessoa.id)),fora=vista.prontas.filter(x=>puladas.includes(x.pessoa.id));
  const vistos=filtro==="todas"?valem:filtro==="puladas"?fora:valem.filter(x=>x.tipo===filtro);
  const tipos=CENARIOS.filter(c=>valem.some(x=>x.tipo===c.id)),motivos=Object.entries(vista.excluidas).sort((a,b)=>b[1]-a[1]);
  const impede=!ligado?"desligado":!vista.correio?"email_nao_configurado":!vista.relogio?"relogio_parado":null;
  async function enviar(){
    iniciar(true);dizer(null);
    const r=await chamarCartas<{entraram:number;ja_estavam:number;mudaram:number}>({acao:"iniciar",itens:vistos.map(x=>({usuario:x.pessoa.id,tipo:x.tipo,...(textos[x.pessoa.id]??{versao:x.versao})}))});
    iniciar(false);pedir(false);
    if("erro" in r)return dizer({texto:dito(r.erro),erro:true});
    const {entraram,ja_estavam,mudaram}=r.dados;
    dizer({texto:[plural(entraram,"carta entrou na fila","cartas entraram na fila")+".",ja_estavam>0&&plural(ja_estavam,"pessoa já estava no envio de hoje.","pessoas já estavam no envio de hoje."),
      mudaram>0&&plural(mudaram,"pessoa mudou de situação e ficou de fora.","pessoas mudaram de situação e ficaram de fora.")].filter(Boolean).join(" ")});
    filtrar("todas");repetir(vez+1);aoIniciar();
  }
  return <Quadro titulo="Quem pode receber hoje" justo descricao="No máximo uma carta por pessoa. O servidor confere tudo de novo antes de cada envio."
    acoes={filtro!=="puladas"&&vistos.length>0&&(confirmar
      ?<><button type="button" className="pn-botao" disabled={iniciando} onClick={()=>void enviar()}><Send size={15} aria-hidden="true"/>{iniciando?"Iniciando…":"Confirmar "+plural(vistos.length,"envio","envios")}</button>
        <button type="button" className="pn-botao contorno" disabled={iniciando} onClick={()=>pedir(false)}>Voltar</button></>
      :<button type="button" className="pn-botao" disabled={!!impede} onClick={()=>{dizer(null);pedir(true)}}><Send size={15} aria-hidden="true"/>Enviar {filtro==="todas"?"todas":"estas"} ({numero(vistos.length)})</button>)}>
    <div role="status">{recado&&<div className="pn-folga"><Faixa tom={recado.erro?"erro":"neutro"}>{recado.texto}</Faixa></div>}</div>
    {impede&&impede!=="desligado"&&<div className="pn-folga"><Faixa tom="aviso">{dito(impede)}</Faixa></div>}
    {vista.prontas.length>0&&<Escolha rotulo="Cenário" valor={filtro} mudar={v=>{filtrar(v);pedir(false)}} opcoes={[["todas","Todas",valem.length] as const,...tipos.map(c=>[c.id,c.titulo,valem.filter(x=>x.tipo===c.id).length] as const),...(fora.length?[["puladas","Puladas",fora.length] as const]:[])]}/>}
    {filtro!=="todas"&&filtro!=="puladas"&&<p className="pn-mudo pn-folga">{cenario(filtro).descricao}</p>}
    {vista.prontas.length===0?<Vazio titulo="Ninguém para hoje.">Quando alguém entrar em um dos cenários, aparece aqui.</Vazio>:
    <Tabela key={filtro} rotulo="Candidatas" linhas={vistos} chave={x=>x.pessoa.id} vazio="Nenhuma carta nesta seleção." colunas={[
      {titulo:"Pessoa",celula:x=><Quem nome={x.pessoa.nome} email={x.pessoa.email}/>},
      {titulo:"Carta",principal:true,celula:x=><><strong>{textoDe(x).assunto}</strong><small>{cenario(x.tipo).titulo}{textos[x.pessoa.id]?", alterada por você":""}</small></>},
      {titulo:"Ações",principal:true,celula:x=><div className="pn-acoes pn-na-linha"><button type="button" className="pn-botao contorno" onClick={()=>abrir(x)} aria-label={"Ver a carta de "+(x.pessoa.nome??x.pessoa.email)}>Ver</button>
        <button type="button" className="pn-botao contorno" onClick={()=>marcar(x.pessoa.id)} aria-label={(puladas.includes(x.pessoa.id)?"Incluir ":"Pular ")+(x.pessoa.nome??x.pessoa.email)}>{puladas.includes(x.pessoa.id)?"Incluir":"Pular hoje"}</button></div>}]}/>}
    {motivos.length>0&&<details className="pn-dados pn-folga"><summary>Quem ficou de fora hoje</summary><div><table><tbody>{motivos.map(([m,q])=><tr key={m}><th scope="row">{motivoDe(m)}</th><td>{numero(q)}</td></tr>)}</tbody></table></div></details>}
    {aberta&&<Previa x={aberta} texto={textoDe(aberta)} cond={cond} editada={!!textos[aberta.pessoa.id]} fechar={()=>abrir(null)}
      guardar={t=>{editar(({[aberta.pessoa.id]:_,...resto})=>t?{...resto,[aberta.pessoa.id]:t}:resto)}}/>}
  </Quadro>;
}
function Previa({x,texto,cond,editada,guardar,fechar}:{x:Pronta;texto:Texto;cond:Condicoes;editada:boolean;guardar:(t:Texto|null)=>void;fechar:()=>void}){
  const [rascunho,mudar]=useState(texto),[outra,girar]=useState(1);
  const ruim=conferirTexto(rascunho),mudou=rascunho.assunto!==texto.assunto||rascunho.corpo!==texto.corpo,c=cenario(x.tipo);
  return <Gaveta titulo="Carta" fechar={fechar}><div className="pn-ficha">
    <div><Quem nome={x.pessoa.nome} email={x.pessoa.email}/></div>
    <p className="pn-mudo"><b>{c.titulo}.</b> {c.descricao} Tipo: {CATEGORIAS[c.categoria][0]}.</p>
    <iframe className="pn-carta" title="Prévia da carta" sandbox="" srcDoc={montar(x.pessoa.nome,rascunho,c.categoria,SAIR).html}/>
    <label className="pn-campo">Assunto<input value={rascunho.assunto} maxLength={120} onChange={e=>mudar({...rascunho,assunto:e.target.value})}/></label>
    <label className="pn-campo">Texto<textarea rows={10} value={rascunho.corpo} maxLength={6000} onChange={e=>mudar({...rascunho,corpo:e.target.value})}/></label>
    <p className="pn-mudo">A saudação, a assinatura e o rodapé entram sozinhos. Link no formato [texto](endereço), só para o próprio site.</p>
    {ruim&&<Faixa tom="erro">{ruim}</Faixa>}
    <div className="pn-acoes">
      <button type="button" className="pn-botao" disabled={!!ruim||!mudou} onClick={()=>{guardar(rascunho);fechar()}}>Usar este texto</button>
      <button type="button" className="pn-botao contorno" onClick={()=>{mudar(escrever(x.pessoa,x,cond,outra));girar(outra+1)}}><Shuffle size={15} aria-hidden="true"/>Outra versão</button>
      {editada&&<button type="button" className="pn-botao contorno" onClick={()=>{guardar(null);fechar()}}>Desfazer mudanças</button>}
    </div></div></Gaveta>;
}

export function EnviosDeCartas(){
  const vista=usarFonte("cartas");
  if(vista.estado!=="pronto"||!vista.dados.envios.length)return null;
  return <Quadro titulo="Envios de cartas" descricao="Os últimos dias em que alguém da equipe iniciou um envio." justo><Tabela rotulo="Envios de cartas" linhas={vista.dados.envios} chave={e=>e.dia} colunas={[
    {titulo:"Dia",celula:e=><strong>{curto(e.dia)}</strong>},
    ...([["enviado","Enviadas"],["adiado","Não saíram"],["falhou","Falharam"],["incerto","Incertas"]] as const).map(([s,titulo])=>({titulo,numero:true,celula:(e:CartasPainel["envios"][number])=>numero(e.contagem[s]??0)}))]}/></Quadro>;
}

export function RegrasDasCartas(){
  return <Mostrar vista={usarFonte("cartas")} promessa={{oque:"Chaves do envio de cartas",itens:["Ligar e desligar todas as cartas","Ligar e desligar os convites para assinar"]}}>{c=><Chaves inicial={c}/>}</Mostrar>;
}
function Chaves({inicial}:{inicial:CartasPainel}){
  const {painel,ocupado,falhou,comandar}=usarCartas(inicial);
  const chave=(nome:string,texto:string,valor:boolean,acao:[ComandoCartas,ComandoCartas])=><label className="pn-marcar"><input type="checkbox" checked={valor} disabled={ocupado} onChange={()=>void comandar(valor?acao[1]:acao[0])}/><span><b>{nome}</b><small>{texto}</small></span></label>;
  return <Quadro titulo="Chaves" descricao={painel.mudou?"Última mudança em "+dataHora(painel.mudou)+".":"As duas nascem desligadas."}>
    {falhou&&<Faixa tom="erro">Não foi possível concluir. Confira a conexão e tente de novo.</Faixa>}
    <div className="pn-pilha">
      {chave("Envio de cartas","Ligada, os avisos de fim do Pix saem sozinhos, das 8h às 20h. As outras cartas continuam esperando alguém iniciar. Desligada, a fila para na hora.",painel.ligado,["ligar","desligar"])}
      {chave("Convites para assinar","Só para quem ligou as novidades na própria conta, e só com a venda aberta no servidor.",painel.convites,["convites_ligar","convites_desligar"])}
      <p className="pn-mudo">Relógio da fila: {painel.visto?"respondeu "+haQuanto(painel.visto)+".":"ainda não respondeu. Veja a instalação em docs/emails/PED.md."}</p>
    </div></Quadro>;
}
export function CatalogoDeCartas(){
  const [aberto,abrir]=useState<Tipo>("boas_vindas"),[versao,trocar]=useState("v1"),agora=useMemo(()=>new Date(),[]);
  const [busca,buscar]=useState(""),c=cenario(aberto),carta=previaExemplo(aberto,versao,agora),achados=CENARIOS.filter(x=>texto([x.titulo,x.descricao,CATEGORIAS[x.categoria][0]].join(" ")).includes(texto(busca)));
  return <>
    <Quadro titulo="Cartas aos estudantes" descricao="Os textos, com uma pessoa inventada. No envio, cada pessoa recebe uma versão que ainda não recebeu." justo><div className="pn-filtros"><Busca rotulo="Buscar carta" valor={busca} mudar={buscar}/></div><div className="pn-caixa modelos">
      <ul>{!achados.length&&<li className="pn-folga pn-mudo">Nenhuma carta com esse texto.</li>}{achados.map(x=><li key={x.id}><button type="button" aria-pressed={x.id===aberto} onClick={()=>{abrir(x.id);trocar("v1")}}><span><b>{x.titulo}</b><small>{x.descricao}</small></span></button></li>)}</ul>
      <article><Escolha rotulo="Versão" valor={versao} mudar={trocar} opcoes={versoes(aberto).map((v,i)=>[v,"Versão "+(i+1)] as const)}/>
        <small className="pn-mudo">Assunto. Tipo: {CATEGORIAS[c.categoria][0]}</small><h3>{carta.assunto}</h3><iframe title={"Prévia: "+c.titulo} sandbox="" srcDoc={carta.html}/></article>
    </div></Quadro>
    <Quadro titulo="Regras do envio"><ul className="pn-regras">
      <li>Uma carta por pessoa por dia. Quando cabe mais de uma, vale a ordem da lista acima.</li>
      <li>Pelo menos 48 horas entre duas cartas e no máximo 3 em 14 dias. Os avisos de fim do Pix ficam fora dessa conta. O resumo do mês não espera, mas conta.</li>
      <li>A mesma carta não se repete para o mesmo motivo. Sobre pausa no estudo, no máximo uma em 30 dias.</li>
      <li>Conta da equipe, de teste, suspensa ou sem e-mail confirmado não recebe.</li>
      <li>Cada pessoa escolhe os tipos que quer receber em Minha página, ou pelo link no fim de cada carta.</li>
      <li>Recibos, cancelamentos, devoluções e respostas do suporte não passam por aqui e não dependem destas regras.</li>
    </ul></Quadro></>;
}
