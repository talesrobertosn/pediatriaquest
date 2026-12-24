import {texto} from "./indicadores";

export type Pessoa={
  id:string;nome:string|null;email:string|null;etapa:string|null;prova:string|null;
  cadastro:string;login:string|null;ultima:string|null;equipe:boolean;/** Marcada na Ficha. Ausente enquanto o servidor não tiver a migração 20261224073000. */teste?:boolean;copia:boolean;confirmado:boolean;
  hoje:number;semana:number;dias:number;tentativas:number;questoes:number;
  corrigidas:number;acertos:number;avaliadas:number;certas:number;
};
export const filtros=["Todos","Hoje","Últimos 7 dias","Novos","Sem respostas","E-mail pendente","Sem nome","Equipe"];
export const ordens=["Última atividade","Cadastro","Nome","Questões","Acerto","Semana"];
export const taxa=(a:number,n:number)=>n?Math.round(100*a/n)+"%":"Sem nota";
export const sinal=(p:Pessoa)=>Math.max(Date.parse(p.login??"")||0,Date.parse(p.ultima??"")||0);
export function selecionarPessoas(lista:Pessoa[],busca:string,filtro:string,ordem:string,agora=Date.now()){
  const termos=texto(busca).split(/\s+/);
  return lista.filter(p=>{
    const linha=texto([p.nome,p.email,p.etapa,p.prova].join(" "));
    if(!termos.every(t=>linha.includes(t)))return false;
    switch(filtro){
      case "Hoje":return p.hoje>0;
      case "Últimos 7 dias":return p.semana>0;
      case "Novos":return Date.parse(p.cadastro)>=agora-7*86400000;
      case "Sem respostas":return !p.tentativas;
      case "E-mail pendente":return !p.confirmado&&!p.equipe;
      case "Sem nome":return !p.nome;
      case "Equipe":return p.equipe;
      default:return true;
    }
  }).sort((a,b)=>{
    switch(ordem){
      case "Cadastro":return Date.parse(b.cadastro)-Date.parse(a.cadastro);
      case "Nome":return (a.nome??a.email??"").localeCompare(b.nome??b.email??"","pt-BR");
      case "Questões":return b.questoes-a.questoes;
      case "Acerto":return (b.corrigidas?b.acertos/b.corrigidas:-1)-(a.corrigidas?a.acertos/a.corrigidas:-1);
      case "Semana":return b.semana-a.semana;
      default:return sinal(b)-sinal(a);
    }
  });
}

export type Dia={dia:string;cadastros:number;acessos:number};
export function csv(linhas:(string|number|null)[][]){
  return "\ufeff"+linhas.map(l=>l.map(v=>{
    const s=String(v??"").replace(/"/g,'""');
    return '"'+(/^\s*[=+@-]|^[\t\r\n]/.test(s)?"'":"")+s+'"';
  }).join(";")).join("\r\n");
}
export function baixar(nome:string,linhas:Parameters<typeof csv>[0]){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([csv(linhas)],{type:"text/csv;charset=utf-8"}));
  a.download=nome+".csv";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
export function linhasPessoas(lista:Pessoa[]){
  return [["Nome","E-mail","Etapa","Prova","Cadastro","Último login","Última resposta","Hoje","7 dias","Questões","Tentativas","Acertos na primeira","Corrigidas na primeira"],
    ...lista.map(p=>[p.nome,p.email,p.etapa,p.prova,p.cadastro,p.login,p.ultima,p.hoje,p.semana,p.questoes,p.tentativas,p.acertos,p.corrigidas])];
}
/** Sem nome e e-mail, a pessoa vira um número pela ordem de cadastro. */
export function linhasExportacao(lista:Pessoa[],anonimo:boolean){
  if(!anonimo)return linhasPessoas(lista);
  const emOrdem=[...lista].sort((a,b)=>Date.parse(a.cadastro)-Date.parse(b.cadastro));
  const [cabeca,...linhas]=linhasPessoas(emOrdem);
  return [["Pessoa",...cabeca.slice(2)],...linhas.map((l,i)=>["Pessoa "+String(i+1).padStart(3,"0"),...l.slice(2)])];
}
