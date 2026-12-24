import {Retrato} from "../componentes/Retrato";
import {useCallback,useEffect,useMemo,useRef,useState,type DragEvent} from "react";
import {FileText,FolderOpen,Upload} from "lucide-react";
import tataLivros from "../arte/turma/biblioteca-vazia-tata.webp";
import {usarLivros} from "./dados";
import "./local.css";

/**
 * Biblioteca local (#/biblioteca-local): a página em que o Tales coloca os livros, as provas e as planilhas.
 * Só existe em `npm run dev`. Os arquivos vão para ~/PedQuestoes/Biblioteca/, fora do git e fora do site
 * (ver scripts/biblioteca-local.ts). Nada daqui é publicado.
 */
type Pasta="livros"|"provas"|"planilhas";
type Arquivo={nome:string;tamanho:number;em:number};
type Listagem={raiz:string;pastas:Record<Pasta,Arquivo[]>};
type Envio={nome:string;pct:number;erro?:string};

const ABAS:{id:Pasta;nome:string;apoio:string}[]=[
  {id:"livros",nome:"Livros",apoio:"Tratados e manuais que servem de fonte para os resumos e os comentários."},
  {id:"provas",nome:"Provas",apoio:"Cadernos de prova e gabaritos em PDF, como vieram da banca."},
  {id:"planilhas",nome:"Planilhas",apoio:"Planilhas de apoio: classificações, conferências e listas."},
];
const ACEITOS=".pdf,.epub,.djvu,.mobi,.xlsx,.xls,.ods,.csv,.docx,.doc,.txt,.png,.jpg,.jpeg,.zip";
const base="/__biblioteca";

export const tamanho=(bytes:number)=>bytes<1024*1024?Math.max(1,Math.round(bytes/1024))+" KB"
  :bytes<1024**3?(bytes/1024**2).toLocaleString("pt-BR",{maximumFractionDigits:1})+" MB"
  :(bytes/1024**3).toLocaleString("pt-BR",{maximumFractionDigits:2})+" GB";

function enviar(pasta:Pasta,arquivo:File,aoAndar:(pct:number)=>void){
  return new Promise<void>((ok,falha)=>{
    const x=new XMLHttpRequest();
    x.open("PUT",`${base}/${pasta}/${encodeURIComponent(arquivo.name)}`);
    x.setRequestHeader("X-Ped-Local","1");
    x.upload.onprogress=e=>{if(e.lengthComputable)aoAndar(Math.round(e.loaded/e.total*100))};
    x.onload=()=>{
      if(x.status===201)return ok();
      let erro="Não foi possível guardar o arquivo.";
      try{erro=JSON.parse(x.responseText).erro||erro}catch{/* resposta sem texto */}
      falha(Error(erro));
    };
    x.onerror=()=>falha(Error("A conexão com o servidor local caiu. Confira se o npm run dev continua aberto."));
    x.send(arquivo);
  });
}

