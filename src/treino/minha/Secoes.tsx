import {Esqueleto} from "../../componentes/EsperaTurma";
import {lazy,Suspense,useEffect,useState} from "react";
import {Download,BookOpen,ChevronRight,FileText,LifeBuoy,ShieldCheck} from "lucide-react";
import {dataDaVersao,versaoTermos} from "../../vendas/termos";
import {guardarVoltar} from "../passagem";
import {buscarRanking,type Leitura} from "../ranking/api";
import {lerPlano,limites,salvarRitmoRevisao} from "../ritmo";
import "./secoes.css";

const PerfilRanking=lazy(()=>import("../ranking/Pagina").then(m=>({default:m.PerfilRanking})));

export function EntrarNaSecao({parte}:{parte:"ranking"|"aparelhos"}){
  return <p><a className="botao principal" href="#/conta" onClick={()=>guardarVoltar({rota:"/minha-pagina/"+parte})}>Entrar na minha conta</a></p>;
}

export function MeuRanking(){
  const [leitura,definir]=useState<Leitura>();
  const [vez,reler]=useState(0);
  useEffect(()=>{
    let ativo=true;
    const entrou=()=>reler(n=>n+1);
    window.addEventListener("ped:ranking",entrou);
    void buscarRanking("geral").then(r=>{if(ativo)definir(r)});
    return ()=>{ativo=false;window.removeEventListener("ped:ranking",entrou)};
  },[vez]);
  const atualizar=()=>{definir(undefined);reler(v=>v+1)};
  if(!leitura)return <Esqueleto forma="lista">Consultando sua participação…</Esqueleto>;
  if(leitura.estado==="fechado")return <p>O ranking ainda não está disponível.</p>;
  if(leitura.estado!=="pronto")return <p role="alert">Não foi possível consultar sua participação. <button type="button" className="botao" onClick={atualizar}>Tentar novamente</button></p>;
  return <div className="cad-ranking"><Suspense fallback={<Esqueleto forma="lista">Abrindo o seu perfil…</Esqueleto>}>
    <PerfilRanking r={leitura.ranking} periodo="geral" aoMudar={atualizar}/>
  </Suspense></div>;
}

export function Documentos({versao}:{versao:unknown}){
  return <>
    {versao===versaoTermos&&<p className="cad-nota">O cadastro registra o aceite dos termos de {dataDaVersao(versaoTermos)}.</p>}
    <ul className="cad-links-lista">
      {([
        ["#/termos",BookOpen,"Termos de uso","Regras da conta e dos recursos de estudo."],
        ["#/privacidade",ShieldCheck,"Privacidade","Como cuidamos dos seus dados e quais são seus direitos."],
        ["#/condicoes-assinatura",FileText,"Condições da assinatura","Planos, renovação, cancelamento e reembolso."],
        ["#/minha-pagina/dados",Download,"Dados e backup","Baixe uma cópia antes de excluir a conta."],
        ["#/contato?assunto=exclusao-conta",LifeBuoy,"Ajuda com a exclusão","Se preferir, peça ajuda à equipe."]
      ] as const).map(([href,Icone,titulo,texto])=><li key={href}><a href={href}><Icone size={17}/><span><strong>{titulo}</strong><small>{texto}</small></span><ChevronRight size={16}/></a></li>)}
    </ul>
  </>;
}

export function TetoRevisao({recarregar}:{recarregar:()=>void}){
  const [ritmo,atualizar]=useState(lerPlano);
  const [erro,falhar]=useState(false);
  function escolher(valor:string){
    const ok=salvarRitmoRevisao({...lerPlano(),teto:valor===""?null:Number(valor)});
    falhar(!ok);
    if(ok){atualizar(lerPlano());recarregar()}
  }
  return <div>
    <label className="cad-campo">Revisões por dia
      <select value={ritmo.teto??""} onChange={e=>escolher(e.target.value)}>
        {limites.map(n=><option key={n} value={n}>Até {n} por dia</option>)}
        <option value="">Sem teto</option>
      </select>
    </label>
    <p className="cad-nota">O tempo disponível e os dias de folga também entram no plano. <a href="#/revisao">Ajustar meu ritmo</a></p>
    {erro&&<p className="cad-nota cad-nota--erro" role="alert">Este navegador não conseguiu salvar seu ritmo.</p>}
  </div>;
}
