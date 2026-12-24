import {Brisa} from "../../componentes/Brisa";
import {Retrato} from "../../componentes/Retrato";
import {useId,useState,type ReactNode} from "react";
import {CircleAlert,Info,Lock,Search,TriangleAlert} from "lucide-react";
import {numero} from "../indicadores";
import type {IdFonte,Fontes} from "../dados/fontes";
import {usarFonte,type Vista} from "../dados/usarFonte";
import {areas,type Parte} from "../rotas";
import tata from "../../arte/turma/soneca-tata.webp";

export function Cabeca({parte,titulo,pergunta,acoes,arte,cena}:{parte:Parte;titulo?:string;pergunta?:ReactNode;acoes?:ReactNode;arte?:string;cena?:string}){
  const area=areas.find(a=>a.id===parte.area)!.nome;
  return <header className={"pn-cabeca"+(cena?" com-cena":"")}>
    {cena&&<><img className="pn-cena" src={cena} alt="" width="1254" height="410" decoding="async" {...{fetchpriority:"high"}} draggable={false}/><Brisa tipo="po"/></>}
    {arte&&<Retrato cena="leitura" src={arte} alt="" width="76" height="76" loading="lazy" decoding="async"/>}
    <div>{area!==(titulo??parte.nome)&&<small>{area}</small>}<h1>{titulo??parte.nome}</h1><p>{pergunta??parte.pergunta}</p></div>
    {acoes&&<div className="pn-acoes">{acoes}</div>}
  </header>;
}
export function Quadro({titulo,descricao,acoes,justo,children}:{titulo:string;descricao?:ReactNode;acoes?:ReactNode;justo?:boolean;children:ReactNode}){
  const id=useId();
  return <section className={"pn-quadro"+(justo?" justo":"")} aria-labelledby={id}>
    <header><div><h2 id={id}>{titulo}</h2>{descricao&&<p>{descricao}</p>}</div>{acoes&&<div className="pn-acoes">{acoes}</div>}</header>
    <div className="pn-quadro-corpo">{children}</div>
  </section>;
}
export type Numero={nome:string;valor:ReactNode;nota?:ReactNode;href?:string};
/** A faixa de números do alto da tela. Com endereço, o número leva à lista que o explica. */
export function Numeros({itens}:{itens:Numero[]}){
  return <dl className="pn-numeros" style={{"--n":itens.length} as React.CSSProperties}>{itens.map(({nome,valor,nota,href})=><div key={nome}>
    <dt>{href?<a href={href}>{nome}</a>:nome}</dt><dd>{typeof valor==="number"?numero(valor):valor}</dd>{nota&&<dd className="pn-mudo">{nota}</dd>}
  </div>)}</dl>;
}
export const Pares=({itens}:{itens:[string,ReactNode][]})=>
  <dl className="pn-pares">{itens.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{typeof v==="number"?numero(v):v}</dd></div>)}</dl>;
export type Tom="ok"|"aviso"|"erro"|"marca"|"neutro";
export const Selo=({tom="neutro",children}:{tom?:Tom;children:ReactNode})=><span className={"pn-selo "+tom}>{children}</span>;
export function Faixa({tom="neutro",titulo,children}:{tom?:"neutro"|"aviso"|"erro";titulo?:string;children?:ReactNode}){
  const Icone=tom==="erro"?CircleAlert:tom==="aviso"?TriangleAlert:Info;
  return <div className={"pn-faixa "+tom} role={tom==="erro"?"alert":undefined}><Icone size={18} aria-hidden="true"/><div>{titulo&&<b>{titulo}</b>}{children&&<p>{children}</p>}</div></div>;
}
export function Escolha<T extends string>({rotulo,valor,opcoes,mudar}:{rotulo:string;valor:T;opcoes:readonly (readonly [T,string,number?])[];mudar:(v:T)=>void}){
  return <div className="pn-escolha" role="group" aria-label={rotulo}>{opcoes.map(([id,nome,n])=>
    <button key={id} type="button" aria-pressed={id===valor} onClick={()=>mudar(id)}>{nome}{n!==undefined&&<i>{numero(n)}</i>}</button>)}</div>;
}
export const Busca=({rotulo,valor,mudar}:{rotulo:string;valor:string;mudar:(v:string)=>void})=>
  <label className="pn-busca"><Search size={16} aria-hidden="true"/><span className="pn-leitor">{rotulo}</span>
    <input type="search" value={valor} onChange={e=>mudar(e.target.value)} placeholder={rotulo}/></label>;
export const Vazio=({titulo,children}:{titulo:string;children?:ReactNode})=><div className="pn-vazio"><b>{titulo}</b>{children&&<p>{children}</p>}</div>;
export const Carregando=({linhas=4}:{linhas?:number})=>
  <div className="pn-carregando" role="status"><span className="pn-leitor">Consultando…</span>{Array.from({length:linhas},(_,i)=><i key={i} aria-hidden="true"/>)}</div>;

