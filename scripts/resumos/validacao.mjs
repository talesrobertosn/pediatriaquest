import {existeFigura} from "../figuras.mjs";
import {radar} from "./blocos.mjs";

export function conferirSecoes(origem,questoes,temFigura=existeFigura){
  const erros=[];
  const texto=typeof origem?.texto==="string"?origem.texto.replace(/\r/g,""):"";
  const titulos=[...texto.matchAll(/^#{2,3} (.+)$/gm)];
  const nomes=new Set();
  if(!titulos.length)erros.push("sem seções");
  for(const [i,t] of titulos.entries()){
    const nome=t[1].replace(radar,"").replace(/\*\*|==/g,"").trim();
    const corpo=texto.slice(t.index+t[0].length,titulos[i+1]?.index);
    if(nomes.has(nome))erros.push("título de seção repetido: "+nome);
    nomes.add(nome);
    if(!/\[\[\s*[^\s\[\]][^\]\n]*\]\]/.test(corpo)&&!/^Fonte:\s*\S.+/im.test(corpo))erros.push(nome+": seção sem fonte");
  }
  function verificar(ids){
    if(!Array.isArray(ids)){erros.push("lista de questões inválida");return}
    for(const id of ids)if(!questoes.has(id))erros.push("questão inexistente: "+id);
  }
  verificar(origem?.questoes??[]);
  if(origem?.ligacoes!==undefined&&!Array.isArray(origem.ligacoes))erros.push("ligações inválidas");
  else for(const l of origem?.ligacoes??[]){
    if(!nomes.has(l?.secao))erros.push("seção inexistente: "+l?.secao);
    verificar(l?.questoes);
  }
  for(const [linha] of texto.matchAll(/^!questoes .+$/gm))
    for(const m of linha.matchAll(/\b(?:central|relacionadas|treino)=([^\s]*)/g))verificar(m[1].split(/[,;]/));
  for(const [linha] of texto.matchAll(/^!figura\b.*$/gm)){
    const arquivo=linha.match(/\bimagem=(\S+)/)?.[1];
    if(!arquivo||!temFigura(arquivo))erros.push("figura inexistente: "+linha);
  }
  return [...new Set(erros)];
}
