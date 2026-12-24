import {lazy,Suspense,useEffect,useMemo,useRef,useState} from "react";
import {recente} from "../dados/visitas";
import {Download} from "lucide-react";
import {lerConsulta} from "../../rota";
import {numero} from "../indicadores";
import {baixar,linhasPessoas,ordens,taxa,type Pessoa} from "../pessoas";
import {enderecoDe,linkDaPessoa,type Parte} from "../rotas";
import {escolherPessoas,filtrosPessoas,lerFiltro,precisaDeSinais,serve,ultimoSinal,type Contexto,type FiltroPessoa} from "../dados/sinais";
import {data,haQuanto} from "../dados/tempo";
import {usarPresentes,usarVisitas} from "../dados/usarFonte";
import {SeloAcesso,usarAcessos} from "../ui/acesso";
import {Gaveta} from "../ui/sobreposicoes";
import {Busca,Cabeca,Carregando,ComFonte,Escolha,Numeros,Quem,Selo,Tabela,Vazio} from "../ui/kit";
import "../gestao.css";

const Ficha=lazy(()=>import("./Ficha").then(m=>({default:m.Ficha})));
export function Pessoas({parte,id}:{parte:Parte;id:string}){
  const visitas=usarVisitas();
  const altura=useRef(0),aba=lerConsulta().get("parte")??undefined;
  // Abrir e fechar a ficha muda o endereço, e o site sobe a página a cada endereço. Aqui a lista volta para onde estava.
  useEffect(()=>{window.scrollTo(0,altura.current)},[id]);
  return <>
    <Cabeca parte={parte}/>
    <div onClickCapture={()=>{altura.current=window.scrollY}}><ComFonte fonte="pessoas">{lista=>{
      const p=lista.find(x=>x.id===id);
      return <><Lista lista={lista} visitas={visitas}/>{id&&<Gaveta key={id} titulo="Ficha da pessoa" fechar={()=>{location.hash=enderecoDe("usuarios")}}>
        {p?<Suspense fallback={<Carregando linhas={8}/>}><Ficha p={p} abrir={aba} visita={visitas?.get(id)}/></Suspense>:<Vazio titulo="Conta não encontrada">Ela pode ter sido excluída. Feche para voltar à lista.</Vazio>}</Gaveta>}</>;
    }}</ComFonte></div>
  </>;
}
function Lista({lista,visitas}:{lista:Pessoa[];visitas:ReturnType<typeof usarVisitas>}){
  const [planos,filtrarPlanos]=useState(false);
  const presentes=usarPresentes(),{acesso,sinais,ligado}=usarAcessos();
  const [busca,buscar]=useState(""),[filtro,filtrar]=useState<FiltroPessoa>(()=>lerFiltro(lerConsulta().get("filtro"))),[ordem,ordenar]=useState(ordens[0]);
  const c:Contexto=useMemo(()=>({acesso,sinais,online:new Set(presentes?.map(p=>p.id))}),[acesso,sinais,presentes]);
  const base=escolherPessoas(lista,busca,filtro,ordem,c),vistos=planos?base.filter(p=>recente(visitas?.get(p.id))).sort((a,b)=>Date.parse(visitas!.get(b.id)!.ultima)-Date.parse(visitas!.get(a.id)!.ultima)):base,conta=(f:FiltroPessoa)=>lista.filter(p=>serve(p,f,c)).length,mostrar=(f:FiltroPessoa)=>()=>filtrar(f);
  // Filtro sem leitura no servidor não aparece com zero: ele some até a função existir.
  const filtros=filtrosPessoas.filter(([f])=>f==="online"?!!presentes:ligado||!precisaDeSinais.includes(f));
  const numeros:[string,FiltroPessoa,string?][]=[["Contas","todos"],...(presentes?[["Online","online","nos últimos 3 minutos"] as [string,FiltroPessoa,string]]:[]),["Estudaram hoje","hoje"],["Em 7 dias","ativos"],["Assinantes","assinantes"],["Novas em 14 dias","novos"]];
  return <section className="pn-quadro justo" aria-label="Lista de pessoas">
    <Numeros itens={numeros.map(([nome,f,nota])=>({nome,valor:<button type="button" className="gx-numero" aria-pressed={f===filtro} onClick={mostrar(f)}>{numero(conta(f))}</button>,nota}))}/>
    <div className="pn-filtros">
      {visitas&&<button className="pn-botao contorno" type="button" aria-pressed={planos} onClick={()=>filtrarPlanos(!planos)}>Viu planos em 24 h ({base.filter(p=>recente(visitas.get(p.id))).length})</button>}
      <Busca rotulo="Buscar por nome, e-mail, etapa ou prova" valor={busca} mudar={buscar}/>
      <label className="pn-campo">Ordenar por<select value={ordem} onChange={e=>ordenar(e.target.value)}>{ordens.map(o=><option key={o}>{o}</option>)}</select></label>
      <button type="button" className="pn-botao contorno" disabled={!vistos.length} onClick={()=>{const [cabeca,...linhas]=linhasPessoas(vistos);baixar("pessoas",[[...cabeca,"Acesso"],...linhas.map((l,i)=>[...l,acesso.get(vistos[i].id)?.rotulo??""])])}}><Download size={16} aria-hidden="true"/>Exportar seleção</button>
    </div>
    <div className="gx-quebra"><Escolha rotulo="Filtro" valor={filtro} opcoes={filtros.map(([f,nome])=>[f,nome,conta(f)] as const)} mudar={filtrar}/></div>
    <p className="pn-folga pn-mudo" role="status">{numero(vistos.length)} de {numero(lista.length)} contas, com a equipe. O acerto é o da primeira tentativa.</p>
    <Tabela key={filtro+ordem+busca+planos} rotulo="Pessoas" linhas={vistos} chave={p=>p.id} href={p=>linkDaPessoa(p.id)} vazio="Nenhuma pessoa nesta seleção." colunas={[
      {titulo:"Pessoa",celula:p=><Quem nome={p.nome} email={p.email} equipe={p.equipe} selo={<>{!p.equipe&&<SeloAcesso a={acesso.get(p.id)}/>}{recente(visitas?.get(p.id))&&<mark className="viu-planos">Viu planos</mark>}{c.online.has(p.id)&&<Selo tom="ok">Online</Selo>}</>}/>},
      {titulo:"Hoje",numero:true,celula:p=>numero(p.hoje)},
      {titulo:"7 dias",numero:true,celula:p=>numero(p.semana)},
      {titulo:"Questões",numero:true,celula:p=>numero(p.questoes)},
      {titulo:"Acerto",numero:true,celula:p=><>{taxa(p.acertos,p.corrigidas)}{p.corrigidas>0&&<small>{numero(p.acertos)} de {numero(p.corrigidas)}</small>}</>},
      {titulo:"Viu planos",celula:p=>{const v=visitas?.get(p.id);return v?<time dateTime={v.ultima} title={data(v.ultima)}>{haQuanto(v.ultima)}</time>:visitas?"Sem visita":"Sem dados"}},
      {titulo:"Último acesso",numero:true,celula:p=>haQuanto(ultimoSinal(p,c)||null)},
      {titulo:"Cadastro",numero:true,celula:p=>data(p.cadastro)}
    ]}/>
    <p className="pn-folga pn-mudo">Só aparece o estudo que a pessoa sincronizou.</p>
  </section>;
}
