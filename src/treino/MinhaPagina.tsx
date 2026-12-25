import {Medal} from "lucide-react";
import {usarCompra} from "../vendas/usarCompra";
import {DadosAssinatura,SeloPlano} from "../vendas/DadosAssinatura";
import {usarMeuAcesso,semLimite} from "./cota";
import {useEffect,useId,useRef,useState,type ReactNode} from "react";
import {ArrowLeft,ArrowRight,Award,BookOpen,CalendarDays,ChartNoAxesColumn,Check,ChevronDown,ChevronLeft,ChevronRight,Download,Flame,History,Moon,
  SlidersHorizontal,Sun,Target,UserRound} from "lucide-react";
import {Trophy,Smartphone,ShieldCheck,FileText} from "lucide-react";
import {Documentos,EntrarNaSecao,MeuRanking,TetoRevisao} from "./minha/Secoes";
import {amigos,nomes,useTurma} from "../componentes/Turma";
import {META_STREAK_DIARIA} from "../estado/streak";
import {useRota} from "../rota";
import {chaveDoDia,diaDaSemana,somarDias} from "../util/dia";
import {Backup} from "./Backup";
import MinhaConta from "./MinhaConta";
import {SairDaConta} from "./SairDaConta";
import {usarAdministrador} from "../admin/questoes/administrador";
import {PreferenciasEmail} from "./PreferenciasEmail";
import {usarMeta,usarSituacao} from "./situacaoConta";
import {escolherNome} from "./nome";
import {formacao} from "./formacao";
import {Conta} from "./Conta";
import {FAMILIAS,NIVEIS,proximoEmblema,usarAlbum,usarVitrine,type Album,type Item} from "./conquistas/album";
import {Barra,Medalha,Pose} from "./conquistas/Medalha";
import {contaDoEstudo,gravar,ler} from "./historico";
import {ETAPAS,PROVAS,usarPerfil,type Perfil} from "./minha/perfil";
import {chaveRitmo,dataValida,duracao,lerPlano} from "./ritmo";
import {espacos,FONTE,opcoes,usarPreferenciasSessao} from "./sessao/preferencias";
import type {Dados,PainelProps,Questao} from "./tipos";
import "./minha-pagina.css";

