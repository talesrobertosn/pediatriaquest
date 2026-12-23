import {useEffect,useState} from "react";
import {numero,texto} from "../indicadores";
import {linkDaPessoa,type Parte} from "../rotas";
import type {EmailEnviado} from "../dados/fontes";
import {dataHora,hora} from "../dados/tempo";
import {Busca,Cabeca,Carregando,ComFonte,Escolha,Faixa,Numeros,Quadro,Selo,Tabela,Travado,type Tom} from "../ui/kit";
import assuntos from "../../../supabase/templates/assuntos.json";

const situacoes:Record<EmailEnviado["situacao"],[string,Tom]>={fila:["Na fila","aviso"],enviado:["Enviado","neutro"],entregue:["Entregue","ok"],devolvido:["Devolvido","erro"],falhou:["Falhou","erro"],reclamado:["Marcado como spam","erro"]};
const ruins=["devolvido","falhou","reclamado"];
export function EmailsHoje({parte}:{parte:Parte}){
  return <><Cabeca parte={parte}/>
    <ComFonte fonte="emailsHoje" promessa={{oque:"E-mails de hoje",itens:["Quantos saíram, chegaram e falharam","A lista do dia, com o modelo, o destino e o horário","Os que ainda esperam na fila"]}}>{lista=><>
      <section className="pn-quadro pn-destaque" aria-label="Resumo do dia"><Numeros itens={[{nome:"No dia",valor:lista.length},{nome:"Entregues",valor:lista.filter(e=>e.situacao==="entregue").length},{nome:"Na fila",valor:lista.filter(e=>e.situacao==="fila").length},{nome:"Com problema",valor:lista.filter(e=>ruins.includes(e.situacao)).length}]}/></section>
      <Lista titulo="Envios de hoje" lista={lista} quando={hora}/></>}</ComFonte>
    <Quadro titulo="Enviar agora"><Travado motivo="O painel só mostra os envios. Quem envia é o servidor, quando algo acontece na conta da pessoa.">Preparar um envio</Travado></Quadro>
  </>;
}
export function EmailsHistorico({parte}:{parte:Parte}){
  return <><Cabeca parte={parte}/><ComFonte fonte="emailsHistorico" promessa={{oque:"Histórico de e-mails",itens:["Todos os envios, do mais recente ao mais antigo","Busca por pessoa, assunto ou modelo","O motivo, quando um e-mail volta ou falha"]}}>{lista=><Lista titulo="Registro de envios" lista={lista} quando={dataHora}/>}</ComFonte></>;
}
function Lista({titulo,lista,quando}:{titulo:string;lista:EmailEnviado[];quando:(v:string)=>string}){
  const [busca,buscar]=useState(""),[filtro,mudar]=useState<"todos"|"problema">("todos");
  const achados=lista.filter(e=>texto([e.para,e.assunto,e.modelo].join(" ")).includes(texto(busca)));
  const problemas=achados.filter(e=>ruins.includes(e.situacao)),vistos=[...(filtro==="todos"?achados:problemas)].sort((a,b)=>Date.parse(b.criado)-Date.parse(a.criado));
  return <Quadro titulo={titulo} descricao={numero(vistos.length)+" na seleção. Enviado quer dizer que o provedor aceitou, não que chegou."} justo>
    <div className="pn-filtros"><Busca rotulo="Buscar por destino, assunto ou modelo" valor={busca} mudar={buscar}/></div>
    <Escolha rotulo="Situação" valor={filtro} mudar={mudar} opcoes={[["todos","Todos",achados.length],["problema","Com problema",problemas.length]]}/>
    <Tabela key={filtro+busca} rotulo={titulo} linhas={vistos} chave={e=>e.id} href={e=>e.conta?linkDaPessoa(e.conta):undefined} vazio="Nenhum e-mail nesta seleção." colunas={[
      {titulo:"Assunto",celula:e=><><strong>{e.assunto}</strong><small>{e.modelo}</small></>},
      {titulo:"Para",celula:e=>e.para??"Não informado"},
      {titulo:"Situação",celula:e=><><Selo tom={situacoes[e.situacao][1]}>{situacoes[e.situacao][0]}</Selo>{e.erro&&<small>{e.erro}</small>}</>},
      {titulo:"Quando",numero:true,celula:e=>quando(e.criado)}]}/>
  </Quadro>;
}

type IdModelo=keyof typeof assuntos;
const nomes:Record<IdModelo,[string,string]>={
  "confirmar-cadastro":["Confirmar cadastro","Quando alguém cria a conta com e-mail e senha."],
  "link-magico":["Link de acesso","Quando alguém pede para entrar sem senha."],
  "recuperar-senha":["Redefinir senha","Quando alguém esquece a senha."],
  "alterar-email":["Trocar e-mail","Quando alguém muda o e-mail da conta."],
  "convite":["Convite","Quando a equipe convida uma pessoa."],
  "reautenticacao":["Código de verificação","Antes de uma mudança sensível na conta."],
  "confirmar-cadastro-volta-as-aulas":["Confirmar cadastro, volta às aulas","Versão de época. Só vale quando for instalada no lugar da comum."],
  "confirmar-cadastro-vespera-tep":["Confirmar cadastro, véspera do TEP","Versão de época. Só vale quando for instalada no lugar da comum."],
  "confirmar-cadastro-fim-de-ano":["Confirmar cadastro, fim de ano","Versão de época. Só vale quando for instalada no lugar da comum."]
};
const paginas=import.meta.glob<string>("../../../supabase/templates/*.html",{query:"?raw",import:"default"});
export function Modelos({parte}:{parte:Parte}){
  const ids=Object.keys(assuntos) as IdModelo[];
  const [aberto,abrir]=useState<IdModelo>(ids[0]),[html,mostrar]=useState<string|null>("");
  useEffect(()=>{
    let vivo=true;
    mostrar("");
    const ler=paginas["../../../supabase/templates/"+aberto+".html"];
    if(ler)ler().then(t=>{if(vivo)mostrar(t)}).catch(()=>{if(vivo)mostrar(null)});else mostrar(null);
    return ()=>{vivo=false};
  },[aberto]);
  return <><Cabeca parte={parte}/>
    <Faixa>Estes são os modelos guardados no projeto. O painel não consegue conferir qual versão está instalada no servidor. Trechos entre chaves são trocados na hora do envio.</Faixa>
    <Quadro titulo={numero(ids.length)+" modelos"} justo><div className="pn-caixa modelos">
      <ul>{ids.map(id=><li key={id}><button type="button" aria-pressed={id===aberto} onClick={()=>abrir(id)}><span><b>{nomes[id]?.[0]??id}</b><small>{nomes[id]?.[1]}</small></span></button></li>)}</ul>
      <article><small className="pn-mudo">Assunto</small><h3>{assuntos[aberto]}</h3>
        {html===null?<Faixa tom="erro">Não foi possível abrir este modelo.</Faixa>:html?<iframe title={"Prévia: "+(nomes[aberto]?.[0]??aberto)} sandbox="" srcDoc={html}/>:<Carregando/>}</article>
    </div></Quadro>
  </>;
}
