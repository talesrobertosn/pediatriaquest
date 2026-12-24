import {useEffect,useState,type FormEvent} from "react";
import {contaDoEstudo} from "../treino/historico";
import {arrumarNome,atualizarConta,gravarNome,pularNome} from "../treino/nome";
import {estados,etapas,formacao,objetivos} from "../treino/formacao";
import {campos,faltantes,lembrar,type Campo} from "../treino/passosPerfil";
import {ultimaEntrada,usarMeta,usarSituacao} from "../treino/situacaoConta";
import {CrachaPed} from "./CrachaPed";

const perguntas={nome:"Como podemos chamar você?",etapa:"Em que etapa você está?",prova:"Qual é seu objetivo de estudo?",
  servico:"Onde você estuda ou trabalha?",uf:"Em qual estado?"};
const opcoes={etapa:etapas,prova:objetivos,uf:estados};
const vistos=new Map<string,{login?:string;em:number}>();
export default function CompletarPerfil(){
  const meta=usarMeta(),ativa=usarSituacao()==="ativa",usuario=contaDoEstudo(),login=ultimaEntrada();
  if(!ativa||!usuario)return null;
  return <Pedido key={usuario+login} usuario={usuario} login={login} meta={meta}/>;
}

export function Pedido({usuario,login,meta}:{usuario:string;login?:string;meta:Record<string,unknown>}){
  const chave="ped:cracha:"+usuario;
  const [aberto,abrir]=useState(()=>{
    if(!faltantes(usuario,meta).length)return false;
    try{return lembrar(vistos.get(chave)??JSON.parse(localStorage.getItem(chave)??"null"),login)}
    catch{return lembrar(vistos.get(chave)??null,login)}
  });
  useEffect(()=>{
    if(!aberto)return;
    const visto={login,em:Date.now()};
    vistos.set(chave,visto);
    try{localStorage.setItem(chave,JSON.stringify(visto))}catch{/* vale nesta visita */}
  },[aberto,chave,login]);
  const [pulados,pular]=useState<Campo[]>([]);
  const [rascunho,editar]=useState<Partial<Record<Campo,string>>>({});
  const [estado,mudar]=useState<"livre"|"erro"|"salvando">("livre");
  if(!aberto)return null;
  const faltam=faltantes(usuario,meta);
  const campo=faltam.find(c=>!pulados.includes(c));
  const valor=campo?rascunho[campo]??"":"";
  const lista=campo&&campo!=="nome"&&campo!=="servico"?opcoes[campo]:null;
  const salvando=estado==="salvando";
  async function salvar(e:FormEvent){
    e.preventDefault();
    if(!campo||salvando||contaDoEstudo()!==usuario)return;
    mudar("salvando");
    const ok=campo==="nome"?await gravarNome(valor,""):await atualizarConta({
      ped_formacao:{...formacao(meta.ped_formacao),[campo]:arrumarNome(valor)}
    },usuario);
    mudar(ok?"livre":"erro");
  }
  return <section className="ped-cracha" aria-label="Perfil de estudo">
    <div className="ped-cracha-palco"><CrachaPed meta={meta} campo={campo} valor={valor} pronto={!campo}/></div>
    <div className="ped-cracha-corpo">
      <strong>Seu crachá de estudo</strong>
      <progress aria-label="Campos preenchidos" max={campos.length} value={campos.length-faltam.length}/>
      <h2 aria-live="polite">{campo?perguntas[campo]:faltam.length?"Você pode completar depois":"Seu crachá está pronto"}</h2>
      {campo?<form onSubmit={salvar}>
        <label>{campo==="nome"?"Nome":campo==="servico"?"Instituição ou serviço":campo==="uf"?"UF":campo==="prova"?"Objetivo":"Etapa"}
          {lista?<select key={campo} value={valor} disabled={salvando} onChange={e=>editar({[campo]:e.target.value})}>
            <option value="">Selecione</option>{lista.map(v=><option key={v}>{v}</option>)}
          </select>:<input key={campo} value={valor} autoComplete={campo==="nome"?"given-name":"organization"}
            maxLength={campo==="nome"?40:100} disabled={salvando} onChange={e=>editar({[campo]:e.target.value})}/>}
        </label>
        <p>Opcional. Você pode editar seus dados em <a href="#/minha-pagina/perfil">Minha página</a>.</p>
        <div className="ped-cracha-acoes">
          <button className="botao principal" disabled={salvando||arrumarNome(valor).length<2}>{salvando?"Salvando…":"Salvar e continuar"}</button>
          <button className="botao" type="button" disabled={salvando} onClick={()=>{
            if(campo==="nome")pularNome(usuario);
            pular([...pulados,campo]);mudar("livre");
          }}>Pular</button>
          <button className="botao" type="button" disabled={salvando} onClick={()=>abrir(false)}>Agora não</button>
        </div>
        {estado==="erro"&&<p role="alert">Não conseguimos salvar. Confira a conexão e tente novamente.</p>}
      </form>:<button className="botao principal" type="button" onClick={()=>abrir(false)}>Continuar estudando</button>}
    </div>
  </section>;
}
