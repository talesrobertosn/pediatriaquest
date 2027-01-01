import {lerConsulta} from "../../rota";
import {useEffect,useMemo,useState,type ReactNode} from "react";
import {ArrowDown,ArrowUp,Download,ExternalLink,Pencil} from "lucide-react";
import {acervo} from "../../treino/acervo";
import {ROTULO_MOTIVO,ehNotaRuim} from "../../treino/notasComentario";
import type {Questao} from "../../treino/tipos";
import {numero,texto} from "../indicadores";
import {baixar,taxa} from "../pessoas";
import {enderecoDe,type Parte} from "../rotas";
import {estados,pendente,selecionarRelatos,type Relato} from "../triagem";
import type {Fontes} from "../dados/fontes";
import {dataHora,haQuanto} from "../dados/tempo";
import {FACIL,filas,MINIMO_TEMA,SUSPEITA,temasFracos,type Desempenho} from "../dados/triagem";
import {usarFonte,usarGravar} from "../dados/usarFonte";
import {NotasPorFaixa,Selo as Nota} from "../NotasComentarios";
import {Barras} from "../ui/graficos";
import {Busca,Cabeca,Escolha,Faixa,Mostrar,Pares,Quadro,Selo,Tabela,Vazio,type Tom} from "../ui/kit";

/** Relatos, avaliações e as filas de qualidade do acervo (do Orto, src/admin/modulos/Triagem.tsx). */
type Avaliacao=Fontes["avaliacoes"][number];
type Info={titulo:string;trecho:string};
type Fila="relatos"|"mensagens"|"notas"|"suspeitas"|"faceis"|"temas";
const tipos:Record<string,string>={gabarito:"Gabarito",enunciado:"Enunciado",imagem:"Imagem",comentario:"Comentário",outro:"Outro"};
const tons:Record<Relato["situacao"],Tom>={aberto:"erro",visto:"aviso",resolvido:"ok",descartado:"neutro"};
const editor=(id:string)=>enderecoDe("questoes",id),comoAluno=(id:string)=>"#/questao/"+encodeURIComponent(id);
const pct=(v:number)=>Math.round(100*v)+"%";

