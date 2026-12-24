import {avisar,cartaAluno,cartaVenda,tipoDe,type Venda} from "../functions/_shared/avisos.ts"
import {Adiar} from "../functions/_shared/correio.ts"
import {conferirAnexos,descreverSituacao,suporte} from "../functions/_shared/suporte.ts"

const ambiente:Record<string,string>={SUPABASE_URL:"https://exemplo.invalid",SUPABASE_SERVICE_ROLE_KEY:"local",RESEND_API_KEY:"re_simulado",
 EMAIL_REMETENTE:"Ped Questões <teste@example.invalid>",EMAIL_RESPONDER_PARA:"volta@example.invalid",PED_AVISOS_PARA:"equipe@example.invalid"}
const env=(k:string)=>ambiente[k]??""
function conferir(ok:unknown,oque=""){if(!ok)throw Error("verificação falhou "+oque)}
const venda:Venda={pedido:crypto.randomUUID(),usuario:crypto.randomUUID(),nome:"Ana <b>Lima</b>",email:"ana@example.invalid",plano:"anual",meio:"pix",centavos:71760,
 situacao:"approved",pagamento:"777",estado:"approved",aprovado:"2026-12-24T01:30:00Z",renovacao:false,ate:"2027-12-24T01:30:00Z"}
type Corpo={to:string[];subject:string;html:string;text:string;reply_to?:string;attachments?:{filename:string}[]}
/** Banco e Resend simulados. As chaves reservadas ficam guardadas, como na tabela. */
function rede(v:unknown=venda,status=200){
 const e={cartas:[] as Corpo[],estados:new Map<string,string>(),assuntos:[] as string[],status}
 const http:typeof fetch=async(url,o)=>{
  const u=String(url),b=o?.body?JSON.parse(String(o.body)):null
  if(u.includes("resend.com")){
   if(e.status!==200)return Response.json({},{status:e.status})
   conferir(new Headers(o?.headers).get("Idempotency-Key")?.startsWith("ped/"));e.cartas.push(b);return Response.json({id:"re_1"})
  }
  if(u.endsWith("ped_mp_aviso"))return Response.json(v)
  if(u.endsWith("ped_suporte_conta"))return Response.json({nome:"Ana Lima",assinatura:{plano:"anual",meio:"cartao",ate:"2027-12-24T12:00:00Z",renova:true},ultimo:null})
  if(u.endsWith("/user"))return Response.json({id:venda.usuario,email:"ana@example.invalid"})
  const {acao,d}=b,atual=e.estados.get(d.chave)
  if(acao==="reservar"){if(atual&&atual!=="falhou")return Response.json(false);e.estados.set(d.chave,"enviando");e.assuntos.push(d.assunto);return Response.json(true)}
  e.estados.set(d.chave,acao);return Response.json(true)
 }
 return Object.assign(e,{http})
}
Deno.test("uma venda manda um e-mail à equipe e um ao aluno, uma vez só",async()=>{
 const r=rede(),c={env,http:r.http}
 await avisar(c,venda.pedido,"777");await avisar(c,venda.pedido,"777")
 conferir(r.cartas.length===2)
 const [equipe,aluno]=r.cartas
 conferir(!r.assuntos.join().includes("Lima")&&equipe.subject.includes("Lima"),"nome fora do registro")
 conferir(equipe.to[0]===ambiente.PED_AVISOS_PARA&&equipe.reply_to===venda.email&&equipe.subject.startsWith("Nova assinatura: Anual, R$ 717,60"),"equipe")
 for(const t of ["ana@example.invalid","R$ 717,60","Anual (12 meses)","Pix","23/12/2026","22:30","777"])conferir(equipe.text.includes(t),t)
 conferir(!equipe.html.includes("<b>Lima")&&equipe.html.includes("&lt;b&gt;Lima"),"escape")
 conferir(aluno.to[0]===venda.email&&aluno.reply_to===ambiente.EMAIL_RESPONDER_PARA&&aluno.text.includes("23 de dezembro de 2027")&&!aluno.text.includes("717"),"aluno")
})
Deno.test("cada situação tem o seu aviso",()=>{
 const x=(v:Partial<Venda>)=>tipoDe({...venda,...v})
 conferir(x({renovacao:true})==="renovacao"&&x({estado:"refunded"})==="devolucao"&&x({estado:"charged_back"})==="contestacao")
 conferir(x({estado:"rejected",meio:"cartao"})==="recusa"&&x({estado:"rejected"})===null&&x({estado:"pending"})===null)
 conferir(x({pagamento:null,estado:null,meio:"cartao",situacao:"cancelled"})==="cancelamento"&&x({pagamento:null,estado:null,meio:"cartao",situacao:"authorized"})===null&&x({pagamento:null,estado:null,situacao:"cancelled"})===null)
 conferir(cartaAluno(venda,"contestacao")===null&&cartaAluno(venda,"recusa")===null&&cartaAluno({...venda,ate:null},"cancelamento")?.texto.includes("cancelamento"))
 for(const t of ["compra","renovacao","devolucao","contestacao","cancelamento","recusa"] as const)conferir(!/undefined|null|Orto/.test(cartaVenda({...venda,email:null,nome:null,usuario:null,ate:null,aprovado:null,pagamento:null},t).texto),t)
})
Deno.test("Resend fora do ar pede nova tentativa; sem configuração nada sai e nada quebra",async()=>{
 const r=rede(venda,500),c={env,http:r.http}
 let e:unknown;try{await avisar(c,venda.pedido,"777")}catch(x){e=x}
 conferir(e instanceof Adiar&&[...r.estados.values()].join()==="falhou,falhou")
 r.status=200;await avisar(c,venda.pedido,"777");conferir(r.cartas.length===2)
 const s=rede(venda,403);await avisar({env,http:s.http},venda.pedido,"777");conferir([...s.estados.values()].join()==="falhou,falhou")
 const n=rede();await avisar({env:k=>k==="RESEND_API_KEY"?"":env(k),http:n.http},venda.pedido,"777");conferir(!n.cartas.length&&!n.estados.size)
})
let ip=0
const pedir=(corpo:object,h:Record<string,string>={})=>new Request("https://x.invalid",{method:"POST",headers:{origin:"https://pedquestoes.com.br","x-real-ip":"10.0.0."+(++ip),...h},body:JSON.stringify(corpo)})
const msg={motivo:"pagar",mensagem:"Cliquei em gerar Pix e deu erro.",email:"visita@example.invalid",campos:{Plano:"Anual",Pagamento:"Pix",Outro:"x"},contexto:{pagina:"https://pedquestoes.com.br/#/planos"}}
Deno.test("suporte de visitante e de aluno",async()=>{
 const r=rede(),c={env,http:r.http}
 conferir((await suporte(pedir(msg),c)).status===200)
 let m=r.cartas[0];conferir(m.reply_to===msg.email&&m.subject==="[Suporte] Não consegui assinar ou pagar"&&m.text.includes("Visitante, sem conta")&&m.text.includes("Plano: Anual")&&!m.text.includes("Outro: x"))
 conferir((await suporte(pedir({...msg,email:"",motivo:"questao",questao:"tep-2019:12",imagens:[{nome:"Tela é.png",tipo:"image/png",base64:"iVBORw0KGgoAAAA="}]},{authorization:"Bearer eyteste"}),c)).status===200)
 m=r.cartas[1];conferir(m.reply_to==="ana@example.invalid"&&m.subject==="[Suporte] Erro na questão tep-2019:12 · Ana Lima"&&m.text.includes("Anual no cartão, ativa até 24/12/2027, com renovação")&&m.attachments?.[0].filename==="Tela-e.png")
 conferir((await suporte(pedir({...msg,motivo:"dados",exclusao:true}),c)).status===200&&r.cartas[2].subject==="[Suporte] Pedido de exclusão da conta")
})
Deno.test("suporte recusa o que não serve",async()=>{
 const r=rede(),c={env,http:r.http},cod=async(q:Request,k=c)=>{const x=await suporte(q,k);return x.status+" "+((await x.json()).erro??"ok")}
 conferir(await cod(pedir({...msg,site:"spam"}))==="200 ok"&&!r.cartas.length,"isca")
 conferir(await cod(pedir({...msg,mensagem:"oi"}))==="400 mensagem_curta")
 conferir(await cod(pedir({...msg,email:"a@b"}))==="400 email_invalido")
 conferir(await cod(pedir({...msg,email:"a@b.com\nbcc: x@y.com"}))==="400 email_invalido")
 conferir(await cod(pedir({...msg,imagens:[{tipo:"image/png",base64:"PHNjcmlwdD4="}]}))==="400 anexo_invalido")
 conferir(await cod(pedir(msg,{origin:"https://outro.invalid"}))==="403 origem")
 conferir(await cod(pedir(msg),{env:k=>k.startsWith("RESEND")?"":env(k),http:r.http})==="503 email_nao_configurado")
 const f=rede(venda,500);conferir(await cod(pedir(msg),{env,http:f.http})==="502 envio_falhou")
 const h={"x-real-ip":"10.9.9.9"};for(let i=0;i<3;i++)conferir(await cod(pedir(msg,h))==="200 ok");conferir(await cod(pedir(msg,h))==="429 muitas_mensagens")
 conferir(conferirAnexos(Array(4).fill({})).erro==="anexos_demais"&&conferirAnexos([{tipo:"image/png",base64:"iVBORw0KGgo"+"A".repeat(2_800_000)}]).erro==="anexo_grande")
 conferir(descreverSituacao({nome:null,assinatura:null,ultimo:{plano:"mensal",meio:"pix",estado:"pending"}}).includes("aguardando pagamento")&&descreverSituacao(null).startsWith("Não consegui"))
})