type Props=PainelProps & {salvar?:(acao:(d:Dados)=>Dados)=>boolean};
const SECOES=[
  ["perfil",UserRound,"Perfil","Nome, formação e objetivo de estudo."],
  ["assinatura",Medal,"Assinatura e pagamentos","Plano, renovação e reembolso."],
  ["preferencias",SlidersHorizontal,"Preferências","Tema, movimento, tamanho do texto e avisos."],
  ["ranking",Trophy,"Ranking e privacidade","Apelido, participação e emblemas."],
  ["aparelhos",Smartphone,"Aparelhos e sincronização","Progresso na nuvem e saída da conta."],
  ["seguranca",ShieldCheck,"Login e segurança","Senha e e-mail de acesso."],
  ["historico",History,"Histórico","Sessões e dias de estudo neste aparelho."],
  ["dados",Download,"Dados e backup","Exportação e cópia do histórico."],
  ["termos",FileText,"Termos e privacidade","Documentos e exclusão da conta."]
] as const;
type Secao=typeof SECOES[number][0];
const n=(v:number)=>v.toLocaleString("pt-BR");
const dias=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
const dataCurta=(chave:string)=>chave.slice(8)+"/"+chave.slice(5,7);
const dataLonga=(chave:string)=>new Date(chave+"T12:00:00Z").toLocaleDateString("pt-BR",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
function tempo(segundos:number){
  const min=Math.round(segundos/60);
  return min<60?min+" min":Math.floor(min/60)+"h"+String(min%60).padStart(2,"0");
}
function prazo(ate:number|null){
  return ate===null?"":ate<0?"A data da prova já passou":ate===0?"A prova é hoje":ate===1?"A prova é amanhã":"Faltam "+n(ate)+" dias para a prova";
}

export function Interruptor({ligado,aoMudar,children,detalhe}:{ligado:boolean;aoMudar:(v:boolean)=>void;children:ReactNode;detalhe?:ReactNode}){
  const id=useId();
  return <div className="cad-pref">
    <label className="cad-pref__texto" htmlFor={id}><span>{children}</span>{detalhe&&<small>{detalhe}</small>}</label>
    <label className="cad-interruptor"><input id={id} type="checkbox" role="switch" checked={ligado} onChange={e=>aoMudar(e.target.checked)}/><span aria-hidden="true"/></label>
  </div>;
}
export const Cabeca=({icone:Icone,titulo,texto}:{icone:typeof UserRound;titulo:string;texto:string})=>
  <header className="cad-cartao__cabeca"><span className="cad-icone"><Icone size={18}/></span><div><h2>{titulo}</h2><p>{texto}</p></div></header>;

/** Os selos da caderneta: seis por folha, com o que falta para o escolhido. */
function Selos({album,iniciar,questoes,dados}:{album:Album;iniciar:Props["iniciar"];questoes:Questao[];dados:Dados}){
  const porFolha=6;
  const lista=FAMILIAS.flatMap(f=>f.ids.map(id=>album.emblemas.find(e=>e.id===id)!)).filter(e=>e&&(e.ganhou||!e.secreta));
  const ganhos=album.emblemas.filter(e=>e.ganhou).length;
  const alvo=Math.max(0,lista.indexOf(proximoEmblema(album.emblemas)??lista[lista.length-1]));
  const [escolha,escolher]=useState<number|null>(null);
  const indice=Math.min(escolha??alvo,lista.length-1),atual=lista[indice];
  const folhas=Math.ceil(lista.length/porFolha),folha=Math.floor(indice/porFolha),inicio=folha*porFolha;
  const feitos=new Set(dados.historico.map(t=>t.id));
  const novas=questoes.filter(q=>q.prova.tipo==="objetiva"&&q.gabarito&&!feitos.has(q.id)).slice(0,10).map(q=>q.id);
  return <section className="cad-folha cad-selos" aria-label="Meus selos" tabIndex={-1}>
    <div className="cad-rubrica"><span>Emblemas da Turma</span><span>{ganhos} de {album.emblemas.length}</span></div>
    <header className="cad-titulo">
      <h2>Meus selos</h2>
      <div className="cad-folhear">
        <button type="button" aria-label="Selos anteriores" disabled={!folha} onClick={()=>escolher(inicio-porFolha)}><ChevronLeft size={16}/></button>
        <span>{folha+1} / {folhas}</span>
        <button type="button" aria-label="Próximos selos" disabled={folha===folhas-1} onClick={()=>escolher(inicio+porFolha)}><ChevronRight size={16}/></button>
      </div>
    </header>
    <div className="cad-colecao" key={folha}>
      {lista.slice(inicio,inicio+porFolha).map((e,i)=><button key={e.id} type="button" aria-pressed={indice===inicio+i} data-ganho={e.ganhou}
        aria-label={e.nome+", "+(e.ganhou?"conquistado":e.emBreve?"em breve":"a conquistar")} onClick={()=>escolher(inicio+i)}>
        <Medalha id={e.id} tamanho={68} bloqueada={!e.ganhou}/>
        <span>{e.ganhou?<><Check size={13}/>Meu</>:e.emBreve?"Em breve":n(Math.min(e.valor,e.meta))+" / "+n(e.meta)}</span>
      </button>)}
    </div>
    <div className="cad-escriva" aria-live="polite">
      <Pose pose={atual.ganhou?"trofeu":escolha===null?"estudando":"pensando"} tamanho={84}/>
      <div><div className="cad-marco">
          <strong>{atual.nome}</strong>
          {indice===alvo?<span>{atual.ganhou?"Coleção completa":atual.emBreve?"Em breve":n(atual.valor)+" / "+n(atual.meta)}</span>:
            <button type="button" onClick={()=>escolher(null)}>Próximo selo</button>}
        </div>
        <p>{atual.ganhou?"Selo conquistado. "+atual.descricao:atual.descricao}</p>
        {!atual.emBreve&&<progress aria-label={"Progresso para "+atual.nome} max={atual.meta} value={Math.min(atual.valor,atual.meta)}/>}
      </div>
    </div>
    <div className="cad-links">
      {novas.length>0&&<button type="button" className="cad-ver" onClick={()=>iniciar(novas,"treino")}><Target size={15}/>Treinar {novas.length} {novas.length===1?"nova":"novas"}</button>}
      <a className="cad-ver" href="#/conquistas">Conquistas <ChevronRight size={14}/></a>
    </div>
  </section>;
}

/** Doze semanas de estudo, um quadradinho por dia (o mais claro é dia sem resposta). */
function Constancia({porDia,hoje}:{porDia:Map<string,number>;hoje:string}){
  const fim=somarDias(hoje,6-diaDaSemana(hoje)),total=84;
  const celulas=Array.from({length:total},(_,i)=>{
    const data=somarDias(fim,i-total+1),q=porDia.get(data)??0;
    return {data,q,futuro:data>hoje,nivel:q>=META_STREAK_DIARIA*3?3:q>=META_STREAK_DIARIA?2:q?1:0};
  });
  const ativos=celulas.filter(c=>c.q>=META_STREAK_DIARIA).length;
  return <figure className="cad-grade-dias">
    <div role="img" aria-label={`Últimas 12 semanas: ${ativos} ${ativos===1?"dia":"dias"} com a meta de ${META_STREAK_DIARIA} respostas.`}>
      {celulas.map(c=><i key={c.data} data-nivel={c.nivel} data-futuro={c.futuro||undefined} data-hoje={c.data===hoje||undefined}
        title={c.futuro?undefined:dataCurta(c.data)+": "+c.q+(c.q===1?" resposta":" respostas")}/>)}
    </div>
    <figcaption><span>12 semanas · {ativos} {ativos===1?"dia":"dias"} com a meta</span>
      <span className="cad-legenda" aria-hidden="true">menos<i data-nivel="0"/><i data-nivel="1"/><i data-nivel="2"/><i data-nivel="3"/>mais</span></figcaption>
  </figure>;
}

function FormPerfil({perfil,salvar,album,conta}:{conta:boolean;perfil:Perfil;salvar:(p:Perfil)=>boolean;album:Album}){
  const {guia,acompanhar}=useTurma();
  const [rascunho,editar]=useState(perfil);
  const plano=lerPlano();
  const [data,datar]=useState(plano.dataProva);
  const [estado,marcar]=useState<"parado"|"salvo"|"erro"|"data">("parado");
  const hoje=chaveDoDia(album.agora);
  const mudou=(!conta&&JSON.stringify(rascunho)!==JSON.stringify(perfil))||data!==plano.dataProva;
  function enviar(e:React.FormEvent){
    e.preventDefault();
    if(data&&(!dataValida(data)||data<hoje||data>somarDias(hoje,730))){marcar("data");return}
    let ok=conta||salvar(rascunho);
    if(data!==plano.dataProva){
      // Só a data muda: o restante do plano do cronograma fica como está.
      const bruto=ler<Record<string,unknown>|null>(chaveRitmo,null);
      ok=gravar(chaveRitmo,{...(bruto&&typeof bruto==="object"&&!Array.isArray(bruto)?bruto:{}),dataProva:data})&&ok;
      album.recarregar();
    }
    marcar(ok?"salvo":"erro");
  }
  const campo=(parte:Partial<Perfil>)=>{editar({...rascunho,...parte});marcar("parado")};
  return <form className="cad-cartao" onSubmit={enviar} noValidate>
    <Cabeca icone={UserRound} titulo={conta?"Cronograma e companhia":"Perfil"} texto="Estas escolhas ficam neste aparelho."/>
    {!conta&&<fieldset className="cad-grupo">
      <legend>Quem estuda</legend>
      <label className="cad-campo">Nome ou apelido<input value={rascunho.nome} maxLength={40} autoComplete="nickname" placeholder="Como a Turma chama você" onChange={e=>campo({nome:e.target.value})}/></label>
      <label className="cad-campo">Etapa<select value={rascunho.etapa} onChange={e=>campo({etapa:e.target.value})}><option value="">Prefiro não dizer</option>{ETAPAS.map(x=><option key={x}>{x}</option>)}</select></label>
    </fieldset>}
    <fieldset className="cad-grupo">
      <legend>Prova alvo</legend>
      {!conta&&<label className="cad-campo">Prova<select value={rascunho.prova} onChange={e=>campo({prova:e.target.value})}><option value="">Ainda não escolhi</option>{PROVAS.map(x=><option key={x}>{x}</option>)}</select></label>}
      <label className="cad-campo">Data da prova<input type="date" min={hoje} max={somarDias(hoje,730)} value={data} aria-invalid={estado==="data"} onChange={e=>{datar(e.target.value);marcar("parado")}}/></label>
      <p className="cad-nota">A data é a mesma do cronograma: mudar aqui reorganiza o plano de lá. Confira a data oficial no edital da sua prova.</p>
      {estado==="data"&&<p className="cad-nota cad-nota--erro" role="alert">Escolha uma data entre hoje e os próximos dois anos, ou deixe em branco.</p>}
    </fieldset>
    <fieldset className="cad-grupo">
      <legend>Companhia</legend>
      <div className="cad-avatares" role="group" aria-label="Personagem que acompanha você">
        {amigos.map(a=><button key={a} type="button" aria-pressed={guia===a} onClick={()=>acompanhar(a)}><Pose quem={a} pose="retrato" tamanho={84}/><span>{nomes[a]}</span></button>)}
      </div>
      <p className="cad-nota">Quem você escolher aparece na sua ficha e passeia com você pelo site. Vale na hora.</p>
    </fieldset>
    <div className={"cad-salvar"+(mudou?" cad-salvar--pendente":"")}>
      <p aria-live="polite">{estado==="salvo"&&!mudou?<><Check size={14}/> Alterações salvas neste aparelho.</>:estado==="erro"?"O navegador não deixou salvar. Libere espaço e tente de novo.":mudou?"Há alterações ainda não salvas.":"Tudo salvo."}</p>
      <button className="botao principal" type="submit" disabled={!mudou}>{conta?"Salvar data":"Salvar perfil"}</button>
    </div>
  </form>;
}

function Preferencias({album}:{album:Album}){
  const {escuro,trocar,pausa,parar,guia,acompanhar}=useTurma();
  const {prefs,alternar,ajustar,espacar}=usarPreferenciasSessao();
  const ir=(alvo:string)=>{const d=document.getElementById("cad-"+alvo);d?.focus({preventScroll:true});d?.scrollIntoView({block:"start"})};
  return <div className="cad-pilha">
    <nav className="cad-sumario" aria-label="Ir para uma preferência">
      {([["aparencia","Aparência"],["leitura","Questões"],["avisos","Avisos"]] as const).map(([alvo,titulo])=><button type="button" key={alvo} onClick={()=>ir(alvo)}>{titulo}</button>)}
    </nav>
    <section id="cad-aparencia" tabIndex={-1} className="cad-cartao">
      <Cabeca icone={Sun} titulo="Aparência" texto="Tema e movimento neste aparelho. Vale na hora."/>
      <div className="cad-opcao"><span className="cad-opcao__rotulo" id="cad-tema">Tema</span>
        <div className="cad-seg" role="group" aria-labelledby="cad-tema">
          <button type="button" aria-pressed={!escuro} onClick={()=>{if(escuro)trocar()}}><Sun size={15}/> Dia</button>
          <button type="button" aria-pressed={escuro} onClick={()=>{if(!escuro)trocar()}}><Moon size={15}/> Noite</button>
        </div></div>
      <div className="cad-opcao"><span className="cad-opcao__rotulo" id="cad-companhia">Companhia</span>
        <div className="cad-seg" role="group" aria-labelledby="cad-companhia">
          {amigos.map(a=><button type="button" key={a} aria-pressed={guia===a} onClick={()=>acompanhar(a)}>{nomes[a]}</button>)}
        </div></div>
      <Interruptor ligado={pausa} aoMudar={parar} detalhe="A Turma fica parada e as páginas abrem sem animação.">Reduzir movimento</Interruptor>
    </section>
    <section id="cad-leitura" tabIndex={-1} className="cad-cartao">
      <Cabeca icone={BookOpen} titulo="Questões" texto="Como as questões aparecem no treino e no simulado."/>
      <TetoRevisao recarregar={()=>album.recarregar()}/>
      <div className="cad-opcao"><span className="cad-opcao__rotulo">Espaçamento das questões</span>
        <div className="cad-seg" role="group" aria-label="Espaçamento das questões">
          {(Object.keys(espacos) as (keyof typeof espacos)[]).map(k=><button key={k} type="button" aria-pressed={prefs.espaco===k} onClick={()=>espacar(k)}>{espacos[k]}</button>)}
        </div>
      </div>
      <label className="cad-opcao cad-opcao--faixa"><span className="cad-opcao__rotulo">Tamanho do texto <output>{prefs.fonte}%</output></span>
        <input type="range" min={FONTE.min} max={FONTE.max} step={FONTE.passo} value={prefs.fonte} onChange={e=>ajustar(+e.target.value)}/></label>
      <aside className="cad-amostra">
        <strong>Prévia</strong>
        <p style={{fontSize:prefs.fonte+"%"}}>O enunciado das questões aparece neste tamanho.</p>
        <span style={{fontSize:prefs.fonte+"%"}}><b>A</b> As alternativas acompanham o mesmo ajuste.</span>
      </aside>
      <div className="cad-prefs">{(Object.keys(opcoes) as (keyof typeof opcoes)[]).map(k=><Interruptor key={k} ligado={prefs[k]} aoMudar={()=>alternar(k)}>{opcoes[k]}</Interruptor>)}</div>
    </section>
    <section id="cad-avisos" tabIndex={-1} className="cad-cartao">
      <Cabeca icone={Award} titulo="Avisos" texto="Um cartão pequeno no canto da tela quando você ganha um emblema."/>
      <Interruptor ligado={album.avisos} aoMudar={album.ligarAvisos} detalhe="Nunca aparece com uma questão aberta. Desligado, os emblemas continuam entrando no armário.">Avisar quando eu conquistar um emblema</Interruptor>
    </section>
  </div>;
}

function Historico({album}:{album:Album}){
  const hoje=chaveDoDia(album.agora);
  const ultimos=Array.from({length:14},(_,i)=>somarDias(hoje,-i)).map(data=>({data,q:album.porDia.get(data)??0}));
  const maior=Math.max(1,...ultimos.map(d=>d.q));
  const sessoes=album.historico;
  return <div className="cad-pilha">
    <section className="cad-cartao">
      <Cabeca icone={History} titulo="Sessões" texto="As últimas sessões personalizadas guardadas neste navegador."/>
      {sessoes.length?<ul className="cad-sessoes">{sessoes.slice(0,12).map(({rodada:r,estado:e})=>{
        const feitas=e?r.ids.filter(id=>e.itens?.[id]?.valor?.trim()).length:0;
        return <li key={r.chave}><a href={"#/sessao/"+r.chave}>
          <span><strong>{r.titulo}</strong><small>{r.modo==="simulado"?"Simulado":"Treino"} · {new Date(r.inicio).toLocaleDateString("pt-BR")} · {feitas} de {r.ids.length} respondidas</small></span>
          <em data-fim={!!e?.fim}>{e?.fim?"Ver resultado":"Continuar"}</em><ChevronRight size={16}/></a></li>})}</ul>:
        <p className="cad-nota">Nenhuma sessão por aqui ainda. <a href="#/treinar">Montar o primeiro treino</a></p>}
      <ul className="cad-links-lista"><li><a href="#/treinar/historico"><History size={17}/><span><strong>Todas as sessões</strong><small>Inclui os cadernos por prova que você abriu.</small></span><ChevronRight size={16}/></a></li></ul>
    </section>
    <section className="cad-cartao">
      <Cabeca icone={CalendarDays} titulo="Últimos 14 dias" texto={`Respostas por dia, no horário de Brasília. A meta diária é de ${META_STREAK_DIARIA}.`}/>
      <ol className="cad-dias">{ultimos.map(d=><li key={d.data} data-meta={d.q>=META_STREAK_DIARIA}>
        <span>{d.data===hoje?"Hoje":dias[diaDaSemana(d.data)]+" "+dataCurta(d.data)}</span>
        <span className="cad-dias__barra"><i style={{width:d.q/maior*100+"%"}}/></span><b>{d.q}</b></li>)}</ol>
    </section>
  </div>;
}

export function MinhaPagina({dados,questoes,iniciar,salvar}:Props){
  const rota=useRota();
  const secao=SECOES.find(s=>s[0]===rota[1])?.[0] as Secao|undefined;
  const {guia}=useTurma();
  const album=usarAlbum(dados,questoes);
  const {perfil:local,salvar:salvarPerfil}=usarPerfil();
  const ativa=usarSituacao()==="ativa";
  const meta=usarMeta();
  const perfil=ativa?{nome:escolherNome(meta,""),...formacao(meta.ped_formacao)}:local;
  const {vitrine}=usarVitrine(album.emblemas);
  const [indice,abrirIndice]=useState(false);
  const mesa=useRef<HTMLDivElement>(null);
  useEffect(()=>abrirIndice(false),[secao]);
  const {plano,pendente,sequencia,semana,numeros,emblemas}=album;
  const dia=plano.dias[0];
  const lote=dia?[...dia.revisar,...dia.novas]:[];
  const rodada=pendente?.rodada;
  const destino=rodada?.chave.startsWith("prova-")?"#/treinar/"+rodada.chave.slice(6):"#/sessao/"+rodada?.chave;
  const dataProva=lerPlano().dataProva;
  const proximo=proximoEmblema(emblemas);
  const ganhos=emblemas.filter(e=>e.ganhou).length;
  const hoje=chaveDoDia(album.agora);
  const livroSalvo=ler<{id:string;titulo:string}|null>("ped:livros:ultimo",null);
  const livro=typeof livroSalvo?.id==="string"&&livroSalvo.id.trim()&&typeof livroSalvo.titulo==="string"&&livroSalvo.titulo.trim()?livroSalvo:null;
  const lidos=ler<string[]>("ped:livros:lidos",[]);
  const erros=Array.from(plano.grupos.values()).reduce((s,g)=>s+g.erros,0);
  const reforco=[...plano.grupos.values()].filter(t=>t.erros>0&&t.nome!=="Sem classificação").sort((a,b)=>b.erros-a.erros)[0];
  const objetivo=[perfil.prova||"Preparação para o TEP",prazo(plano.ate)].filter(Boolean).join(" · ");
  const acao=rodada?<a className="botao principal" href={destino}>Retomar {rodada.modo} <ArrowRight size={18}/></a>:
    lote.length?<button className="botao principal" type="button" onClick={()=>iniciar(lote,"treino")}>Começar treino de hoje <ArrowRight size={18}/></button>:
    <a className="botao principal" href={dataProva?"#/treinar":"#/minha-pagina/perfil"}>{dataProva?"Montar um treino":"Definir a data da prova"} <ArrowRight size={18}/></a>;
  // Como no Orto: só aparece para quem o servidor confirma. O painel e os dados dele têm a própria trava no servidor.
  const admin=usarAdministrador();
  const compra=usarCompra(),acesso=usarMeuAcesso();
  const proxima=SECOES[SECOES.findIndex(s=>s[0]===secao)+1];
  const titulo=SECOES.find(s=>s[0]===secao)?.[2];

  return <article className="cad">
    {!secao?<header className="cad-topo">
      <div><p className="cad-selo">Minha página</p><h1>Caderneta de estudos</h1>
        <p>{[perfil.nome,objetivo].filter(Boolean).join(" · ")}</p></div>
      <div className="cad-acoes">{acao}
        {admin&&<a className="botao" href="#/admin"><ChartNoAxesColumn size={18} aria-hidden="true"/> Painel do admin</a>}
        {ativa&&<SairDaConta historico={dados.historico}/>}</div>
    </header>:<header className="cad-cabeca">
      <Pose pose="retrato" tamanho={52}/>
      <div><span>Minha página</span><h1>{titulo}</h1></div>
      {ativa&&<SairDaConta historico={dados.historico}/>}
    </header>}

    <div ref={mesa} className="cad-mesa">
      <nav className="cad-indice" aria-label="Seções da minha página" onKeyDown={e=>{
        if(indice&&e.key==="Escape"){abrirIndice(false);e.currentTarget.querySelector<HTMLButtonElement>(".cad-abrir")?.focus()}}}>
        <a href="#/minha-pagina" aria-current={!secao?"page":undefined}><BookOpen size={18}/>Caderneta</a>
        {!secao&&<button type="button" className="cad-ir-selos" onClick={()=>{
          const selos=mesa.current?.querySelector<HTMLElement>(".cad-selos");
          selos?.focus({preventScroll:true});
          selos?.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
        }}><Award size={16}/>Selos</button>}
        <button type="button" className="cad-abrir" aria-controls="cad-secoes" aria-expanded={indice} onClick={()=>abrirIndice(!indice)}>Seções<ChevronDown size={16}/></button>
        <div id="cad-secoes">
          {SECOES.map(([id,Icone,rotulo,descricao])=><a key={id} href={"#/minha-pagina/"+id} aria-current={secao===id?"page":undefined} title={descricao}><Icone size={17}/><span>{rotulo}</span></a>)}
          <a href="#/conquistas" title="O armário completo de emblemas."><Award size={17}/><span>Conquistas<small className="cad-nav__selo">{ganhos}/{emblemas.length}</small></span></a>
        </div>
      </nav>

      {!secao?<div className="cad-corpo" key="caderneta">
        <div className="cad-livro">
          <section className="cad-folha cad-identidade" aria-labelledby="cad-nome">
            <div className="cad-rubrica"><span>Ped Questões</span><span>Minha ficha</span></div>
            <div className="cad-pessoa">
              <a className="cad-retrato" href="#/minha-pagina/perfil" aria-label={"Sua companhia é "+nomes[guia]+". Abrir o perfil"}><Pose pose="retrato" tamanho={104}/></a>
              <div>
                <h2 id="cad-nome">{perfil.nome||"Seu perfil"}</h2>
                <SeloPlano assinatura={compra.assinatura}/>
                <p>{perfil.etapa||"Com "+nomes[guia]+" na companhia"}</p>
                {vitrine.length>0&&<span className="cad-vitrine" aria-label="Sua vitrine">{vitrine.map(id=><Medalha key={id} id={id} tamanho={34} rotulo={emblemas.find(e=>e.id===id)?.nome}/>)}</span>}
                <a className="cad-ver" href="#/minha-pagina/perfil">{perfil.nome&&perfil.etapa?"Editar meus dados":"Cadastrar meus dados"} <ChevronRight size={14}/></a>
              </div>
            </div>
            <dl className="cad-registros">
              <div><dt>Plano</dt><dd><a href="#/minha-pagina/assinatura">Dados da assinatura <ChevronRight size={14}/></a></dd></div>
              <div><dt>Etapa</dt><dd>{perfil.etapa||<a href="#/minha-pagina/perfil">Definir minha etapa</a>}</dd></div>
              <div><dt>Prova alvo</dt><dd>{perfil.prova||<a href="#/minha-pagina/perfil">Escolher a prova</a>}</dd></div>
              <div><dt>Data</dt><dd>{dataProva?<>{dataLonga(dataProva)}{plano.ate!==null&&plano.ate>=0&&<small> · {plano.ate===0?"hoje":plano.ate===1?"amanhã":"em "+n(plano.ate)+" dias"}</small>}</>:<a href="#/minha-pagina/perfil">Definir a data da prova</a>}</dd></div>
              <div><dt>Sequência</dt><dd>{sequencia.atual?<><Flame size={15} className="cad-chama"/> {sequencia.atual} {sequencia.atual===1?"dia seguido":"dias seguidos"}</>:"Comece hoje com "+META_STREAK_DIARIA+" respostas"}</dd></div>
            </dl>
            <div className="cad-metricas">
              <a href="#/desempenho" title="Ver desempenho"><b>{n(numeros.respondidas)}</b>{numeros.respondidas===1?"respondida":"respondidas"}</a>
              <a href="#/desempenho" title="Ver desempenho"><b>{numeros.acerto===null?"—":numeros.acerto+"%"}</b>de acerto</a>
              <a href="#/revisao" title="Abrir as revisões de hoje"><b>{n(dia?.revisar.length??0)}</b>para rever hoje</a>
            </div>
            <div className="cad-links">
              <a className="cad-ver" href="#/desempenho"><ChartNoAxesColumn size={15}/>Desempenho</a>
              <a className="cad-ver" href="#/minha-pagina/preferencias"><SlidersHorizontal size={15}/>Preferências</a>
            </div>
          </section>
          <Selos album={album} iniciar={iniciar} questoes={questoes} dados={dados}/>
        </div>

        <div className="cad-painel">
          <section className="cad-bloco cad-hoje" aria-labelledby="cad-hoje">
            <p className="cad-olho">{rodada?"Continuar "+rodada.modo:"Hoje"}</p>
            <h2 id="cad-hoje">{rodada?rodada.titulo:!dia?"Sem plano para hoje":dia.folga?"Hoje é dia de folga":!lote.length?"Tudo em dia":dia.final?"Revisão da reta final":"Treino de hoje"}</h2>
            <p>{rodada?"Questão "+(pendente!.estado!.pos+1)+" de "+rodada.ids.length:lote.length?dia.revisar.length+" para rever · "+dia.novas.length+" novas · cerca de "+Math.ceil(lote.length*duracao)+" min":
              "Você pode montar um treino livre ou ler um resumo."}</p>
            <div className="cad-acoes">{acao}</div>
            <ul className="cad-links-lista">
              <li><a href={livro?"#/resumos/"+encodeURIComponent(livro.id):"#/resumos"}><BookOpen size={17}/><span><strong>{livro?.titulo??"Explorar resumos"}</strong><small>{livro?"Continuar leitura":"Biblioteca do TEP"}</small></span><ChevronRight size={16}/></a></li>
              <li><a href="#/cronograma"><CalendarDays size={17}/><span><strong>Cronograma</strong><small>{prazo(plano.ate)||"Defina a data da prova para organizar as semanas"}</small></span><ChevronRight size={16}/></a></li>
              {erros>0&&<li><a href="#/erros"><Target size={17}/><span><strong>Caderno de erros</strong><small>{reforco?"Para reforçar: "+reforco.nome:n(erros)+" em aberto"}</small></span><ChevronRight size={16}/></a></li>}
            </ul>
          </section>

          <section className="cad-bloco cad-sequencia" aria-labelledby="cad-seq">
            <p className="cad-olho">Sequência e constância</p>
            <div className="cad-fogo">
              <Pose pose={sequencia.metaHojeAtingida?"festa":sequencia.emRisco?"aceno":"retrato"} tamanho={76}/>
              <div><h2 id="cad-seq"><b>{sequencia.atual}</b> {sequencia.atual===1?"dia seguido":"dias seguidos"}</h2>
                <p>{sequencia.metaHojeAtingida?"Meta de hoje cumprida.":sequencia.emRisco?"Responda "+album.faltam+" hoje para manter a sequência.":"Cinco respostas por dia mantêm a sequência."} Recorde de {sequencia.recorde} {sequencia.recorde===1?"dia":"dias"}.</p></div>
            </div>
            <ol className="cad-semana" aria-label="Respostas nos últimos sete dias">{semana.map(({data,n:q},i)=>
              <li key={data} aria-current={i===6?"date":undefined} data-meta={q>=META_STREAK_DIARIA}>
                {i===6?"Hoje":dias[diaDaSemana(data)]}<b>{q>=META_STREAK_DIARIA&&<Check aria-hidden size={13}/>}{q}</b></li>)}</ol>
            <Constancia porDia={album.porDia} hoje={hoje}/>
          </section>

          <section className="cad-bloco cad-metas" aria-labelledby="cad-metas">
            <p className="cad-olho">Metas</p>
            <h2 id="cad-metas">O que falta agora</h2>
            <ul className="cad-lista-metas">
              <li><span><strong>Meta de hoje</strong><small>{META_STREAK_DIARIA} respostas mantêm a sequência</small></span><Barra valor={sequencia.hojeContagem} meta={META_STREAK_DIARIA} rotulo="Meta de hoje"/></li>
              {album.marco&&<li><span><strong>Próximo marco</strong><small>{album.marco} dias seguidos</small></span><Barra valor={sequencia.atual} meta={album.marco} rotulo="Próximo marco de sequência"/></li>}
              <li><span><strong>Banco do TEP</strong><small>Parte das objetivas do cronograma já respondida, em %</small></span><Barra valor={plano.total?Math.floor(100*(plano.total-plano.pendentes)/plano.total):0} meta={100} rotulo="Banco do TEP, em porcentagem"/></li>
              {proximo&&<li className="cad-meta-emblema"><Medalha id={proximo.id} tamanho={44} bloqueada/><span><strong>{proximo.nome}</strong><small>Próximo emblema · {NIVEIS[proximo.nivel]}</small></span><Barra valor={proximo.valor} meta={proximo.meta} rotulo={proximo.nome}/></li>}
            </ul>
            <a className="cad-ver" href="#/cronograma">Ajustar meu ritmo no cronograma <ChevronRight size={14}/></a>
          </section>

          <section className="cad-bloco cad-numeros" aria-labelledby="cad-num">
            <p className="cad-olho">Resumo do estudo</p>
            <h2 id="cad-num">Seus números</h2>
            <dl>
              <div><dt>Questões diferentes</dt><dd>{n(numeros.respondidas)}</dd></div>
              <div><dt>Respostas ao todo</dt><dd>{n(numeros.respostas)}</dd></div>
              <div><dt>Acerto</dt><dd>{numeros.acerto===null?"—":numeros.acerto+"%"}</dd></div>
              <div><dt>Dias de estudo</dt><dd>{n(numeros.dias)}</dd></div>
              <div><dt>Tempo em questões</dt><dd>{tempo(numeros.segundos)}</dd></div>
              <div><dt>Temas visitados</dt><dd>{numeros.temas}<small> de {numeros.totalTemas}</small></dd></div>
              <div><dt>Resumos lidos</dt><dd>{n(Array.isArray(lidos)?new Set(lidos).size:0)}</dd></div>
              <div><dt>Favoritas</dt><dd>{n(new Set(dados.favoritas).size)}</dd></div>
            </dl>
            <a className="cad-ver" href="#/desempenho">Ver desempenho por tema <ChevronRight size={14}/></a>
          </section>
        </div>
        <div className="cad-links"><a className="cad-ver" href="#/provas?categoria=r4">Explorar especialidades de R4 <ChevronRight size={14}/></a>
          <a className="cad-ver" href="#/treinar?prova=todas">Treinar todas as provas juntas <ChevronRight size={14}/></a></div>
        <p className="cad-rodape">Os dias de estudo seguem o horário de Brasília. <a href="#/minha-pagina/dados">Fazer uma cópia</a></p>
      </div>:<div className="cad-edicao" key={secao}>
        <div className="cad-trilha">
          <a className="cad-ver" href="#/minha-pagina"><ArrowLeft size={16}/> Voltar à caderneta</a>
          <span>{SECOES.findIndex(s=>s[0]===secao)+1} de {SECOES.length}</span>
        </div>
        {secao==="assinatura"&&<DadosAssinatura compra={compra} livre={!!acesso&&semLimite(acesso)}/>}
        {secao==="perfil"&&<div className="cad-pilha">
          {ativa&&<MinhaConta parte="perfil"/>}
          <FormPerfil conta={ativa} perfil={perfil} salvar={salvarPerfil} album={album}/>
        </div>}
        {secao==="preferencias"&&<Preferencias album={album}/>}
        {secao==="preferencias"&&ativa&&<PreferenciasEmail/>}
        {secao==="ranking"&&<section className="cad-cartao">
          <Cabeca icone={Trophy} titulo="Seu nome na turma" texto="Participar é opcional. Só o apelido e o total de questões diferentes aparecem para a turma."/>
          {ativa?<MeuRanking key={contaDoEstudo()}/>:<EntrarNaSecao parte="ranking"/>}
          <ul className="cad-links-lista">
            <li><a href="#/ranking"><Trophy size={17}/><span><strong>Ver ranking</strong><small>Classificação geral e dos últimos 7 dias.</small></span><ChevronRight size={16}/></a></li>
            <li><a href="#/conquistas"><Award size={17}/><span><strong>Escolher meus emblemas</strong><small>Eles aparecem na sua caderneta de estudos.</small></span><ChevronRight size={16}/></a></li>
          </ul>
        </section>}
        {secao==="aparelhos"&&<section className="cad-cartao">
          <Cabeca icone={Smartphone} titulo="Este aparelho" texto="A conta fica aberta em um aparelho por vez. O treino em andamento fica neste navegador."/>
          {ativa?<><p className="cad-nota">O desempenho e os flashcards sincronizam automaticamente. Na cópia da nuvem, você decide se deseja incluir notas e favoritas.</p>
            {salvar?<div className="cad-backup"><Conta dados={dados} mapa={new Map(questoes.map(q=>[q.id,q]))} salvar={salvar}/></div>:<a href="#/desempenho">Abrir os dados do estudo</a>}</>:<EntrarNaSecao parte="aparelhos"/>}
        </section>}
        {secao==="seguranca"&&<MinhaConta parte="seguranca"/>}
        {secao==="termos"&&<div className="cad-pilha">
          <section className="cad-cartao">
            <Cabeca icone={FileText} titulo="Documentos da conta" texto="Consulte as regras do site e escolha como cuidar dos seus dados."/>
            <Documentos versao={ativa?meta.termos_versao:undefined}/>
          </section>
          {ativa&&<MinhaConta parte="termos"/>}
        </div>}
        {secao==="historico"&&<Historico album={album}/>}
        {secao==="dados"&&<section className="cad-cartao">
          <Cabeca icone={Download} titulo="Dados e backup" texto="Faça uma cópia do histórico deste navegador."/>
          <p className="cad-nota">Respostas, favoritas e anotações entram no arquivo. As preferências, os grifos e as sessões abertas ficam neste aparelho.</p>
          {salvar?<div className="cad-backup"><Backup dados={dados} mapa={new Map(questoes.map(q=>[q.id,q]))} salvar={salvar} aberto/><Conta dados={dados} mapa={new Map(questoes.map(q=>[q.id,q]))} salvar={salvar}/></div>:
            <p className="cad-nota">A cópia do histórico fica em <a href="#/desempenho">Desempenho</a>.</p>}
          <ul className="cad-links-lista">
            <li><a href="#/minha-pagina/seguranca"><ShieldCheck size={17}/><span><strong>Login e segurança</strong><small>Trocar a senha ou o e-mail de acesso.</small></span><ChevronRight size={16}/></a></li>
            <li><a href="#/minha-pagina/termos"><FileText size={17}/><span><strong>Termos e privacidade</strong><small>Documentos e exclusão da conta.</small></span><ChevronRight size={16}/></a></li>
            <li><a href="#/desempenho"><ChartNoAxesColumn size={17}/><span><strong>Desempenho</strong><small>Seus números por tema e por prova.</small></span><ChevronRight size={16}/></a></li>
            <li><a href="#/revisao"><CalendarDays size={17}/><span><strong>Minha revisão</strong><small>As questões que voltam para você rever.</small></span><ChevronRight size={16}/></a></li>
          </ul>
        </section>}
        {secao==="dados"&&ativa&&<MinhaConta parte="dados"/>}
        <nav className="cad-outras" aria-label="Outras seções">
          <a className="cad-ver" href="#/minha-pagina"><BookOpen size={16}/>Minha página</a>
          {proxima&&<a className="cad-ver" href={"#/minha-pagina/"+proxima[0]}>{proxima[2]}<ArrowRight size={16}/></a>}
        </nav>
      </div>}
    </div>
  </article>;
}