export function Triagem({parte}:{parte:Parte}){
  const relatos=usarFonte("relatos"),avaliacoes=usarFonte("avaliacoes"),notas=usarFonte("notas"),desempenho=usarFonte("desempenho"),gravar=usarGravar("relatos");
  const [fila,abrir]=useState<Fila>(()=>lerConsulta().get("filtro")==="prioridade"?"notas":"relatos"),[minimo,exigir]=useState("5"),[questoes,receber]=useState<Map<string,Questao>>(new Map()),[lidas,ler]=usarLidas();
  useEffect(()=>{let vivo=true;acervo().then(l=>{if(vivo)receber(new Map(l.map(q=>[q.id,q])))}).catch(()=>{/* Sem o acervo, aparece o código da questão. */});return ()=>{vivo=false}},[]);
  const info=(id:string):Info=>{const q=questoes.get(id);return q?{titulo:[q.tema,q.prova.nome,"Questão "+q.numero].join(", "),trecho:(q.enunciado??"").replace(/\s+/g," ").trim()}:{titulo:id,trecho:""}};
  const f=useMemo(()=>desempenho.estado==="pronto"?filas(desempenho.dados,Number(minimo)):null,[desempenho,minimo]);
  const mensagens=avaliacoes.estado==="pronto"?avaliacoes.dados.filter(a=>a.observacao?.trim()||ehNotaRuim(a)):null;
  return <><Cabeca parte={parte}/>
    <Escolha rotulo="Filas da triagem" valor={fila} mudar={abrir} opcoes={[["relatos","Erros relatados",relatos.estado==="pronto"?relatos.dados.filter(pendente).length:undefined],["mensagens","Mensagens para ler",mensagens?.filter(a=>!lidas.has(chaveDe(a))).length],
      ["notas","Notas por faixa"],["suspeitas","Suspeitas",f?.suspeitas.length],["faceis","Fáceis demais",f?.faceis.length],["temas","Temas mais fracos"]]}/>
    {fila==="relatos"&&<Mostrar vista={relatos} promessa={{oque:"Erros relatados",itens:["O que cada pessoa apontou, com o trecho da questão","A situação de cada relato"]}}>{l=><Relatos lista={l} info={info} mudar={async(relato,nova)=>(await gravar({acao:"situacao",relato,nova})).certo}/>}</Mostrar>}
    {fila==="mensagens"&&<Mostrar vista={avaliacoes}>{()=><Mensagens lista={mensagens!} info={info} lidas={lidas} ler={ler}/>}</Mostrar>}
    {fila==="notas"&&<Mostrar vista={notas}>{l=>l.length?<div className="ped-admin"><div className="nc"><NotasPorFaixa resumos={l} recentes={avaliacoes.estado==="pronto"?avaliacoes.dados:[]} titulo={id=>info(id).titulo}/></div></div>
      :<Quadro titulo="Notas por faixa"><Vazio titulo="Ainda não chegou nenhuma nota.">Quando os estudantes derem nota aos comentários, as faixas e a distribuição aparecem aqui.</Vazio></Quadro>}</Mostrar>}
    {(fila==="suspeitas"||fila==="faceis")&&<Mostrar vista={desempenho} promessa={{oque:"Desempenho das questões",itens:["As questões que quase todo mundo erra","As que quase todo mundo acerta"]}}>{()=><Extremos lista={f![fila]} suspeitas={fila==="suspeitas"} info={info} minimo={minimo} exigir={exigir}/>}</Mostrar>}
    {fila==="temas"&&<Mostrar vista={desempenho} promessa={{oque:"Desempenho por tema",itens:["Os temas com menor acerto na primeira resposta"]}}>{l=><Temas lista={l} questoes={questoes}/>}</Mostrar>}
  </>;
}
/** A lista à esquerda e o item à direita. No celular, um embaixo do outro. */
function Mesa<T>({itens,chave,linha,detalhe,vazio}:{itens:T[];chave:(x:T)=>string;linha:(x:T)=>{titulo:string;sub:string;selo?:ReactNode};detalhe:(x:T,proximo:()=>void)=>ReactNode;vazio:string}){
  const [escolhido,escolher]=useState(""),i=Math.max(0,itens.findIndex(x=>chave(x)===escolhido)),atual=itens[i];
  if(!atual)return <Vazio titulo={vazio}/>;
  const ir=(n:number)=>{if(itens[n])escolher(chave(itens[n]))};
  return <div className="pn-caixa"><ul>{itens.slice(0,200).map(x=>{const l=linha(x);return <li key={chave(x)}><button type="button" aria-pressed={x===atual} onClick={()=>escolher(chave(x))}><span><b>{l.titulo}</b><small className="pn-corta">{l.sub}</small></span>{l.selo}</button></li>})}</ul>
    <article><div className="pn-linha"><span className="pn-mudo">{i+1} de {numero(itens.length)}</span><span className="pn-acoes"><button type="button" className="pn-botao contorno" aria-label="Anterior" disabled={!i} onClick={()=>ir(i-1)}><ArrowUp size={16} aria-hidden="true"/></button>
      <button type="button" className="pn-botao contorno" aria-label="Próximo" disabled={i>=itens.length-1} onClick={()=>ir(i+1)}><ArrowDown size={16} aria-hidden="true"/></button></span></div>{detalhe(atual,()=>ir(itens[i+1]?i+1:i-1))}</article></div>;
}
const Referencia=({id,info}:{id:string;info:(id:string)=>Info})=>{const q=info(id);return <><h3>{q.titulo}</h3>{q.trecho&&<p className="pn-mudo">{q.trecho.length>260?q.trecho.slice(0,260).replace(/\s\S*$/,"")+"…":q.trecho}</p>}</>};
const Caminhos=({id}:{id:string})=><><a className="pn-botao contorno" href={editor(id)}><Pencil size={15} aria-hidden="true"/>Editar questão</a><a className="pn-botao contorno" href={comoAluno(id)} target="_blank" rel="noopener"><ExternalLink size={15} aria-hidden="true"/>Ver como aluno</a></>;