export default function BibliotecaLocal(){
  const [dados,definir]=useState<Listagem|null|undefined>();
  const [aba,trocar]=useState<Pasta>("livros");
  const [envios,andar]=useState<Envio[]>([]);
  const [sobre,pairar]=useState(false);
  const campo=useRef<HTMLInputElement>(null);
  const resumos=usarLivros();

  const carregar=useCallback(()=>fetch(base).then(r=>{if(!r.ok)throw Error();return r.json()}).then(definir).catch(()=>definir(null)),[]);
  useEffect(()=>{carregar()},[carregar]);

  const guardar=async (lista:File[])=>{
    for(const arquivo of lista){
      const marcar=(m:Partial<Envio>)=>andar(v=>v.map(e=>e.nome===arquivo.name?{...e,...m}:e));
      andar(v=>[...v.filter(e=>e.nome!==arquivo.name),{nome:arquivo.name,pct:0}]);
      try{
        await enviar(aba,arquivo,pct=>marcar({pct}));
        andar(v=>v.filter(e=>e.nome!==arquivo.name));
        await carregar();
      }catch(e){marcar({erro:e instanceof Error?e.message:"Não foi possível guardar o arquivo."})}
    }
  };
  const soltar=(e:DragEvent)=>{e.preventDefault();pairar(false);guardar([...e.dataTransfer.files])};

  // Os livros que os resumos publicados citam, para saber o que ainda vale trazer para a pasta.
  const citados=useMemo(()=>{
    const conta=new Map<string,number>();
    for(const r of resumos??[]){
      const nomes=new Set((r.referencias??[]).map(x=>typeof x==="string"?x:x.livro).filter(Boolean));
      for(const n of nomes)conta.set(n,(conta.get(n)??0)+1);
    }
    return [...conta].sort((a,b)=>b[1]-a[1]);
  },[resumos]);

  if(dados===undefined)return <p role="status">Abrindo a biblioteca local…</p>;
  if(dados===null)return <section className="pagina estreita">
    <h1>Biblioteca local</h1>
    <p className="lide">Esta página só funciona no seu computador, com o site aberto por <code>npm run dev</code>.</p>
    <button type="button" className="botao principal" onClick={()=>{definir(undefined);carregar()}}>Tentar de novo</button>
  </section>;

  const atual=ABAS.find(a=>a.id===aba)!;
  const arquivos=dados.pastas[aba];
  const total=arquivos.reduce((s,a)=>s+a.tamanho,0);
  return <section className="pagina bl">
    <p className="migalha">Só neste computador</p>
    <h1>Biblioteca local</h1>
    <p className="lide">Coloque aqui os livros, as provas e as planilhas. Os arquivos ficam guardados no seu computador e não vão para o GitHub nem para o site.</p>
    <p className="bl-pasta"><FolderOpen size={18} aria-hidden="true"/> <code>{dados.raiz}/{aba}</code></p>

    <div className="bl-abas" role="tablist" aria-label="Pastas da biblioteca">
      {ABAS.map(a=><button key={a.id} type="button" role="tab" aria-selected={a.id===aba} className="bl-aba" onClick={()=>trocar(a.id)}>
        {a.nome} <span>{dados.pastas[a.id].length}</span>
      </button>)}
    </div>
    <p className="nota">{atual.apoio}</p>

    <div className={"bl-solte"+(sobre?" bl-solte--sobre":"")} onDragOver={e=>{e.preventDefault();pairar(true)}} onDragLeave={()=>pairar(false)} onDrop={soltar}>
      <Upload size={26} aria-hidden="true"/>
      <strong>Arraste os arquivos para cá</strong>
      <p>PDF, EPUB, planilha, documento, imagem ou ZIP. Um arquivo com o mesmo nome não é substituído.</p>
      <button type="button" className="botao principal" onClick={()=>campo.current?.click()}>Escolher arquivos</button>
      <input ref={campo} type="file" multiple hidden accept={ACEITOS} aria-label={"Escolher arquivos para "+atual.nome}
        onChange={e=>{guardar([...(e.target.files??[])]);e.target.value=""}}/>
    </div>

    {envios.length>0&&<ul className="bl-envios" aria-live="polite">{envios.map(e=><li key={e.nome} className={e.erro?"bl-envio--erro":""}>
      <b>{e.nome}</b>
      {e.erro?<><span role="alert">{e.erro}</span><button type="button" className="bl-fechar" onClick={()=>andar(v=>v.filter(x=>x.nome!==e.nome))}>Dispensar</button></>
        :<><progress value={e.pct} max={100} aria-label={"Guardando "+e.nome}/><span>{e.pct}%</span></>}
    </li>)}</ul>}

    <section className="bloco" aria-label={atual.nome+" guardados"}>
      <div className="bl-cabeca"><h2>{atual.nome} guardados</h2>{arquivos.length>0&&<small>{arquivos.length} {arquivos.length===1?"arquivo":"arquivos"} · {tamanho(total)}</small>}</div>
      {arquivos.length===0?<div className="bl-vazio">
        <Retrato cena="descanso" src={tataLivros} alt="" width={140} height={105} decoding="async" loading="lazy"/>
        <strong>A pasta ainda está vazia</strong>
        <p>Quando você trouxer o primeiro arquivo, ele aparece aqui.</p>
      </div>:<ul className="bl-lista">{arquivos.map(a=><li key={a.nome}>
        <FileText size={20} aria-hidden="true"/>
        <a href={`${base}/${aba}/${encodeURIComponent(a.nome)}`} target="_blank" rel="noopener noreferrer">{a.nome}</a>
        <small>{tamanho(a.tamanho)} · {new Date(a.em).toLocaleDateString("pt-BR")}</small>
      </li>)}</ul>}
    </section>

    {aba==="livros"&&citados.length>0&&<section className="bloco" aria-label="Livros citados nos resumos">
      <div className="bl-cabeca"><h2>Livros citados nos resumos</h2><small>Para conferir o que vale ter na pasta.</small></div>
      <ul className="bl-citados">{citados.map(([nome,n])=><li key={nome}><span>{nome}</span><small>{n} {n===1?"resumo":"resumos"}</small></li>)}</ul>
    </section>}
  </section>;
}
