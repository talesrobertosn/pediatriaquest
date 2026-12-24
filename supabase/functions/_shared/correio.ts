/**
 * Todo e-mail do site sai por aqui, pelo Resend (do Orto, _shared/email.ts). Cada um tem uma chave única, registrada em
 * ped_interno.emails antes de sair: o mesmo acontecimento nunca vira dois e-mails.
 *   RESEND_API_KEY        chave da API
 *   EMAIL_REMETENTE       "Ped Questões <contato@pedquestoes.com.br>" (domínio verificado no Resend)
 *   EMAIL_RESPONDER_PARA  caixa que recebe a resposta de quem responder ao site
 *   PED_AVISOS_PARA       caixa da equipe: vendas e, sem PED_SUPORTE_PARA, também o suporte
 * Sem as duas primeiras nada sai, e quem chama segue normalmente.
 */
export type Config={env:(k:string)=>string;http:typeof fetch}
export type Carta={assunto:string;html:string;texto:string}
export type Anexo={filename:string;content:string}
export type Envio={chave:string;modelo:string;para:string;carta:Carta;usuario?:string|null;equipe?:boolean;responder?:string;anexos?:Anexo[];cabecalhos?:Record<string,string>}
export const escapar=(t:string)=>t.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;")
/** Só o e-mail pode ser tentado de novo: o que já foi gravado sobre o pagamento não muda. */
export class Adiar extends Error{}

export function servico(base:string,chave:string,http:typeof fetch){
 return async <T>(funcao:string,corpo:object):Promise<T>=>{
  const r=await http(base+"/rest/v1/rpc/"+funcao,{method:"POST",headers:{apikey:chave,Authorization:"Bearer "+chave,"Content-Type":"application/json"},
   body:JSON.stringify(corpo),signal:AbortSignal.timeout(5000),redirect:"error"})
  if(!r.ok)throw Error("banco")
  return r.json()
 }
}
export function correio({env,http}:Config){
 const api=env("RESEND_API_KEY"),remetente=env("EMAIL_REMETENTE"),responderPara=env("EMAIL_RESPONDER_PARA")
 const rpc=servico(env("SUPABASE_URL"),env("SUPABASE_SERVICE_ROLE_KEY"),http)
 const pronto=!!api&&!!remetente
 // O nome de quem comprou ou escreveu fica só no e-mail à equipe: o registro continua sem ele se a conta for excluída.
 async function enviar(e:Envio):Promise<"enviado"|"repetido"|"desligado"|"recusado">{
  if(!pronto||!e.para)return "desligado"
  if(!await rpc<boolean>("ped_correio",{acao:"reservar",d:{chave:e.chave,modelo:e.modelo,assunto:e.equipe?e.carta.assunto.split(" · ")[0]:e.carta.assunto,usuario:e.usuario??null,equipe:!!e.equipe}}))return "repetido"
  const responder=e.responder||responderPara
  let r:Response
  try{
   r=await http("https://api.resend.com/emails",{method:"POST",redirect:"error",signal:AbortSignal.timeout(9000),
    headers:{Authorization:"Bearer "+api,"Content-Type":"application/json","Idempotency-Key":"ped/"+e.chave},
    body:JSON.stringify({from:remetente,to:[e.para],subject:e.carta.assunto,html:e.carta.html,text:e.carta.texto,
     ...(responder?{reply_to:responder}:{}),...(e.anexos?.length?{attachments:e.anexos}:{}),...(e.cabecalhos?{headers:e.cabecalhos}:{})})})
  }catch{
   await rpc("ped_correio",{acao:"falhou",d:{chave:e.chave,erro:"sem_resposta"}})
   throw new Adiar("sem_resposta")
  }
  if(!r.ok){
   await rpc("ped_correio",{acao:"falhou",d:{chave:e.chave,erro:"http_"+r.status}})
   if(r.status===429||r.status>=500)throw new Adiar("http_"+r.status)
   console.error("e-mail recusado",e.modelo,r.status)
   return "recusado"
  }
  const recibo=await r.json().catch(()=>null) as {id?:unknown}|null
  await rpc("ped_correio",{acao:"enviado",d:{chave:e.chave,externo:typeof recibo?.id==="string"?recibo.id:null}})
  return "enviado"
 }
 return {pronto,enviar,rpc}
}

/** O cartão dos e-mails que chegam à equipe: título, fichas, texto em destaque, botão e detalhes. */
export function cartaoEquipe(d:{sobre:string;titulo:string;quem:string;fichas:[string,string][];mensagem?:string;botao?:[string,string];nota?:string;detalhes?:[string,string][]}):Omit<Carta,"assunto">{
 const e=escapar,detalhes=d.detalhes??[]
 const html=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${e(d.titulo)}</title></head>
<body style="margin:0;padding:24px 12px;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#3b2a3a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border:1px solid #ecdcd4;border-radius:14px;overflow:hidden">
<tr><td style="padding:20px 28px 18px;background:#17665d">
<div style="font-size:13px;font-weight:bold;color:#ffd24d">${e(d.sobre)}</div>
<div style="margin-top:6px;font-size:21px;line-height:27px;font-weight:bold;color:#ffffff">${e(d.titulo)}</div>
<div style="margin-top:4px;font-size:14px;line-height:20px;color:#e4f5f2;word-break:break-word">${e(d.quem)}</div></td></tr>
<tr><td style="padding:18px 28px 6px"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="font-size:15px;line-height:22px">
${d.fichas.map(([k,v])=>`<tr><td style="padding:3px 16px 3px 0;color:#6b5a68;vertical-align:top;white-space:nowrap">${e(k)}</td><td style="padding:3px 0;font-weight:bold;word-break:break-word">${e(v)}</td></tr>`).join("\n")}
</table></td></tr>
${d.mensagem?`<tr><td style="padding:10px 28px 6px"><div style="white-space:pre-wrap;word-break:break-word;padding:14px 16px;border:1px solid #ecdcd4;border-radius:10px;background:#fff8ee;font-size:15px;line-height:23px">${e(d.mensagem)}</div></td></tr>`:""}
<tr><td style="padding:14px 28px 22px">
${d.botao?`<a href="${e(d.botao[1])}" style="display:inline-block;padding:12px 22px;background:#17665d;color:#ffffff;border-radius:10px;font-weight:bold;text-decoration:none;font-size:14px">${e(d.botao[0])}</a>`:""}
${d.nota?`<div style="margin-top:10px;font-size:13px;line-height:19px;color:#6b5a68">${e(d.nota)}</div>`:""}</td></tr>
${detalhes.length?`<tr><td style="padding:14px 28px 22px;border-top:1px solid #ecdcd4"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="font-size:12px;line-height:17px;color:#6b5a68">
${detalhes.map(([k,v])=>`<tr><td style="padding:2px 12px 2px 0;font-weight:bold;vertical-align:top;white-space:nowrap">${e(k)}</td><td style="padding:2px 0;word-break:break-word">${e(v)}</td></tr>`).join("\n")}
</table></td></tr>`:""}
</table></td></tr></table></body></html>`
 const linhas=(l:[string,string][])=>l.map(([k,v])=>k+": "+v).join("\n")
 const texto=[d.titulo+"\n"+d.quem,linhas(d.fichas),d.mensagem,d.nota,detalhes.length?"---\n"+linhas(detalhes):""].filter(Boolean).join("\n\n")
 return {html,texto}
}
