import {useState} from "react";
import {ChevronRight,Download} from "lucide-react";
import {useTurma} from "../../componentes/Turma";
import gigi from "../../arte/turma/caderno-gigi.webp";
import dia from "../../arte/casa/desempenho-dia.webp";
import noite from "../../arte/casa/desempenho-noite.webp";
import {numero,type Indicadores} from "../indicadores";
import {baixar,sinal,type Dia,type Pessoa} from "../pessoas";
import {enderecoDe,linkDaPessoa,type Parte} from "../rotas";
import {pendente} from "../triagem";
import {faixaDaNota} from "../../treino/notasComentario";
import {estudantes} from "../dados/calculos";
import {usarFonte,usarPresentes,type Presente} from "../dados/usarFonte";
import {curto,diaDe,haQuanto} from "../dados/tempo";
import {Colunas} from "../ui/graficos";
import {Cabeca,ComFonte,Escolha,Mostrar,Numeros,Quadro,Quem,Tabela} from "../ui/kit";

export function Agora({parte,dados}:{parte:Parte;dados:Indicadores}){
  const presentes=usarPresentes();
  const pessoas=usarFonte("pessoas"),{escuro}=useTurma();
  const fracao=(n:number)=>dados.cadastros?(n/dados.cadastros).toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:1})+" das contas":undefined;
  return <>
    <Cabeca parte={parte} arte={gigi} cena={escuro?noite:dia}/>
    <Online lista={presentes}/>
    <Mostrar vista={pessoas}>{lista=><Hoje lista={estudantes(lista)}/>}</Mostrar>
    <div className="pn-duas larga">
      <Quadro titulo="Quem passou por aqui" descricao="Estudantes, sem a equipe. Abra uma pessoa para ver a ficha." justo><Mostrar vista={pessoas}>{lista=><Passaram lista={estudantes(lista)}/>}</Mostrar></Quadro>
      <div className="pn-pilha">
        <PedeAcao pessoas={pessoas.estado==="pronto"?pessoas.dados:null}/>
        <Quadro titulo="Desde o começo" descricao="Todas as contas, com a equipe.">
          <Numeros itens={[
            {nome:"Contas",valor:dados.cadastros,href:enderecoDe("usuarios")},
            {nome:"Entraram em 7 dias",valor:dados.recentes,nota:fracao(dados.recentes)},
            {nome:"Com cópia na nuvem",valor:dados.copias,nota:fracao(dados.copias)}
          ]}/>
        </Quadro>
      </div>
    </div>
    <ComFonte fonte="dias">{dias=><Movimento dias={dias}/>}</ComFonte>
  </>;
}
export function Online({lista}:{lista:Presente[]|null|undefined}){
  return <Quadro titulo={lista?"Online agora · "+numero(lista.length):"Online agora"}
    descricao="Estudantes e equipe com o site aberto nos últimos 3 minutos.">
    {lista===undefined?<span>Conferindo presença…</span>:!lista?<span>Sem conexão com a lista de presença.</span>:
    <ul className="pn-online">{lista.map(p=><li key={p.id}><a href={linkDaPessoa(p.id)}>
      <Quem nome={p.nome} equipe={p.equipe}/>{p.eu&&<strong>Você</strong>}
    </a></li>)}</ul>}
  </Quadro>;
}
function Hoje({lista}:{lista:Pessoa[]}){
  const hoje=diaDe(Date.now());
  const estudaram=lista.filter(p=>p.hoje>0),novas=lista.filter(p=>diaDe(p.cadastro)===hoje);
  const filtro=(nome:string)=>enderecoDe("usuarios")+"?filtro="+encodeURIComponent(nome);
  return <section className="pn-quadro pn-destaque" aria-label="Hoje"><Numeros itens={[
    {nome:"Estudaram hoje",valor:estudaram.length,nota:"responderam ao menos uma questão",href:filtro("Hoje")},
    {nome:"Respostas hoje",valor:estudaram.reduce((t,p)=>t+p.hoje,0),nota:"com as revisões"},
    {nome:"Contas novas hoje",valor:novas.length,nota:"no horário de Brasília",href:filtro("Novos")},
    {nome:"Estudaram em 7 dias",valor:lista.filter(p=>p.semana>0).length,nota:"de "+numero(lista.length)+" contas",href:filtro("Últimos 7 dias")}
  ]}/></section>;
}
const abas=[["estudaram","Estudaram hoje"],["entraram","Últimos acessos"],["novas","Contas novas"]] as const;
function Passaram({lista}:{lista:Pessoa[]}){
  const [aba,abrir]=useState<(typeof abas)[number][0]>("estudaram");
  const quem={
    estudaram:()=>lista.filter(p=>p.hoje>0).sort((a,b)=>b.hoje-a.hoje),
    entraram:()=>lista.filter(p=>sinal(p)).sort((a,b)=>sinal(b)-sinal(a)),
    novas:()=>[...lista].sort((a,b)=>Date.parse(b.cadastro)-Date.parse(a.cadastro))
  }[aba]().slice(0,8);
  return <>
    <Escolha rotulo="Lista" valor={aba} opcoes={abas} mudar={abrir}/>
    <Tabela rotulo={abas.find(a=>a[0]===aba)![1]} linhas={quem} chave={p=>p.id} href={p=>linkDaPessoa(p.id)}
      vazio={aba==="estudaram"?"Ninguém respondeu questões hoje ainda.":"Ainda não há contas."} colunas={[
        {titulo:"Pessoa",celula:p=><Quem nome={p.nome} email={p.email}/>},
        {titulo:"Hoje",numero:true,celula:p=>numero(p.hoje)},
        {titulo:"7 dias",numero:true,celula:p=>numero(p.semana)},
        aba==="novas"?{titulo:"Cadastro",numero:true,celula:p=>haQuanto(p.cadastro)}:{titulo:"Último acesso",numero:true,celula:p=>haQuanto(sinal(p)||null)}
      ]}/>
    <a className="pn-mais" href={enderecoDe("usuarios")}>Ver todas as pessoas<ChevronRight size={16} aria-hidden="true"/></a>
  </>;
}
function PedeAcao({pessoas}:{pessoas:Pessoa[]|null}){
  const relatos=usarFonte("relatos"),notas=usarFonte("notas"),avisos=usarFonte("avisosPagamento");
  const lendo=[relatos,notas,avisos].some(v=>v.estado==="carregando");
  const itens=[
    {n:relatos.estado==="pronto"?relatos.dados.filter(pendente).length:0,nome:["erro relatado para conferir","erros relatados para conferir"],href:enderecoDe("notas")},
    {n:notas.estado==="pronto"?notas.dados.filter(r=>faixaDaNota(r)==="prioridade").length:0,nome:["comentário para reescrever primeiro","comentários para reescrever primeiro"],href:enderecoDe("notas")},
    {n:avisos.estado==="pronto"?avisos.dados.filter(a=>a.situacao==="erro").length:0,nome:["aviso do Mercado Pago com erro","avisos do Mercado Pago com erro"],href:enderecoDe("pagamentos")},
    {n:pessoas?estudantes(pessoas).filter(p=>!p.confirmado).length:0,nome:["conta sem e-mail confirmado","contas sem e-mail confirmado"],href:enderecoDe("usuarios")+"?filtro="+encodeURIComponent("E-mail pendente")}
  ].filter(i=>i.n);
  const semLeitura=[relatos.estado!=="pronto"&&"erros relatados",notas.estado!=="pronto"&&"avaliações",avisos.estado!=="pronto"&&"avisos do Mercado Pago"].filter(Boolean);
  return <Quadro titulo="Pede ação" justo>
    {itens.length?<ul className="pn-acoes-lista">{itens.map(i=><li key={i.nome[0]}><a href={i.href}><b>{numero(i.n)}</b><span>{i.nome[i.n===1?0:1]}</span><ChevronRight size={16} aria-hidden="true"/></a></li>)}</ul>
      :<p className="pn-folga">{lendo?"Consultando…":"Nada pendente no que o painel consegue ler."}</p>}
    {!lendo&&semLeitura.length>0&&<p className="pn-folga pn-mudo">Sem leitura agora: {semLeitura.join(", ")}.</p>}
  </Quadro>;
}
export function Movimento({dias}:{dias:Dia[]}){
  const [n,escolher]=useState<"7"|"14"|"30">("14");
  const lista=dias.slice(-Number(n)),rotulos=lista.map(d=>curto(d.dia));
  return <>
    <div className="pn-linha"><h2>Dia a dia</h2><Escolha rotulo="Período" valor={n} opcoes={[["7","7 dias"],["14","14 dias"],["30","30 dias"]]} mudar={escolher}/>
      <button type="button" className="pn-botao contorno" onClick={()=>baixar("movimento",[["Dia","Cadastros","Acessos"],...lista.map(d=>[d.dia,d.cadastros,d.acessos])])}><Download size={16} aria-hidden="true"/>Exportar CSV</button></div>
    <div className="pn-duas">
      <Quadro titulo="Cadastros por dia" descricao="Contas criadas, com a equipe."><Colunas titulo="Cadastros por dia" rotulos={rotulos} parcial series={[{nome:"Cadastros",valores:lista.map(d=>d.cadastros)}]}/></Quadro>
      <Quadro titulo="Acessos por dia" descricao="Contas que fizeram login no dia, com a equipe. Acessos antigos podem faltar depois que a sessão termina."><Colunas titulo="Acessos por dia" rotulos={rotulos} parcial series={[{nome:"Contas",valores:lista.map(d=>d.acessos)}]}/></Quadro>
    </div>
  </>;
}