export function Relatos({lista,info,mudar}:{lista:Relato[];info:(id:string)=>Info;mudar:(id:number,nova:Relato["situacao"])=>Promise<boolean>}){
  const [estado,mostrar]=useState("pendentes"),[tipo,filtrar]=useState(""),[busca,buscar]=useState(""),[mudando,ocupar]=useState(false),[recado,dizer]=useState<{texto:string;erro?:boolean}|null>(null);
  const aceitaVisto=lista.some(r=>r.aceita_visto),vistos=selecionarRelatos(lista,estado,tipo,busca,id=>info(id).titulo),n=(e:string)=>selecionarRelatos(lista,e,tipo,"",()=>"").length;
  async function definir(r:Relato,nova:Relato["situacao"],proximo:()=>void){
    ocupar(true);const certo=await mudar(r.id,nova);ocupar(false);
    dizer(certo?{texto:"Relato marcado como "+estados[nova].toLowerCase()+"."}:{texto:"A mudança não foi confirmada. Use Atualizar e tente de novo.",erro:true});
    if(certo)proximo();
  }
  return <Quadro titulo="Erros relatados" descricao="Até 200 relatos, com prioridade para os pendentes. Chegam pelo botão de relatar erro na questão." justo
    acoes={<button type="button" className="pn-botao contorno" disabled={!vistos.length} onClick={()=>baixar("relatos",[["Questão","Data","Situação","Tipo","Texto"],...vistos.map(r=>[r.questao,r.criado,estados[r.situacao],tipos[r.tipo]??r.tipo,r.texto])])}><Download size={16} aria-hidden="true"/>Baixar CSV</button>}>
    <div className="pn-filtros"><Busca rotulo="Buscar por questão, texto ou pessoa" valor={busca} mudar={buscar}/><label className="pn-campo">Tipo<select value={tipo} onChange={e=>filtrar(e.target.value)}><option value="">Todos</option>{Object.entries(tipos).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></div>
    <Escolha rotulo="Situação" valor={estado} mudar={mostrar} opcoes={[["pendentes","Pendentes",n("pendentes")],...(["aberto",...(aceitaVisto?["visto"]:[]),"resolvido","descartado"] as Relato["situacao"][]).map(k=>[k,estados[k],n(k)] as const),["","Todos",n("")]]}/>
    <div role="status">{recado&&<div className="pn-folga"><Faixa tom={recado.erro?"erro":"neutro"}>{recado.texto}</Faixa></div>}</div>
    <Mesa itens={vistos} chave={r=>String(r.id)} vazio="Nenhum relato nesta seleção." linha={r=>({titulo:info(r.questao).titulo,sub:(tipos[r.tipo]??r.tipo)+": "+r.texto,selo:<Selo tom={tons[r.situacao]}>{estados[r.situacao]}</Selo>})}
      detalhe={(r,proximo)=><><Referencia id={r.questao} info={info}/><blockquote className="pn-citacao">{r.texto}</blockquote>
        <Pares itens={[["Tipo",tipos[r.tipo]??r.tipo],["Situação",estados[r.situacao]],["Quem relatou",r.quem??"Conta excluída"],["Quando",dataHora(r.criado)]]}/>
        <div className="pn-acoes">{r.aceita_visto&&r.situacao==="aberto"&&<button type="button" className="pn-botao contorno" disabled={mudando} onClick={()=>void definir(r,"visto",proximo)}>Marcar como visto</button>}
          {pendente(r)?<><button type="button" className="pn-botao" disabled={mudando} onClick={()=>void definir(r,"resolvido",proximo)}>Resolver</button><button type="button" className="pn-botao contorno" disabled={mudando} onClick={()=>void definir(r,"descartado",proximo)}>Descartar</button></>
            :<button type="button" className="pn-botao contorno" disabled={mudando} onClick={()=>void definir(r,"aberto",proximo)}>Reabrir</button>}<Caminhos id={r.questao}/></div>
        <Interna key={r.id} relato={r.id}/></>}/>
  </Quadro>;
}
function Interna({relato}:{relato:number}){
  const vista=usarFonteDasNotas(),gravar=vista?.gravar,guardada=vista?.notas.find(n=>n.relato===relato),[escrito,escrever]=useState<string|null>(null),[recado,dizer]=useState("");
  if(!vista||!gravar)return null;
  const valor=escrito??guardada?.nota??"";
  return <form className="pn-pilha" onSubmit={async e=>{e.preventDefault();const r=await gravar({relato,nota:valor.trim()});dizer(r.certo?"Nota guardada.":"Não foi possível guardar. Tente de novo.");if(r.certo)escrever(null)}}>
    <label className="pn-campo">Nota da equipe<textarea rows={2} maxLength={500} value={valor} onChange={e=>escrever(e.target.value)} placeholder="O que foi conferido ou corrigido. Quem relatou não vê."/></label>
    <div className="pn-acoes"><button className="pn-botao contorno" disabled={valor.trim()===(guardada?.nota??"")}>Guardar nota</button><span role="status" className="pn-certo">{recado||(guardada?"Mudou em "+dataHora(guardada.mudou):"")}</span></div></form>;
}
function usarFonteDasNotas(){
  const vista=usarFonte("notasRelatos"),gravar=usarGravar("notasRelatos");
  return vista.estado==="pronto"?{notas:vista.dados,gravar}:null;
}

const CHAVE="ped-admin-avaliacoes-lidas",chaveDe=(a:Avaliacao)=>[a.id_questao,a.usuario,a.atualizado_em].join("|");
/** Lida é uma marca deste navegador, como no Orto. Uma nota refeita volta a aparecer. */
function usarLidas():[Set<string>,(id:string)=>void]{
  const [lidas,mudar]=useState<Set<string>>(()=>{try{const l=JSON.parse(localStorage.getItem(CHAVE)??"[]");return new Set(Array.isArray(l)?l:[])}catch{return new Set()}});
  return [lidas,id=>{const n=new Set(lidas);if(!n.delete(id))n.add(id);mudar(n);try{localStorage.setItem(CHAVE,JSON.stringify([...n].slice(-1000)))}catch{/* Sem espaço, vale só nesta visita. */}}];
}
function Mensagens({lista,info,lidas,ler}:{lista:Avaliacao[];info:(id:string)=>Info;lidas:Set<string>;ler:(id:string)=>void}){
  const [quais,mudar]=useState<"ler"|"todas">("ler"),[busca,buscar]=useState(""),t=texto(busca);
  const achadas=lista.filter(a=>texto([info(a.id_questao).titulo,a.observacao,a.usuario].join(" ")).includes(t)),faltam=achadas.filter(a=>!lidas.has(chaveDe(a)));
  return <Quadro titulo="Mensagens sobre os comentários" descricao="Notas de 5 ou menos e as que vieram com mensagem, entre as 500 mais recentes. A marca de lida vale neste navegador." justo>
    <div className="pn-filtros"><Busca rotulo="Buscar por questão, mensagem ou pessoa" valor={busca} mudar={buscar}/></div>
    <Escolha rotulo="Quais mensagens" valor={quais} mudar={mudar} opcoes={[["ler","Para ler",faltam.length],["todas","Todas",achadas.length]]}/>
    <Mesa itens={quais==="ler"?faltam:achadas} chave={chaveDe} vazio="Nada para ler agora." linha={a=>({titulo:info(a.id_questao).titulo,sub:a.observacao||(a.motivo?ROTULO_MOTIVO[a.motivo]??a.motivo:"Sem mensagem"),selo:<Nota nota={a.nota??0}/>})}
      detalhe={(a,proximo)=>{const lida=lidas.has(chaveDe(a));return <><Referencia id={a.id_questao} info={info}/>{a.observacao&&<blockquote className="pn-citacao">{a.observacao}</blockquote>}
        <Pares itens={[["Nota",a.nota??"Sem nota"],["Motivo",a.motivo?ROTULO_MOTIVO[a.motivo]??a.motivo:"Não marcou"],["Pessoa",a.usuario??"Conta excluída"],["Quando",dataHora(a.atualizado_em)+", "+haQuanto(a.atualizado_em)]]}/>
        <div className="pn-acoes"><button type="button" className="pn-botao" onClick={()=>{ler(chaveDe(a));if(!lida)proximo()}}>{lida?"Marcar como não lida":"Marcar como lida"}</button><Caminhos id={a.id_questao}/></div></>}}/></Quadro>;
}

function Extremos({lista,suspeitas,info,minimo,exigir}:{lista:Desempenho[];suspeitas:boolean;info:(id:string)=>Info;minimo:string;exigir:(v:string)=>void}){
  return <Quadro titulo={suspeitas?"Questões suspeitas":"Questões fáceis demais"} justo descricao={suspeitas?"Até "+pct(SUSPEITA)+" acertaram de primeira. Pode ser gabarito errado, texto confuso ou só uma questão difícil: confira antes de mudar.":"Pelo menos "+pct(FACIL)+" acertaram de primeira. Confira se o enunciado ou a imagem não entregam a resposta."}
    acoes={<button type="button" className="pn-botao contorno" disabled={!lista.length} onClick={()=>baixar(suspeitas?"questoes-suspeitas":"questoes-faceis",[["Código","Questão","Pessoas","Acertaram de primeira","Acertam hoje"],...lista.map(d=>[d.questao,info(d.questao).titulo,d.pessoas,d.acertos,d.agora])])}><Download size={16} aria-hidden="true"/>Baixar CSV</button>}>
    <Escolha rotulo="Mínimo de pessoas" valor={minimo} mudar={exigir} opcoes={["3","5","10","20"].map(n=>[n,n+" pessoas ou mais"] as const)}/>
    <Tabela key={minimo} rotulo="Questões" linhas={lista} chave={d=>d.questao} href={d=>editor(d.questao)} vazio="Nenhuma questão com esse mínimo de pessoas." colunas={[
      {titulo:"Questão",principal:true,celula:d=>{const q=info(d.questao);return <><strong>{q.titulo}</strong><small className="pn-corta">{q.trecho}</small></>}},
      {titulo:"Acertaram de primeira",numero:true,celula:d=><><strong>{taxa(d.acertos,d.pessoas)}</strong><small>{numero(d.acertos)} de {numero(d.pessoas)}</small></>},
      {titulo:"Acertam hoje",numero:true,celula:d=>taxa(d.agora,d.pessoas)}]}/></Quadro>;
}
function Temas({lista,questoes}:{lista:Desempenho[];questoes:Map<string,Questao>}){
  const temas=useMemo(()=>temasFracos(lista,questoes),[lista,questoes]),areas=useMemo(()=>temasFracos(lista,questoes,"area"),[lista,questoes]);
  if(!questoes.size)return <Quadro titulo="Temas mais fracos"><Vazio titulo="Abrindo as questões…"/></Quadro>;
  if(!temas.length)return <Quadro titulo="Temas mais fracos"><Vazio titulo="Ainda há poucas respostas.">Um tema aparece com {MINIMO_TEMA} primeiras respostas.</Vazio></Quadro>;
  return <div className="pn-duas larga"><Quadro titulo="Temas mais fracos" descricao={"Acerto na primeira resposta, em temas com "+MINIMO_TEMA+" respostas ou mais. Bons candidatos a resumo, aula ou post."} justo
      acoes={<button type="button" className="pn-botao contorno" onClick={()=>baixar("temas",[["Tema","Área","Questões respondidas","Primeiras respostas","Acertos"],...temas.map(t=>[t.tema,t.area,t.questoes,t.pessoas,t.acertos])])}><Download size={16} aria-hidden="true"/>Baixar CSV</button>}>
      <Tabela rotulo="Temas mais fracos" linhas={temas} chave={t=>t.tema} porVez={25} colunas={[{titulo:"Tema",principal:true,celula:t=><><strong>{t.tema}</strong><small>{t.area}</small></>},{titulo:"Acerto",numero:true,celula:t=><strong>{taxa(t.acertos,t.pessoas)}</strong>},{titulo:"Respostas",numero:true,celula:t=>numero(t.pessoas)},{titulo:"Questões",numero:true,celula:t=>numero(t.questoes)}]}/></Quadro>
    <Quadro titulo="Acerto por área" descricao="Da mais fraca à mais forte."><Barras formato={v=>v+"%"} itens={areas.map(a=>({nome:a.tema,valor:Math.round(100*a.acertos/a.pessoas),nota:numero(a.pessoas)+" respostas"}))}/></Quadro></div>;
}
