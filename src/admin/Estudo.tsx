import {useEffect,useState} from "react";
import {ChevronRight,Search} from "lucide-react";
import {cliente} from "./questoes/administrador";
import {numero} from "./indicadores";
import {baixar,linhasPessoas,periodo,type Dia} from "./pessoas";
import {filtros,ordens,selecionarPessoas,sinal,taxa,type Pessoa} from "./pessoas";
import "./estudo.css";

async function consultar<T>(modo:string):Promise<T>{
  const {data,error}=await (await cliente()).rpc("ped_estudo_admin",{modo});
  if(error||!Array.isArray(data))throw Error();
  return data as T;
}
function useConsulta<T>(ler:()=>Promise<T>){
  const [dados,definir]=useState<T>(),[erro,falhar]=useState(false);
  useEffect(()=>{
    let ativo=true;
    ler().then(d=>{if(ativo)definir(d)}).catch(()=>{if(ativo)falhar(true)});
    return ()=>{ativo=false};
  },[]);
  const espera=erro?<p role="alert">Detalhes indisponíveis. Confira se a atualização do painel foi instalada e tente novamente.</p>:<p role="status">Consultando…</p>;
  return {dados,espera};
}
const data=(valor:string|number|null)=>valor?new Date(valor).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"}):"Sem registro";
function Resumo({itens}:{itens:[string,string|number][]}) {
  return <dl className="ad-numeros">{itens.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{typeof v==="number"?numero(v):v}</dd></div>)}</dl>;
}
function Identidade({p}:{p:Pessoa}){
  return <span className="ad-identidade">
    <b aria-hidden="true">{(p.nome||p.email||"?").split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase()}</b>
    <span><strong>{p.nome||"Nome não informado"}</strong>{p.equipe&&<em>Equipe</em>}<small>{p.email||"Sem e-mail"}</small></span>
  </span>;
}
export function Ficha({p}:{p:Pessoa}){
  return <article className="ad-caixa">
    <a href="#/admin/usuarios">Voltar para Pessoas</a>
    <Identidade p={p}/>
    <p>{[p.etapa,p.prova].filter(Boolean).join(" · ")||"Perfil de estudo não informado"}</p>
    <Resumo itens={[["Questões diferentes",p.questoes],["Respostas",p.tentativas],["Revisões",p.tentativas-p.questoes],["Dias de estudo",p.dias]]}/>
    <h2>Como estuda</h2>
    <Resumo itens={[["Hoje",p.hoje],["Últimos 7 dias",p.semana],["Acerto na primeira",taxa(p.acertos,p.corrigidas)],["Todas as tentativas",taxa(p.certas,p.avaliadas)]]}/>
    <p>Primeira tentativa: {p.acertos} de {p.corrigidas}. Respostas sem nota: {p.tentativas-p.avaliadas}.</p>
    <h2>Conta e atividade</h2>
    <dl className="ad-detalhes">{[["Cadastro",data(p.cadastro)],["Último login",data(p.login)],["Última resposta",data(p.ultima)],["E-mail",p.confirmado?"Confirmado":"Pendente"],["Cópia na nuvem",p.copia?"Sim":"Não"]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
  </article>;
}
export function Pessoas({id}:{id?:string}){
  const {dados,espera}=useConsulta(()=>consultar<Pessoa[]>("pessoas"));
  const [busca,buscar]=useState(""),[filtro,filtrar]=useState(filtros[0]),[ordem,ordenar]=useState(ordens[0]),[limite,ver]=useState(40);
  if(!dados)return espera;
  const p=dados.find(x=>x.id===id);
  if(id)return p?<Ficha p={p}/>:<a href="#/admin/usuarios">Conta indisponível. Voltar à lista</a>;
  const lista=selecionarPessoas(dados,busca,filtro,ordem);
  return <>
    <Resumo itens={[["Contas",dados.length],["Estudaram hoje",dados.filter(p=>p.hoje).length],["Nos últimos 7 dias",dados.filter(p=>p.semana).length],["Sem respostas",dados.filter(p=>!p.tentativas).length]]}/>
    <div className="ad-filtros">
      <label><Search size={16}/> Buscar pessoa<input type="search" value={busca} onChange={e=>buscar(e.target.value)} placeholder="Nome, e-mail, etapa ou prova"/></label>
      <label>Ordenar por<select value={ordem} onChange={e=>ordenar(e.target.value)}>{ordens.map(o=><option key={o}>{o}</option>)}</select></label>
    </div>
    <div className="ad-opcoes">{filtros.map(f=><button key={f} className="botao" aria-pressed={f===filtro} onClick={()=>filtrar(f)}>{f}</button>)}</div>
    <button className="botao" disabled={!lista.length} onClick={()=>baixar("pessoas",linhasPessoas(lista))}>Exportar seleção em CSV</button>
    <p role="status">{lista.length} de {dados.length} contas · Acerto na primeira tentativa. Horário de Brasília.</p>
    <div className="ad-lista">
      <div className="ad-linha ad-cab">{["Pessoa","Hoje","7 dias","Questões","Acerto","Último acesso","Cadastro"].map(x=><b key={x}>{x}</b>)}</div>
      {lista.slice(0,limite).map(p=><a key={p.id} className="ad-linha" href={"#/admin/usuarios/"+p.id}>
        <Identidade p={p}/>
        <span data-titulo="Hoje">{p.hoje}</span><span data-titulo="7 dias">{p.semana}</span>
        <span data-titulo="Questões">{p.questoes}</span>
        <span data-titulo="Acerto"><strong>{taxa(p.acertos,p.corrigidas)}</strong>{p.corrigidas>0&&<small>{p.acertos} de {p.corrigidas}</small>}</span>
        <span data-titulo="Último acesso">{data(sinal(p))}</span><span data-titulo="Cadastro">{data(p.cadastro)}</span><ChevronRight size={16}/>
      </a>)}
    </div>
    {limite<lista.length&&<button className="botao" onClick={()=>ver(limite+40)}>Ver mais pessoas</button>}
    <p>Último acesso considera o login ou a resposta mais recente. Só aparecem dados sincronizados. Abra a pessoa para ver a ficha.</p>
  </>;
}

export function Movimento(){
  const {dados,espera}=useConsulta(()=>consultar<Dia[]>("dias"));
  const [n,escolher]=useState(7);
  if(!dados)return espera;
  const {lista,maximo}=periodo(dados,n);
  return <Grafico lista={lista} maximo={maximo} n={n} escolher={escolher}/>;
}
export function Grafico({lista,maximo,n,escolher}:{lista:Dia[];maximo:number;n:number;escolher:(n:number)=>void}){
  return <article className="ad-movimento">
    <div className="pa-linha">
      <h3>Cadastros e acessos por dia</h3>
      <select aria-label="Período" value={n} onChange={e=>escolher(Number(e.target.value))}>
        {[7,14,30].map(v=><option key={v} value={v}>Últimos {v} dias</option>)}
      </select>
      <button className="botao" onClick={()=>baixar("movimento",[["Dia","Cadastros","Acessos"],...lista.map(d=>[d.dia,d.cadastros,d.acessos])])}>Exportar CSV</button>
    </div>
    <table><thead><tr><th>Dia</th><th>Cadastros</th><th>Acessos</th></tr></thead>
      <tbody>{lista.map(d=><tr key={d.dia}><th scope="row">{d.dia.slice(5).split("-").reverse().join("/")}</th>
        {[d.cadastros,d.acessos].map((v,i)=><td key={i}><div><progress aria-hidden="true" value={v} max={maximo}/>{numero(v)}</div></td>)}
      </tr>)}</tbody>
    </table>
    <p>Contamos uma vez cada conta que fez login no dia, no horário de Brasília. Usamos as sessões disponíveis e o último login. Acessos antigos podem faltar após o encerramento da sessão.</p>
  </article>;
}