/** Botão de algo que o painel ainda não faz, com o motivo à vista. */
export function Travado({children,motivo}:{children:ReactNode;motivo:string}){
  const id=useId();
  return <div className="pn-travado"><button type="button" className="pn-botao contorno" disabled aria-describedby={id}><Lock size={15} aria-hidden="true"/>{children}</button><small id={id}>{motivo}</small></div>;
}

export type Promessa={oque:string;itens:string[]};
/** Sem a função no servidor: diz o que vai aparecer, sem número nenhum. */
export function NaoLigado({oque,itens,curto}:Promessa&{curto?:boolean}){
  return <section className={"pn-desligado"+(curto?" curto":"")} role="status">
    {!curto&&<Retrato cena="descanso" src={tata} alt="" width="104" height="104" loading="lazy" decoding="async"/>}
    <div><Selo tom="aviso">Ainda não ligado</Selo><h2>{oque}</h2>
      <p>O servidor ainda não entrega estes dados. Quando entregar, aparecem aqui:</p>
      <ul>{itens.map(i=><li key={i}>{i}</li>)}</ul></div>
  </section>;
}
export function Recado({estado}:{estado:"restrito"|"falha"|"ausente"}){
  if(estado==="restrito")return <Faixa tom="erro" titulo="Acesso restrito">O servidor não liberou estes dados para a sua conta.</Faixa>;
  return <Faixa tom="erro" titulo="Não foi possível carregar">{estado==="ausente"?"A função que entrega estes dados não foi encontrada no servidor.":"Nenhum valor foi trocado por zero. Use Atualizar para tentar de novo."}</Faixa>;
}
/** O mesmo cuidado em todas as telas: carregando, ainda não ligado, falha, restrito ou o dado de verdade. */
export function Mostrar<T>({vista,promessa,curto,children}:{vista:Vista<T>;promessa?:Promessa;curto?:boolean;children:(dados:T)=>ReactNode}){
  if(vista.estado==="pronto")return <>{children(vista.dados)}</>;
  if(vista.estado==="carregando")return <Carregando/>;
  return vista.estado==="ausente"&&promessa?<NaoLigado {...promessa} curto={curto}/>:<Recado estado={vista.estado}/>;
}
export function ComFonte<K extends IdFonte>({fonte,...resto}:{fonte:K;promessa?:Promessa;curto?:boolean;children:(dados:Fontes[K])=>ReactNode}){
  return <Mostrar vista={usarFonte(fonte)} {...resto}/>;
}

export type Coluna<T>={titulo:string;celula:(x:T)=>ReactNode;numero?:boolean;principal?:boolean};
/** Tabela que vira cartões no celular. A linha inteira abre o endereço, quando há um. */
export function Tabela<T>({rotulo,linhas,colunas,chave,href,vazio="Nada nesta seleção.",porVez=40}:{
  rotulo:string;linhas:T[];colunas:Coluna<T>[];chave:(x:T)=>string;href?:(x:T)=>string|undefined;vazio?:string;porVez?:number;
}){
  const [limite,ver]=useState(porVez);
  if(!linhas.length)return <Vazio titulo={vazio}/>;
  return <>
    <table className="pn-tabela"><caption className="pn-leitor">{rotulo}</caption>
      <thead><tr>{colunas.map(c=><th key={c.titulo} scope="col" className={c.numero?"numero":undefined}>{c.titulo}</th>)}</tr></thead>
      <tbody>{linhas.slice(0,limite).map(x=>{const alvo=href?.(x);return <tr key={chave(x)} className={alvo?"abre":undefined}>{colunas.map((c,i)=>
        <td key={c.titulo} data-titulo={c.titulo} className={(c.numero?"numero ":"")+(i===0||c.principal?"principal":"")}>{i===0&&alvo?<a href={alvo}>{c.celula(x)}</a>:c.celula(x)}</td>)}</tr>})}</tbody>
    </table>
    {linhas.length>limite&&<div className="pn-mais"><button type="button" className="pn-botao contorno" onClick={()=>ver(limite+porVez)}>Ver mais</button><span className="pn-mudo">{numero(limite)} de {numero(linhas.length)}</span></div>}
  </>;
}
export function Quem({nome,email,equipe,selo}:{nome:string|null;email?:string|null;equipe?:boolean;selo?:ReactNode}){
  const iniciais=(nome||email||"?").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
  return <span className="pn-quem"><b aria-hidden="true">{iniciais}</b><span><strong>{nome||"Nome não informado"}</strong>{equipe&&<Selo>Equipe</Selo>}{selo}{email!==undefined&&<small>{email||"Sem e-mail"}</small>}</span></span>;
}
