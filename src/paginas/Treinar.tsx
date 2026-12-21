import {useEffect, useState} from "react";
import {Personagem} from "../componentes/Personagem";
import "./Treinar.css";

const tipos = {objetiva:"Objetivas", discursiva:"Discursivas", externa:"Outras provas"};
type Tipo = keyof typeof tipos;
type Prova = {id:string; nome:string; ano:number; tipo:Tipo; total:number; corrigidas:number; fonte:string};
type Item = {numero:number; enunciado?:string; alternativas?:string[]; gabarito?:string; imagem?:string; letras?:string; pagina?:number; destaque?:string};
const pasta = import.meta.env.BASE_URL + "provas/";

export function Treinar({id}:{id?:string}) {
  const [catalogo, listar] = useState<Prova[]>([]);
  const [itens, carregar] = useState<Item[]>([]);
  const [erro, falhar] = useState(false);
  const [tipo, escolher] = useState<Tipo>("objetiva");
  useEffect(() => {
    const controle = new AbortController();
    const ler = async (nome:string) => {
      const r = await fetch(pasta+nome+".json",{signal:controle.signal});
      if (!r.ok) throw Error();
      return r.json();
    };
    async function abrir(){
      const provas:Prova[] = await ler("catalogo");
      listar(provas);
      if (id && provas.some(p=>p.id===id)) carregar(await ler(id));
    }
    abrir().catch(()=>{if(!controle.signal.aborted) falhar(true)});
    return ()=>controle.abort();
  },[id]);
  const prova = catalogo.find(p=>p.id===id);
  if (erro || (catalogo.length && id && !prova)) return <><h1>Prova indisponível</h1><a href="#/treinar">Voltar às provas</a></>;
  if (!catalogo.length || (id && !itens.length)) return <p role="status">Abrindo caderno…</p>;
  if (prova) return <Caderno prova={prova} itens={itens}/>;
  const grupo = catalogo.filter(p=>p.tipo===tipo);
  return <section className="pagina treino">
    <h1>Treinar por prova</h1>
    <div className="tipos">{(Object.keys(tipos) as Tipo[]).map(t=><button key={t} aria-pressed={tipo===t} onClick={()=>escolher(t)}>{tipos[t]}</button>)}</div>
    <p>{grupo.reduce((n,p)=>n+p.total,0).toLocaleString("pt-BR")} questões em {grupo.length} cadernos. {tipo==="externa" ? "Leia o PDF da instituição e marque a resposta aqui." : tipo==="discursiva" ? "Escreva uma resposta livre para cada caso. Sem correção automática." : "Escolha uma edição do Título de Especialista em Pediatria."}</p>
    <div className="grade">{grupo.map(p=><a className="cartao" href={"#/treinar/"+p.id} key={p.id}>
      <h2>{p.nome}</h2><span>{p.total} questões</span>
      <strong>{tipo==="discursiva" ? "Resposta livre" : !p.corrigidas ? "Sem nota" : p.ano===2021 && tipo==="objetiva" ? p.corrigidas+" com chave do PedCurso" : "Gabarito da banca"}</strong>
    </a>)}</div>
  </section>;
}

function Caderno({prova:p,itens}:{prova:Prova;itens:Item[]}) {
  const [pos, ir] = useState(0);
  const [respostas, salvar] = useState<Record<number,string>>({});
  const [fim, concluir] = useState(false);
  const q = itens[pos], resposta = respostas[q.numero] ?? "";
  const livro = p.tipo==="discursiva";
  const avaliadas = itens.filter(i=>i.gabarito && respostas[i.numero]);
  const acertos = avaliadas.filter(i=>respostas[i.numero]===i.gabarito).length;
  const feitas = itens.filter(i=>respostas[i.numero]?.trim()).length;
  const marcar = (v:string)=>salvar({...respostas,[q.numero]:v});
  const mudar = (n:number)=>{ir(n);concluir(false);window.scrollTo(0,0)};
  const fonte = p.ano===2021 && p.tipo==="objetiva" ? "Chave do PedCurso, sem confirmação da banca" : "Gabarito da banca";
  if(fim) return <section className="pagina estreita treino">
    <Personagem quem="pepe" movimento="festa"/><h1>{p.nome}</h1>
    {p.ano===2021 && !livro && <p>Correção provisória pelo PedCurso.</p>}
    <p>Respostas registradas · {feitas} de {itens.length}. {avaliadas.length>0 && "Acertos nas questões corrigidas · "+acertos+" de "+avaliadas.length+"."}</p>
    <div className="tipos"><button onClick={()=>mudar(Math.max(0,itens.findIndex(i=>!respostas[i.numero]?.trim())))}>Revisar</button>
    <button onClick={()=>{salvar({});mudar(0)}}>Recomeçar</button><a href="#/treinar">Outras provas</a></div>
  </section>;
  return <article className="pagina estreita treino">
    <a href="#/treinar">← Trocar de prova</a>
    <div className="tipos"><h1>{p.nome}</h1>
    <select aria-label="Questão" value={pos} onChange={e=>mudar(Number(e.target.value))}>
      {itens.map((i,n)=><option key={i.numero} value={n}>Questão {i.numero}{respostas[i.numero]?.trim()?" • respondida":""}</option>)}
    </select></div>
    <small>Respostas · {feitas} de {itens.length} · Material histórico para estudo. As orientações podem ter mudado.</small>
    {p.ano===2021 && <p><small>O caderno do PedCurso identifica esta prova como 2021. O arquivo de objetivas rotulado como 2022 repete a mesma prova. As chaves do curso são provisórias.</small></p>}
    <progress value={feitas} max={itens.length}/>
    {p.fonte && <p><a target="_blank" rel="noreferrer" href={p.fonte+(q.pagina?"#page="+q.pagina:"")}>{q.pagina?"Ler a questão "+q.numero+" na página "+q.pagina+" do PDF ↗":"Consultar o caderno original ↗"}</a></p>}
    <p className="enunciado">{q.enunciado}</p>
    {q.imagem && <img className="figura" src={pasta+q.imagem} alt={"Figura da questão "+q.numero}/>}
    {livro ? <><textarea aria-label="Sua resposta" placeholder="Escreva aqui sua resposta" rows={8} value={resposta} onChange={e=>marcar(e.target.value)}/><small>Rascunho temporário. Ao sair da prova, sua resposta será descartada.</small></> :
    (q.alternativas ?? q.letras?.split("").map(()=>""))?.map((texto,i)=>{
      const letra = "ABCDE"[i];
      return <button className="alternativa" key={letra} aria-pressed={resposta===letra} disabled={!!resposta && !!q.gabarito}
        data-certa={!!resposta && q.gabarito===letra} onClick={()=>marcar(letra)}><b>{letra}</b><span>{texto}</span></button>
    })}
    <div role="status">{!livro && (q.gabarito ? resposta && <strong>{resposta===q.gabarito?"Você acertou. ":"Você marcou "+resposta+". "}{fonte} · {q.gabarito}</strong> :
      <small>Sem gabarito confirmado. Esta questão não vale pontos. {resposta && q.destaque && "O arquivo recebido destaca a letra "+q.destaque+"."}</small>)}</div>
    <div className="tipos">
      {pos>0 && <button onClick={()=>mudar(pos-1)}>Anterior</button>}
      {pos+1<itens.length && <button className="botao principal" onClick={()=>mudar(pos+1)}>Próxima →</button>}
      <button onClick={()=>{concluir(true);window.scrollTo(0,0)}}>{p.corrigidas ? "Ver resultado" : "Ver progresso"}</button>
    </div>
  </article>;
}
