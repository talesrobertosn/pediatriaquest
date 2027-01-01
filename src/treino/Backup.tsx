import {conflitoCartoes,conflitoEstudo,conflitoPerfil,recuperariaExclusao} from "./previaCopia";
import {carregarLivros} from "../biblioteca/arquivos";
import {compararNotas,unirNotas,type EscolhaNota} from "./notasCopia";
import {EstudoOffline} from "./EstudoOffline";
import {descreverRitmo,exportarRitmo,prepararRitmo,combinarRitmo,type PreviaRitmo} from "./backupRitmo";
import {exportarPerfil,validarPerfil,prepararPerfil,unirPerfil,type BackupPerfil} from "./backupPerfil";
import {exportarPessoais,prepararPessoais,previaAtual,avisarPessoais} from "../flashcards/pessoais";
import {exportarFlashcards,unir as unirFlashcards,chaveFlashcards,avisarFlashcards,lerParaCopia,validar as validarFlashcards,type Progresso as Flashcards} from "../flashcards/progresso";
import {exportarEstudo,validarEstudo,prepararEstudo} from "./backupEstudo";
type Extras=ReturnType<typeof validarEstudo>;
import {useEffect,useRef,useState} from "react";
import {plural} from "./cronograma/apoio";
import {chaveRitmo} from "./ritmo";
import {gravarCopia,ReversaoIncompleta} from "./gravarCopia";
import {acrescentar,chaveDados,versaoConta,vigiarConta} from "./historico";
import type {Dados,Questao,Tentativa} from "./tipos";
import {pontuar} from "./sessao/motor";

export function importar(texto:string, mapa:Map<string,Questao>):Dados {
  const b=JSON.parse(texto);
  if(b?.aplicativo!=="Ped Questões" || b.versao!==1 || !Array.isArray(b.historico) ||
    !Array.isArray(b.favoritas) || !b.notas || typeof b.notas!=="object" || Array.isArray(b.notas)) throw Error();
  validarPerfil(b.pessoal);
  const valido=(id:unknown)=>typeof id==="string" && mapa.has(id);
  if(!b.favoritas.every(valido) || Object.entries(b.notas).some(([id,v])=>!valido(id)||typeof v!=="string")) throw Error();
  const historico=b.historico.map((t:Tentativa)=>{
    if(!valido(t.id)|| !Number.isSafeInteger(t.data) || t.data<1 || t.data>Date.now()+86400000 ||
       typeof t.resposta!=="string" || !t.resposta.trim() || !Number.isFinite(t.segundos) || t.segundos<0 ||
       !["treino","simulado"].includes(t.modo) || (t.confianca!==undefined && !["seguro","chute","duvida"].includes(t.confianca))) throw Error();
    const q=mapa.get(t.id)!;
    if(q.prova.tipo!=="discursiva" && !(q.letras??"ABCDE".slice(0,q.alternativas?.length)).split("").includes(t.resposta)) throw Error();
    return {id:t.id,modo:t.modo,resposta:t.resposta,// Na discursiva a nota é a autoavaliação: vem da cópia. Nas outras, é recalculada pelo gabarito.
      certa:q.prova.tipo==="discursiva"&&typeof t.certa==="boolean"?t.certa:pontuar(q,t.resposta),segundos:t.segundos,data:t.data,confianca:t.confianca};
  });
  return {historico,notas:b.notas,favoritas:b.favoritas};
}

class FavoritaRemovida extends Error{}

type PropsBackup={dados:Dados;mapa:Map<string,Questao>;salvar:(acao:(d:Dados)=>Dados,persistirCopia:(dados:Dados)=>boolean)=>boolean;aberto?:boolean};

export function Backup(props:PropsBackup){
  return <><Arquivo key={versaoConta} {...props}/><EstudoOffline/></>;
}

