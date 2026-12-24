import {ASSINATURA,bloco,moldura,saudacao} from "./emails-ped.ts"
/**
 * A carta que a equipe escreve para uma pessoa só, pela ficha. A prévia do painel e o envio usam esta mesma montagem.
 * O texto passa antes por conferirTexto (cartas.ts): curto, com no máximo um link, e só para o site.
 */
const LINK=/\[([^\[\]\n]{2,60})\]\(([^()\s]+)\)/g
const escapar=(t:string)=>t.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;")
const NOTA="Esta mensagem foi escrita para você pela nossa equipe. Para falar com a gente, responda este e-mail."
export function cartaPessoal(nome:string|null,{assunto,corpo}:{assunto:string;corpo:string}){
 const partes=[saudacao(nome),...corpo.trim().split(/\n\s*\n/),ASSINATURA]
 const html=partes.map(t=>bloco(escapar(t).replace(LINK,(_,rotulo,url)=>'<a style="color:#17665d" href="'+url+'">'+rotulo+"</a>").replaceAll("\n","<br>")))
 html.push('<p style="margin:26px 0 0;padding-top:12px;border-top:1px solid #ecdcd4;font-size:13px;line-height:1.5;color:#6b5a68">'+NOTA+"</p>")
 return {assunto:assunto.trim(),html:moldura(assunto.trim(),html.join("\n")),texto:[...partes.map(t=>t.replace(LINK,"$1: $2")),"--\n"+NOTA].join("\n\n")}
}
