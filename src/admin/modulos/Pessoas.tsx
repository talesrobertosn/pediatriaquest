import {useEffect,useRef,useState} from "react";
import {Download} from "lucide-react";
import {lerConsulta} from "../../rota";
import {numero} from "../indicadores";
import {baixar,filtros,linhasPessoas,ordens,selecionarPessoas,sinal,taxa,type Pessoa} from "../pessoas";
import {enderecoDe,linkDaPessoa,type Parte} from "../rotas";
import {comAcesso} from "../dados/calculos";
import {nomesPlanos,reais} from "../dados/dinheiro";
import {data,dataHora,haQuanto} from "../dados/tempo";
import {Gaveta} from "../ui/sobreposicoes";
import {Busca,Cabeca,ComFonte,Escolha,Faixa,Numeros,Pares,Quem,Selo,Tabela,Travado,Vazio} from "../ui/kit";
import {promessaAssinantes,SituacaoAssinante} from "./Assinantes";

export function Pessoas({parte,id}:{parte:Parte;id:string}){
  const altura=useRef(0);
  // Abrir e fechar a ficha muda o endereço, e o site sobe a página a cada endereço. Aqui a lista volta para onde estava.
  useEffect(()=>{window.scrollTo(0,altura.current)},[id]);
  return <>
    <Cabeca parte={parte}/>
    <div onClickCapture={()=>{altura.current=window.scrollY}}><ComFonte fonte="pessoas">{lista=>{
      const p=lista.find(x=>x.id===id);
      return <><Lista lista={lista}/>{id&&<Gaveta key={id} titulo="Ficha da pessoa" fechar={()=>{location.hash=enderecoDe("usuarios")}}>
        {p?<Ficha p={p}/>:<Vazio titulo="Conta não encontrada">Ela pode ter sido excluída. Feche para voltar à lista.</Vazio>}</Gaveta>}</>;
    }}</ComFonte></div>
  </>;
}
function Lista({lista}:{lista:Pessoa[]}){
  const pedido=lerConsulta().get("filtro");
  const [busca,buscar]=useState(""),[filtro,filtrar]=useState(filtros.includes(pedido??"")?pedido!:filtros[0]),[ordem,ordenar]=useState(ordens[0]);
  const vistos=selecionarPessoas(lista,busca,filtro,ordem);
  return <section className="pn-quadro justo" aria-label="Lista de pessoas">
    <Numeros itens={[
      {nome:"Contas",valor:lista.length},{nome:"Estudaram hoje",valor:lista.filter(p=>p.hoje).length},
      {nome:"Nos últimos 7 dias",valor:lista.filter(p=>p.semana).length},{nome:"Sem respostas",valor:lista.filter(p=>!p.tentativas).length}]}/>
    <div className="pn-filtros">
      <Busca rotulo="Buscar por nome, e-mail, etapa ou prova" valor={busca} mudar={buscar}/>
      <label className="pn-campo">Ordenar por<select value={ordem} onChange={e=>ordenar(e.target.value)}>{ordens.map(o=><option key={o}>{o}</option>)}</select></label>
      <button type="button" className="pn-botao contorno" disabled={!vistos.length} onClick={()=>baixar("pessoas",linhasPessoas(vistos))}><Download size={16} aria-hidden="true"/>Exportar seleção</button>
    </div>
    <Escolha rotulo="Filtro" valor={filtro} opcoes={filtros.map(f=>[f,f,selecionarPessoas(lista,"",f,ordens[0]).length] as const)} mudar={filtrar}/>
    <p className="pn-folga pn-mudo" role="status">{numero(vistos.length)} de {numero(lista.length)} contas, com a equipe. O acerto é o da primeira tentativa.</p>
    <Tabela key={filtro+ordem+busca} rotulo="Pessoas" linhas={vistos} chave={p=>p.id} href={p=>linkDaPessoa(p.id)} vazio="Nenhuma pessoa nesta seleção." colunas={[
      {titulo:"Pessoa",celula:p=><Quem nome={p.nome} email={p.email} equipe={p.equipe}/>},
      {titulo:"Hoje",numero:true,celula:p=>numero(p.hoje)},
      {titulo:"7 dias",numero:true,celula:p=>numero(p.semana)},
      {titulo:"Questões",numero:true,celula:p=>numero(p.questoes)},
      {titulo:"Acerto",numero:true,celula:p=><>{taxa(p.acertos,p.corrigidas)}{p.corrigidas>0&&<small>{numero(p.acertos)} de {numero(p.corrigidas)}</small>}</>},
      {titulo:"Último acesso",numero:true,celula:p=>haQuanto(sinal(p)||null)},
      {titulo:"Cadastro",numero:true,celula:p=>data(p.cadastro)}
    ]}/>
    <p className="pn-folga pn-mudo">O último acesso é o login ou a resposta mais recente. Só aparece o estudo que a pessoa sincronizou.</p>
  </section>;
}
const abas=[["resumo","Resumo"],["atividade","Atividade"],["assinatura","Assinatura"],["acoes","Ações"]] as const;
export function Ficha({p}:{p:Pessoa}){
  const [aba,abrir]=useState<(typeof abas)[number][0]>("resumo");
  return <article className="pn-ficha">
    <div className="pn-ficha-topo"><Quem nome={p.nome} email={p.email} equipe={p.equipe}/>
      <p>{[p.etapa,p.prova].filter(Boolean).join(" · ")||"Perfil de estudo não informado"}</p></div>
    <Escolha rotulo="Partes da ficha" valor={aba} opcoes={abas} mudar={abrir}/>
    {aba==="resumo"&&<>
      <Numeros itens={[{nome:"Questões diferentes",valor:p.questoes},{nome:"Respostas",valor:p.tentativas},{nome:"Revisões",valor:p.tentativas-p.questoes},{nome:"Dias de estudo",valor:p.dias}]}/>
      <h3>Como estuda</h3>
      <Pares itens={[["Acerto na primeira tentativa",taxa(p.acertos,p.corrigidas)],["Acerto em todas as tentativas",taxa(p.certas,p.avaliadas)],
        ["Primeiras respostas certas",numero(p.acertos)+" de "+numero(p.corrigidas)],["Respostas sem nota",p.tentativas-p.avaliadas]]}/>
      <h3>Conta</h3>
      <Pares itens={[["Cadastro",dataHora(p.cadastro)],["E-mail",<Selo key="e" tom={p.confirmado?"ok":"aviso"}>{p.confirmado?"Confirmado":"Pendente"}</Selo>],["Cópia na nuvem",p.copia?"Sim":"Não"]]}/>
    </>}
    {aba==="atividade"&&<>
      <Numeros itens={[{nome:"Hoje",valor:p.hoje},{nome:"Últimos 7 dias",valor:p.semana}]}/>
      <Pares itens={[["Último login",dataHora(p.login)],["Última resposta",dataHora(p.ultima)],["Dias em que estudou",p.dias],["Média por dia de estudo",p.dias?(p.tentativas/p.dias).toLocaleString("pt-BR",{maximumFractionDigits:1}):"Sem registro"]]}/>
      <Faixa>O servidor entrega os totais por pessoa. A linha do tempo com cada sessão ainda não é registrada.</Faixa>
    </>}
    {aba==="assinatura"&&<ComFonte fonte="assinantes" curto promessa={promessaAssinantes}>{lista=>{
      const dela=lista.filter(a=>a.conta===p.id).sort((a,b)=>Date.parse(b.inicio)-Date.parse(a.inicio));
      return dela.length?<>{dela.map(a=><section key={a.id}><h3>{nomesPlanos[a.plano]} <SituacaoAssinante a={a}/></h3><Pares itens={[["Valor pago",reais(a.centavos)],["Início",data(a.inicio)],["Vence em",a.vence?data(a.vence):"Sem data"],["Renova sozinha",a.renova?"Sim":"Não"],["Tem acesso agora",comAcesso(a)?"Sim":"Não"]]}/></section>)}</>:<Vazio titulo="Nenhuma assinatura nesta conta"/>;
    }}</ComFonte>}
    {aba==="acoes"&&<div className="pn-pilha">
      <Travado motivo="Falta a função no servidor que concede e registra o acesso.">Dar acesso de cortesia</Travado>
      <Travado motivo="O painel ainda não envia e-mails.">Escrever para esta pessoa</Travado>
      <Travado motivo="Falta a função no servidor que encerra as sessões.">Desconectar dos aparelhos</Travado>
    </div>}
  </article>;
}
