import {useMemo,useState} from "react";
import {Copy,Download} from "lucide-react";
import {numero} from "../indicadores";
import {baixar} from "../pessoas";
import type {Parte} from "../rotas";
import {emJson,emMarkdown,tabelas,type Privacidade} from "../dados/relatorio";
import {diaDe} from "../dados/tempo";
import {usarFonte,type Vista} from "../dados/usarFonte";
import {Cabeca,Carregando,Faixa,Quadro,Selo} from "../ui/kit";

const niveis:[Privacidade,string,string][]=[["sem-nome","Sem nome e sem e-mail","Cada pessoa vira um número, o mesmo em todos os arquivos. O texto dos relatos também sai, porque pode citar alguém."],["sem-email","Com nome, sem e-mail","Para conferir com a equipe sem expor o contato."],["tudo","Com nome e e-mail","Só quando for preciso falar com as pessoas."]];
const textos:Record<string,string>={resumo:"Os totais mais importantes de hoje.",pessoas:"Uma linha por conta: perfil, datas e totais de estudo.",cadastros:"Os últimos 12 meses.",movimento:"Cadastros e acessos de cada dia, nos últimos 30 dias.",assinaturas:"Plano, situação, valor e vencimento.",cobrancas:"Cada pagamento, com o que foi devolvido.",metas:"O que a equipe definiu para cada mês.",relatos:"Questão, data e situação de até 200 relatos."};
function salvar(nome:string,conteudo:string,tipo:string){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([conteudo],{type:tipo+";charset=utf-8"}));a.download=nome;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
/** Do Orto (modulos/Exportar.tsx): a privacidade vem antes, e uma parte que falhou aparece como falha no próprio arquivo. */
export function Exportar({parte}:{parte:Parte}){
  const [nivel,escolher]=useState<Privacidade>("sem-nome"),[recado,dizer]=useState("");
  const pessoas=usarFonte("pessoas"),dias=usarFonte("dias"),relatos=usarFonte("relatos"),assinantes=usarFonte("assinantes"),cobrancas=usarFonte("cobrancas"),metas=usarFonte("metas");
  const lendo=[pessoas,dias,relatos,assinantes,cobrancas,metas].some(v=>v.estado==="carregando");
  const lista=useMemo(()=>{const d=<T,>(v:Vista<T>)=>v.estado==="pronto"?v.dados:undefined;return tabelas({pessoas:d(pessoas),dias:d(dias),relatos:d(relatos),assinantes:d(assinantes),cobrancas:d(cobrancas),metas:d(metas)},nivel)},[pessoas,dias,relatos,assinantes,cobrancas,metas,nivel]);
  const faltam=lista.filter(t=>t.falta),base="ped-questoes-"+diaDe(Date.now())+(nivel==="tudo"?"":"-"+nivel),agora=()=>new Date().toISOString();
  async function copiar(){try{await navigator.clipboard.writeText(emMarkdown(lista,nivel,agora()));dizer("Documento copiado.")}catch{dizer("O navegador não deixou copiar. Baixe o documento.")}}
  return <><Cabeca parte={parte}/>
    <Faixa tom="aviso" titulo="O arquivo pode ter dados pessoais">Guarde com cuidado, não publique e apague quando terminar. Ele é montado no seu navegador e não passa por outro serviço.</Faixa>
    <Quadro titulo="1. Privacidade" descricao="Vale para todos os arquivos abaixo."><div className="pn-tres" role="radiogroup" aria-label="Privacidade">{niveis.map(([id,nome,texto])=><label key={id} className="pn-marcar"><input type="radio" name="privacidade" checked={nivel===id} onChange={()=>{escolher(id);dizer("")}}/><span><b>{nome}</b><small>{texto}</small></span></label>)}</div></Quadro>
    {lendo?<Carregando linhas={6}/>:<>
      <Quadro titulo="2. Tudo em um documento" descricao="As tabelas juntas, para ler, guardar ou analisar. O documento é texto simples; o JSON serve para programas.">
        {faltam.length>0&&<Faixa tom="aviso" titulo="Nem tudo carregou">{faltam.map(t=>t.nome).join(", ")}. O documento avisa isso no lugar dos dados. Use Atualizar para tentar de novo.</Faixa>}
        <div className="pn-acoes"><button type="button" className="pn-botao" onClick={()=>salvar(base+".md",emMarkdown(lista,nivel,agora()),"text/markdown")}><Download size={16} aria-hidden="true"/>Baixar documento</button>
          <button type="button" className="pn-botao contorno" onClick={()=>void copiar()}><Copy size={16} aria-hidden="true"/>Copiar</button><button type="button" className="pn-botao contorno" onClick={()=>salvar(base+".json",emJson(lista,nivel,agora()),"application/json")}>Baixar JSON</button><span role="status" className="pn-certo">{recado}</span></div></Quadro>
      <Quadro titulo="3. Ou uma planilha por assunto" descricao="Abrem no Excel e no Google Planilhas. Textos que começam como fórmula são neutralizados." justo><ul className="pn-arquivos">{lista.map(t=><li key={t.id}><div><b>{t.nome}</b><small>{textos[t.id]}</small></div>
        {t.falta?<Selo tom="aviso">Não carregou</Selo>:<span className="pn-mudo">{numero(t.linhas.length)} {t.linhas.length===1?"linha":"linhas"}</span>}
        <button type="button" className="pn-botao contorno" disabled={!t.linhas.length} aria-label={"Baixar "+t.nome} onClick={()=>baixar(base+"-"+t.id,[t.cabecas,...t.linhas])}><Download size={16} aria-hidden="true"/>Baixar CSV</button></li>)}</ul></Quadro></>}
  </>;
}
