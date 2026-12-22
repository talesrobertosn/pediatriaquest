import {mudancas} from "../triagem";
import {useDeferredValue,useEffect,useMemo,useRef,useState} from "react";
import {ArrowDown,ArrowUp,ImagePlus,Trash2} from "lucide-react";
import {acervo} from "../../treino/acervo";
import {aplicarEdicao,aplicarNoComentario,letrasDe} from "../../treino/edicoes";
import {enderecoDaFigura} from "../../treino/imagens";
import {Comentario} from "../../treino/sessao/Comentario";
import {FigurasDaQuestao,Figura} from "../../treino/sessao/Leitura";
import type {Questao} from "../../treino/tipos";
import {camposRef,destinos,inserirFigura,paraEdicao,problemas,refVazia,type Formulario,type RefForm} from "./formulario";
import {JanelaImagem} from "./JanelaImagem";
import {abrirQuestao,desfazerEdicao,formularioDe,salvarFormulario,type Aberta,type Registro} from "./servico";
import "../../treino/sessao.css";
import "./editor.css";

const dataHora=(d:string)=>new Date(d).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"});
const mensagem=(e:unknown)=>e instanceof Error?e.message:"Não deu para concluir. Tente de novo.";
const rotulosRef:Record<typeof camposRef[number],string>={livro:"Livro ou norma",edicao:"Edição",capitulo:"Capítulo e parte lida",pagina:"Página",url:"Link oficial"};

/** Campo de texto com as marcas do Ped: negrito, marca-texto e etiqueta de fonte. */
function Campo({rotulo,valor,mudar,linhas=4,dica,marcas=true,imagem}:{
  rotulo:string;valor:string;mudar:(v:string)=>void;linhas?:number;dica?:string;marcas?:boolean;imagem?:()=>void;
}){
  const campo=useRef<HTMLTextAreaElement>(null);
  function marcar(antes:string,depois:string,exemplo:string){
    const el=campo.current!, {selectionStart:ini,selectionEnd:fim}=el, trecho=valor.slice(ini,fim)||exemplo;
    mudar(valor.slice(0,ini)+antes+trecho+depois+valor.slice(fim));
    requestAnimationFrame(()=>{el.focus();el.setSelectionRange(ini+antes.length,ini+antes.length+trecho.length)});
  }
  return <div className="eq-campo">
    <div className="eq-campo__barra"><strong>{rotulo}</strong>
      {marcas&&<span role="group" aria-label={"Marcas em "+rotulo}>
        <button type="button" title="Negrito" onClick={()=>marcar("**","**","texto")}><b>Negrito</b></button>
        <button type="button" title="Marca-texto: a frase para levar" onClick={()=>marcar("==","==","frase para levar")}><mark>Marca</mark></button>
        <button type="button" title="Etiqueta de fonte" onClick={()=>marcar("[[","]]","livro, cap. 1, p. 1")}>Fonte</button>
        {imagem&&<button type="button" onClick={imagem}><ImagePlus size={15} aria-hidden="true"/>Imagem</button>}
      </span>}
    </div>
    <textarea ref={campo} rows={linhas} aria-label={rotulo} value={valor} onChange={e=>mudar(e.target.value)}/>
    {dica&&<small>{dica}</small>}
  </div>;
}