function Arquivo({dados,mapa,salvar,aberto=false}:PropsBackup){
  const [vigente]=useState(()=>vigiarConta());
  const [ritmo,verRitmo]=useState<PreviaRitmo>();
  const [preferir,usarArquivo]=useState(false);
  const [previa,conferir]=useState<Dados & {antes:{favoritas:string[];estudo?:Extras;perfil?:BackupPerfil;cartoes?:Flashcards}}>();
  const [notas,comparar]=useState<ReturnType<typeof compararNotas>>();
  const [escolhas,escolher]=useState<Record<string,EscolhaNota>>({});
  const [erro,falha]=useState("");
  const [pessoal,preparar]=useState<BackupPerfil>();
  const [extras,estudo]=useState<Extras>();
  const [pessoais,receberPessoais]=useState<ReturnType<typeof prepararPessoais>>();
  const [cartoes,receberCartoes]=useState<Flashcards>();
  const [mensagem,informar]=useState("");
  const [abrindo,aguardar]=useState(false);
  const arquivo=useRef<HTMLInputElement>(null);
  const tinhaPrevia=useRef(false);
  useEffect(()=>{
    if(!abrindo&&!previa&&arquivo.current){
      arquivo.current.value="";
      if(tinhaPrevia.current)arquivo.current.focus();
    }
    tinhaPrevia.current=!!previa;
  },[abrindo,previa]);
  function baixar(){
    if(!vigente())return;
    falha("");informar("");
    let copia:Blob;
    try{
      copia=new Blob([JSON.stringify({...dados,aplicativo:"Ped Questões",versao:1,exportadoEm:new Date().toISOString(),estudo:exportarEstudo(),pessoal:exportarPerfil(),ritmo:exportarRitmo(),flashcards:exportarFlashcards(lerParaCopia()),cartoesPessoais:exportarPessoais()})],{type:"application/json"});
    }catch{falha("Não foi possível ler os dados de estudo deste navegador.");return}
    if(copia.size>8*1024*1024){falha("A cópia ultrapassa o limite de 8 MB.");return}
    const url=URL.createObjectURL(copia);
    const a=document.createElement("a");
    a.href=url;a.download="ped-questoes-"+new Date().toISOString().slice(0,10)+".json";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  async function abrir(file?:File){
    conferir(undefined);estudo(undefined);preparar(undefined);falha("");informar("");
    comparar(undefined);escolher({});receberCartoes(undefined);receberPessoais(undefined);
    verRitmo(undefined);usarArquivo(false);
    if(!file)return;
    aguardar(true);
    try{
      if(file.size>8*1024*1024)throw Error();
      const texto=await file.text();
      if(!vigente())return;
      const base=importar(texto,mapa);
      const {estudo:extra,pessoal:recebido,ritmo:plano,flashcards,cartoesPessoais}=JSON.parse(texto);
      const lista=prepararPessoais(cartoesPessoais);
      receberPessoais(lista);
      if(flashcards!==undefined){
        const progresso=validarFlashcards(flashcards);
        for(const c of lista?.conflitos??[])delete progresso.cartoes[c.id];
        receberCartoes(progresso);
      }
      if(extra!==undefined){
        const validado=validarEstudo(extra);
        const provas=new Set([...mapa.values()].map(q=>q.prova.id));
        if(validado.filtros.some(s=>s.f.provas.some(id=>!provas.has(id))))throw Error();
        const livros=[...validado.lidos,...validado.favoritos,...Object.keys(validado.grifos),...Object.keys(validado.posicoes),...Object.keys(validado.leituras??{})];
        if(validado.ultimo)livros.push(validado.ultimo.id);
        if(livros.length){
          const lista=await carregarLivros().catch(()=>null);
          if(!lista){falha("A biblioteca está indisponível. Tente importar novamente quando estiver online.");return}
          const catalogo=new Map(lista.map(l=>[l.id,l.titulo]));
          for(const l of lista)if(l.versao==="compacto")catalogo.set(l.id+"-compacto",l.titulo);
          if(livros.some(id=>!catalogo.has(id)))throw Error();
          if(validado.ultimo)validado.ultimo.titulo=catalogo.get(validado.ultimo.id)!;
        }
        if(!vigente())return;
        estudo(validado);
      }
      verRitmo(prepararRitmo(plano));
      preparar(validarPerfil(recebido));
      comparar(compararNotas(dados.notas,base.notas));
      conferir({...base,antes:{
        favoritas:dados.favoritas,
        estudo:extra===undefined?undefined:exportarEstudo(),
        perfil:recebido===undefined?undefined:exportarPerfil(),
        cartoes:flashcards===undefined?undefined:lerParaCopia()
      }});
    }catch{falha("Não foi possível validar esta cópia. Confira o arquivo e o limite de 8 MB.")}finally{aguardar(false)}
  }
  function unir(){
    if(!previa||!notas||!vigente())return;
    if(pessoais&&!previaAtual(pessoais)){
      conferir(undefined);
      falha("Os cartões pessoais mudaram. Abra a cópia novamente para comparar.");return
    }
    const {antes}=previa;
    function mudou(){
      conferir(undefined);
      falha("Os dados deste navegador mudaram. Abra a cópia novamente para comparar antes de unir.");
    }
    // Preparar tudo antes da primeira gravação. Nenhuma notificação sai durante a cópia.
    let lote:Map<string,unknown>;
    try{
      lote=new Map();
      if(extras&&antes.estudo){
        const local=exportarEstudo();
        if(conflitoEstudo(antes.estudo,local,extras))return mudou();
        lote=prepararEstudo(extras,local);
      }
      if(pessoal?.perfil||pessoal?.conquistas){
        const local=exportarPerfil();
        if(antes.perfil&&conflitoPerfil(antes.perfil,local,pessoal))return mudou();
        for(const [k,v] of prepararPerfil(unirPerfil(local,pessoal)))lote.set(k,v);
      }
      if(pessoais?.novos.length)lote.set(pessoais.chave,[...pessoais.novos,...pessoais.local]);
      if(cartoes){
        const local=lerParaCopia();
        if(antes.cartoes&&conflitoCartoes(antes.cartoes,local,cartoes))return mudou();
        lote.set(chaveFlashcards(),unirFlashcards(local,cartoes));
      }
      if(ritmo){
        if(JSON.stringify(exportarRitmo())!==JSON.stringify(ritmo.local)){
          conferir(undefined);
          falha("O plano mudou. Abra a cópia novamente para comparar.");return
        }
        lote.set(chaveRitmo,combinarRitmo(ritmo,preferir));
      }
    }catch{
      falha("Não foi possível conferir os dados deste navegador. A cópia não foi aplicada.");return
    }
    try{
      const gravou=salvar(d=>{
        if(recuperariaExclusao(antes.favoritas,d.favoritas,previa.favoritas))throw new FavoritaRemovida();
        return {
          ...acrescentar({...d,historico:previa.historico},d.historico),
          favoritas:[...new Set([...d.favoritas,...previa.favoritas])],
          notas:unirNotas(notas,d.notas,escolhas)
        };
      },novo=>gravarCopia(lote.set(chaveDados,novo)));
      if(!gravou){
        falha("Não foi possível salvar a cópia. Confira o espaço disponível e tente novamente.");return
      }
    }catch(e){
      if(e instanceof FavoritaRemovida)return mudou();
      conferir(undefined);
      falha(e instanceof ReversaoIncompleta
        ?"Não foi possível desfazer todas as alterações. Guarde a cópia e confira os dados antes de tentar novamente."
        :"Uma nota mudou depois da comparação. Importe o arquivo de novo para conferir os textos.");
      return;
    }
    if(pessoais?.novos.length)avisarPessoais();
    if(cartoes)avisarFlashcards();
    falha("");informar(ritmo?"Cópia integrada. Reabra Minha página para ver os dados e o cronograma atualizados.":pessoal?.perfil||pessoal?.conquistas?"Cópia integrada. Reabra Minha página para atualizar o perfil e as conquistas.":"Cópia integrada neste navegador.");conferir(undefined);estudo(undefined);preparar(undefined);
  }
  return <details className="bloco copia-local" open={aberto||undefined}>
    <summary>Levar meu histórico para outro navegador</summary>
    <p>A cópia inclui respostas confirmadas, favoritas, notas, filtros salvos, progresso de leitura, marcadores e grifos dos resumos, perfil, conquistas, ritmo do cronograma, cartões pessoais e progresso dos flashcards. Guarde o arquivo em local privado. Sessões em andamento e grifos de questões ficam neste aparelho.</p>
    <button className="botao" onClick={baixar}>Baixar cópia</button>
    <p><label>Importar cópia do Ped Questões <input ref={arquivo} disabled={abrindo} type="file" accept=".json" onChange={e=>abrir(e.target.files?.[0])}/></label></p>
    {previa&&<p className="copia-local__nome">{arquivo.current?.files?.[0]?.name}</p>}
    {abrindo && <p role="status">Conferindo a cópia…</p>}
    {erro && <p role="alert">{erro}</p>}
    {mensagem && <p role="status">{mensagem}</p>}
    {previa&&(pessoal?.perfil||pessoal?.conquistas)&&<p>
      {pessoal.perfil&&"O perfil preenche apenas os campos vazios neste aparelho. "}
      {pessoal.conquistas&&"A cópia contém "+plural(Object.keys(pessoal.conquistas.ganhas).length,"conquista","conquistas")+". As conquistas locais serão mantidas."}
    </p>}
    {previa&&ritmo&&<section aria-label="Ritmo do cronograma">
      <p><strong>No arquivo</strong> · {descreverRitmo(ritmo.recebido)}</p>
      {ritmo.conflito&&ritmo.local&&<>
        <p><strong>Neste aparelho</strong> · {descreverRitmo(ritmo.local)}</p>
        <label><input type="checkbox" checked={preferir} onChange={e=>usarArquivo(e.target.checked)}/> Usar os valores do arquivo quando o cronograma for diferente</label>
      </>}
    </section>}
    {previa&&pessoais&&<section aria-label="Cartões pessoais">
      <p>Cartões pessoais a adicionar: {pessoais.novos.length}. Cartões idênticos não serão duplicados.</p>
      {!!pessoais.conflitos.length&&<>
        <p>Cartões com versões diferentes: {pessoais.conflitos.length}. O texto e a agenda deste aparelho serão mantidos. Confira os textos do arquivo antes de unir.</p>
        {pessoais.conflitos.map(c=><details key={c.id} style={{overflowWrap:"anywhere"}}>
          <summary>{c.assunto} · {c.frente}</summary><p>{c.verso}</p>
        </details>)}
      </>}
    </section>}
    {cartoes && previa && <p>{plural(Object.keys(cartoes.cartoes).length,"flashcard","flashcards")} com progresso. Em cada um, vale a mudança mais recente.</p>}
    {extras && previa && <p>{plural(extras.lidos.length,"leitura concluída","leituras concluídas")} · {plural(Object.keys(extras.leituras??{}).length,"registro","registros")} de progresso · {plural(Object.values(extras.grifos).flat().length,"marcação","marcações")} · {plural(extras.filtros.length,"filtro salvo","filtros salvos")}</p>}
    {previa&&extras&&Object.values(extras.grifos).some(lista=>lista.length>0)&&<p>As notas de grifos no mesmo trecho são reunidas. Trechos diferentes ficam separados, mesmo se o resumo tiver mudado.</p>}
    {previa&&notas&&notas.conflitos.length>0&&<section aria-label="Comparar notas">
      <h3>Notas diferentes na mesma questão ({notas.conflitos.length})</h3>
      <p>Por padrão, os dois textos ficam na mesma nota, primeiro o deste navegador. Abra uma questão para escolher outra opção.</p>
      {notas.conflitos.map(id=>{
        const q=mapa.get(id)!;
        const escolha=escolhas[id]??"ambas";
        return <details key={id}>
          <summary>{q.prova.nome} · Questão {q.numero} · {escolha==="ambas"?"Guardar ambas":escolha==="local"?"Só navegador":"Só arquivo"}</summary>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,15rem),1fr))",gap:"1rem",overflowWrap:"anywhere",whiteSpace:"pre-wrap"}}>
            <div><strong>Neste navegador</strong><p>{notas.local[id]||"Nota vazia"}</p></div>
            <div><strong>No arquivo</strong><p>{notas.arquivo[id]||"Nota vazia"}</p></div>
          </div>
          <label>Qual texto guardar? <select value={escolha} style={{maxWidth:"100%"}} onChange={e=>escolher({...escolhas,[id]:e.target.value as EscolhaNota})}>
            <option value="ambas">Os dois textos</option>
            <option value="local">Só o deste navegador</option>
            <option value="arquivo">Só o do arquivo</option>
          </select></label>
        </details>;
      })}
    </section>}
    {previa && <><p>{plural(previa.historico.length,"resposta","respostas")}, {plural(previa.favoritas.length,"favorita","favoritas")} e {plural(Object.keys(previa.notas).length,"nota","notas")} no arquivo. Nas demais diferenças, os dados locais têm prioridade. São mantidos até 12 filtros salvos.</p>
    <div className="copia-local__acoes">
      <button className="botao" onClick={unir}>Unir ao meu histórico</button>
      <button className="botao" onClick={()=>conferir(undefined)}>Cancelar</button>
    </div></>}
  </details>;
}