export function EditorQuestao({id}:{id:string}){
  const [aberta,abrir]=useState<Aberta>();
  const [form,editar]=useState<Formulario>();
  const [inicial,marcarInicial]=useState("");
  const [assuntos,listar]=useState<Questao[]>([]);
  const [imagem,porImagem]=useState<string>();
  const [erro,falhar]=useState("");
  const [aviso,avisar]=useState("");
  const [ocupado,aguardar]=useState(false);
  function mostrar(a:Aberta){
    const f=formularioDe(a);
    abrir(a);editar(f);marcarInicial(JSON.stringify(f));
  }
  useEffect(()=>{
    let vivo=true;
    abrirQuestao(id).then(a=>{if(vivo) mostrar(a)}).catch(e=>{if(vivo) falhar(mensagem(e))});
    acervo().then(q=>{if(vivo) listar(q)}).catch(()=>{});
    return ()=>{vivo=false};
  },[id]);
  const sujo=!!form&&JSON.stringify(form)!==inicial;
  // Fechar a aba ou seguir um link com alteração não salva pede confirmação.
  useEffect(()=>{
    if(!sujo) return;
    const fechar=(e:BeforeUnloadEvent)=>e.preventDefault();
    const seguir=(e:MouseEvent)=>{
      const link=(e.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"]');
      if(link&&link.target!=="_blank"&&!window.confirm("Sair sem salvar? O que você escreveu nesta questão se perde.")){e.preventDefault();e.stopPropagation()}
    };
    window.addEventListener("beforeunload",fechar);
    document.addEventListener("click",seguir,true);
    return ()=>{window.removeEventListener("beforeunload",fechar);document.removeEventListener("click",seguir,true)};
  },[sujo]);
  const unicos=(campo:"area"|"tema"|"subtema",filtro:(q:Questao)=>boolean)=>[...new Set(assuntos.filter(filtro).map(q=>q[campo]))].sort((a,b)=>a.localeCompare(b,"pt-BR"));
  const opcoes=useMemo(()=>({area:unicos("area",()=>true),tema:unicos("tema",()=>true),subtema:unicos("subtema",q=>q.tema===form?.tema)}),[assuntos,form?.tema]);
  const adiado=useDeferredValue(form);

  if(!aberta||!form) return <p role={erro?"alert":"status"}>{erro||"Abrindo a questão…"} {erro&&<a href="#/admin/questoes">Voltar às questões</a>}</p>;
  const {original,historico}=aberta;
  const mudar=(parcial:Partial<Formulario>)=>{avisar("");editar({...form,...parcial})};
  // Texto alterado precisa passar de novo pela pediatra: a marca de conferido cai sozinha.
  const comentar=(parcial:Partial<Formulario>)=>mudar({conferido:false,...parcial});
  const letras=letrasDe(original).split("").filter(Boolean);
  const discursiva=original.prova.tipo==="discursiva";
  const impede=problemas(form,original);
  const mudouGabarito=form.gabarito!==(JSON.parse(inicial) as Formulario).gabarito;
  async function executar(acao:()=>Promise<Aberta>,pronto:string){
    aguardar(true);falhar("");avisar("");
    try{mostrar(await acao());avisar(pronto)}
    catch(e){falhar(mensagem(e))}
    finally{aguardar(false)}
  }
  const referencia=(i:number,parcial:Partial<RefForm>)=>comentar({referencias:form.referencias.map((r,n)=>n===i?{...r,...parcial}:r)});

  return <div className="eq">
    <p><a href="#/admin/questoes">Questões</a> / {original.prova.nome}, questão {original.numero}</p>
    <p>A edição vale na hora para todos e fica por cima do arquivo do acervo. Dá para desfazer quando quiser.</p>
    <div className="eq-colunas">
      <form className="eq-form" onSubmit={e=>{e.preventDefault();if(!ocupado&&sujo&&!impede.length) void executar(()=>salvarFormulario(aberta,form),"Salvo. Já vale no site.")}}>
        <fieldset disabled={ocupado}>
          <legend>Questão</legend>
          {original.enunciado&&<Campo rotulo="Enunciado" linhas={7} marcas={false} valor={form.enunciado} mudar={enunciado=>mudar({enunciado})}/>}
          {!original.enunciado&&<p>O enunciado desta prova não está no site. Aqui dá para corrigir o gabarito, a classificação e o comentário.</p>}
          {original.imagem&&<label className="eq-marcar"><input type="checkbox" checked={form.manterImagem} onChange={e=>mudar({manterImagem:e.target.checked})}/> Manter a figura que veio com a prova</label>}
          {form.figuras.map((f,i)=><div className="eq-figura" key={f.arquivo}>
            <img src={enderecoDaFigura(f.arquivo)??undefined} alt="Figura da questão" data-dimensoes="reserva" width={800} height={600} decoding="async" loading="lazy"/>
            <label>Legenda<textarea rows={2} value={f.legenda} onChange={e=>mudar({figuras:form.figuras.map((x,n)=>n===i?{...x,legenda:e.target.value}:x)})}/></label>
            <div className="ped-linha">
              {([[-1,"Subir",ArrowUp],[1,"Descer",ArrowDown]] as const).map(([passo,nome,Icone])=><button key={nome} type="button" disabled={!form.figuras[i+passo]}
                onClick={()=>{const l=[...form.figuras];[l[i],l[i+passo]]=[l[i+passo],l[i]];mudar({figuras:l})}}><Icone size={15} aria-hidden="true"/>{nome}</button>)}
              <button type="button" onClick={()=>mudar({figuras:form.figuras.filter((_,n)=>n!==i)})}><Trash2 size={15} aria-hidden="true"/>Tirar</button>
            </div>
          </div>)}
          <button type="button" onClick={()=>porImagem("questao")}><ImagePlus size={16} aria-hidden="true"/>Imagem na questão</button>
        </fieldset>

        {!discursiva&&<fieldset disabled={ocupado}>
          <legend>Alternativas e gabarito</legend>
          {letras.map((l,i)=><div className="eq-alternativa" key={l} data-certa={form.gabarito===l}>
            <label><input type="radio" name="gabarito" checked={form.gabarito===l} onChange={()=>mudar({gabarito:l})}/>{l}<span className="eq-oculto"> é o gabarito</span></label>
            {original.alternativas&&<textarea rows={2} aria-label={"Alternativa "+l} value={form.alternativas[i]} onChange={e=>mudar({alternativas:form.alternativas.map((a,n)=>n===i?e.target.value:a)})}/>}
          </div>)}
          <label className="eq-marcar"><input type="radio" name="gabarito" checked={!form.gabarito} onChange={()=>mudar({gabarito:""})}/> Sem gabarito confirmado (não entra na nota)</label>
          <small>Mude o gabarito só para corrigir a digitação. Quando a banca diverge da norma atual, o gabarito fica e a explicação vai no alerta.</small>
          {mudouGabarito&&<p className="eq-aviso">O gabarito mudou. Reescreva a explicação da correta e a das outras alternativas. As respostas que os alunos já deram continuam com a nota antiga no histórico.</p>}
        </fieldset>}

        <fieldset disabled={ocupado}>
          <legend>Classificação</legend>
          <div className="eq-linha">{([["area","Área"],["tema","Tema"],["subtema","Subtema"]] as const).map(([k,nome])=><label key={k}>{nome}
            <input type="text" list={"eq-"+k} value={form[k]} onChange={e=>mudar({[k]:e.target.value})}/>
            <datalist id={"eq-"+k}>{opcoes[k].map(o=><option key={o} value={o}/>)}</datalist></label>)}</div>
          {assuntos.length>0&&(!opcoes.tema.includes(form.tema)||!opcoes.subtema.includes(form.subtema))&&<p className="eq-aviso">Este tema ou subtema ainda não existe no acervo. Confira a grafia: um nome novo cria um assunto separado.</p>}
        </fieldset>

        <fieldset disabled={ocupado}>
          <legend>Comentário</legend>
          <Campo rotulo="Alerta" linhas={2} marcas={false} valor={form.alerta} mudar={alerta=>comentar({alerta})} dica="Só quando o gabarito diverge da norma atual ou a regra mudou desde a prova. Aparece em destaque."/>
          <Campo rotulo="Conceito-chave" linhas={16} valor={form.conceito} mudar={conceito=>comentar({conceito})} imagem={()=>porImagem("conceito.fim")}
            dica={'Linha em branco separa parágrafos. "### " abre subtítulo, "- " faz lista, "> **No livro:** " abre o quadro com o trecho citado.'}/>
          <Campo rotulo={discursiva?"Resposta comentada":"Por que a correta está certa"} linhas={6} valor={form.correta} mudar={correta=>comentar({correta})} imagem={()=>porImagem("correta")}/>
          {letras.filter(l=>l!==form.gabarito).map(l=><Campo key={l} rotulo={"Por que a "+l+" não serve"} linhas={5} valor={form.incorretas[l]??""}
            mudar={v=>comentar({incorretas:{...form.incorretas,[l]:v}})} imagem={()=>porImagem("incorretas."+l)}/>)}
          <div className="eq-refs"><strong>Referências</strong>
            {form.referencias.map((r,i)=><details key={i} open={!r.livro}><summary>{r.livro||"Nova referência"}{r.pagina&&", p. "+r.pagina}</summary>
              {camposRef.map(k=><label key={k}>{rotulosRef[k]}<input type="text" value={r[k]} onChange={e=>referencia(i,{[k]:e.target.value})}/></label>)}
              <button type="button" onClick={()=>comentar({referencias:form.referencias.filter((_,n)=>n!==i)})}><Trash2 size={15} aria-hidden="true"/>Tirar</button>
            </details>)}
            <button type="button" onClick={()=>comentar({referencias:[...form.referencias,refVazia()]})}>Acrescentar referência</button>
          </div>
          <label className="eq-marcar"><input type="checkbox" checked={form.conferido} onChange={e=>mudar({conferido:e.target.checked})}/> Comentário conferido pela pediatra</label>
          <small>Ao mudar o texto, esta marca sai sozinha. Marque de novo só depois da revisão.</small>
        </fieldset>

        <div className="eq-salvar">
          <p role={erro||impede.length?"alert":"status"}>{erro||impede[0]||(ocupado?"Aguarde…":sujo?"Alterações não salvas.":aviso||(aberta.versao?"Questão editada, sem alterações novas.":"Igual ao arquivo do acervo."))}</p>
          <div className="ped-linha">
            {sujo&&<button type="button" disabled={ocupado} onClick={()=>editar(JSON.parse(inicial))}>Descartar</button>}
            {aberta.versao&&<button type="button" disabled={ocupado} onClick={()=>{if(window.confirm("Desfazer todas as edições desta questão? Ela volta a ser a do arquivo. O histórico guarda o que havia.")) void executar(()=>desfazerEdicao(aberta),"Edições desfeitas.")}}>Desfazer edições</button>}
            <button type="submit" className="ped-principal" disabled={ocupado||!sujo||impede.length>0}>Salvar edição</button>
          </div>
        </div>

        {historico.length>0&&<details className="eq-historico"><summary>Histórico de edições ({historico.length} de até 20)</summary>
          <ol>{historico.map((h,i)=><li key={i}>
            <span>{dataHora(h.quando)} · {h.quem??"conta removida"} · {h.acao==="salvar"?"salvou":"desfez as edições"}</span>
            <Comparacao atual={h} anterior={historico[i+1]}/>
            {h.dados&&i>0&&<button type="button" disabled={ocupado} onClick={()=>{editar(formularioDe(aberta,h.dados));avisar("")}}>Trazer esta versão</button>}
          </li>)}</ol>
          <small>Trazer uma versão só preenche o formulário. Ela vale depois de salvar.</small>
        </details>}
      </form>
      <Previa aberta={aberta} form={adiado??form}/>
    </div>
    {imagem&&<JanelaImagem q={original} destinos={destinos(form,original)} inicial={imagem} acao="Colocar no texto" fechar={()=>porImagem(undefined)}
      confirmar={(destino,figura)=>{editar(f=>inserirFigura(f!,destino,figura));avisar("")}}/>}
  </div>;
}

/** A questão corrigida como o aluno vê, com os mesmos componentes da sessão. */
function Previa({aberta,form}:{aberta:Aberta;form:Formulario}){
  const edicao=paraEdicao(form,aberta.original,aberta.comentario);
  const q=aplicarEdicao(aberta.original,edicao), letras=letrasDe(q);
  return <aside className="eq-previa" aria-label="Prévia como o aluno vê">
    <h3>Prévia</h3>
    <div className="ped-sessao"><div className="ped-cartao">
      <p className="ped-tags">{[...new Set([q.area,q.tema,q.subtema])].join(" · ")}</p>
      {q.enunciado&&<div className="ped-enunciado">{q.enunciado}</div>}
      {q.imagem&&<Figura url={import.meta.env.BASE_URL+"provas/"+q.imagem} tamanho={q.tamanhoImagem} indice={q.numero}/>}
      <FigurasDaQuestao q={q}/>
      {q.alternativas&&<div className="ped-opcoes">{q.alternativas.map((a,i)=><div className="ped-opcao" key={i} data-estado={letras[i]===q.gabarito?"certa":""}>
        <button type="button" disabled><b>{letras[i]}</b><span>{a}</span></button></div>)}</div>}
      <Comentario q={q} comentario={aplicarNoComentario(aberta.comentario,edicao.comentario)} estado="pronto" tentar={()=>{}}
        alternativas={q.alternativas??letras.split("").map(()=>"")} originais={letras} ordem={null}/>
    </div></div>
  </aside>;
}

function valorHistorico(v:unknown):string{
  if(v===undefined)return "Original do arquivo";
  if(v===null)return "Removido";
  if(typeof v==="string")return v;
  if(Array.isArray(v))return v.map(valorHistorico).join("\n");
  if(typeof v==="object")return Object.entries(v).map(([k,d])=>k+": "+valorHistorico(d)).join("\n");
  return typeof v==="boolean"?(v?"Sim":"Não"):String(v);
}

function Comparacao({atual,anterior}:{atual:Registro;anterior?:Registro}){
  const [aberta,mostrar]=useState(false);
  const campos=useMemo(()=>aberta?mudancas(atual,anterior):[],[aberta,atual,anterior]);
  return <details onToggle={e=>mostrar(e.currentTarget.open)}>
    <summary>{anterior?"Comparar com a anterior":"Ver estado registrado"}</summary>
    {campos.map(m=><div key={m.campo}><b>{m.campo}</b>
      {anterior&&<pre>Antes: {valorHistorico(m.antes)}</pre>}
      <pre>{anterior?"Depois: ":""}{valorHistorico(m.depois)}</pre>
    </div>)}
    {aberta&&!campos.length&&<p>{atual.dados?"Sem mudança nos campos.":"Versão original do arquivo."}</p>}
  </details>;
}
