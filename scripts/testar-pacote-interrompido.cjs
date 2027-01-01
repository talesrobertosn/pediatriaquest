// Chrome e Playwright locais. Cada cenário usa um perfil descartável em loopback.
// O painel, o instalador, o carregador de índice e o serviço de rede são reais.
const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const {readFileSync}=require('node:fs')
const {createServer}=require('node:http')
const {createHash}=require('node:crypto')
const assert=require('node:assert/strict')
const sw=readFileSync('public/ped-offline.js','utf8')
function versao(id){
 const nome='leituras/indice-'+id.repeat(20)+'.json'
 const script=buildSync({
  stdin:{contents:`
    export * from "./src/treino/pacote.ts"
    export {carregarLivros} from "./src/biblioteca/arquivos.ts"
    import {createRoot} from "react-dom/client"
    import {createElement} from "react"
    import {EstudoOffline} from "./src/treino/EstudoOffline.tsx"
    export function montar(){
      const painel=document.createElement("div")
      painel.className="cad-backup"
      document.body.append(painel)
      createRoot(painel).render(createElement(EstudoOffline))
    }
  `,resolveDir:process.cwd()},
  bundle:true,jsx:'automatic',format:'iife',globalName:'api',
  define:{'import.meta.env.PROD':'true','import.meta.env.BASE_URL':'"/"',__INDICE_LIVROS__:JSON.stringify(nome.slice(9))},write:false,minify:true
 }).outputFiles[0].text
 const arquivos={
  'index.html':'<!doctype html><html data-id="'+id+'"><script src="/assets/'+id+'.js"></script></html>',
  ['assets/'+id+'.js']:script,'treino.json':JSON.stringify({id}),
  [nome]:JSON.stringify({livros:[{id:"z",volume:id}]})
 }
 const pacote={versao:id.repeat(12),arquivos:Object.entries(arquivos).map(([nome,body])=>({nome,bytes:Buffer.byteLength(body),integridade:"sha256-"+createHash('sha256').update(body).digest('base64')}))}
 return {...arquivos,'pacote.json':JSON.stringify(pacote),'ped-offline.js':'self.inicialPed='+JSON.stringify({versao:id,arquivos:['index.html','assets/'+id+'.js']})+';\n'+sw}
}
const versoes={a:versao('a'),b:versao('b')}
let atual='a',falhar=false,semRede=false,modo
const server=createServer((r,s)=>{
 // O serviço pode continuar com rede mesmo após setOffline na aba.
 if(semRede)return modo==="servidor"?s.writeHead(503).end():r.socket.destroy()
 if(falhar&&r.url.startsWith("/leituras/")&&modo!=="servidor")return
 const nome=r.url.slice(1)||'index.html'
 const dado=versoes[atual][nome]
 if(!dado||falhar&&nome.startsWith('leituras/'))return s.writeHead(503).end()
 s.writeHead(200,{'Content-Type':nome.endsWith('.js')?'application/javascript':nome.endsWith('.json')?'application/json':'text/html','Cache-Control':'no-store'}).end(dado)
})
async function teclado(p,sair){
 for(const path of ["src/estilo.css","src/treino/minha-pagina.css"])await p.addStyleTag({path})
 await p.evaluate(()=>api.montar())
 const titulo=p.locator("summary")
 await titulo.click()
 const atualizar=p.getByRole("button",{name:"Atualizar pacote"})
 await atualizar.focus()
 await p.evaluate(()=>{
  const abrir=CacheStorage.prototype.open
  CacheStorage.prototype.open=async function(nome){
   const cache=await abrir.call(this,nome)
   if(nome==="ped-estudo-v1:"+location.origin+"/"){
    CacheStorage.prototype.open=abrir
    await new Promise(resolve=>window.liberar=resolve)
   }
   return cache
  }
 })
 await p.keyboard.press("Enter")
 await p.waitForFunction(()=>!!window.liberar)
 const cancelar=p.getByRole("button",{name:"Cancelar download"})
 const focado=alvo=>alvo.evaluate(e=>document.activeElement===e&&e.offsetHeight>=44)
 assert(await focado(cancelar))
 await p.keyboard.press("Enter")
 if(sair)await p.keyboard.press("Shift+Tab")
 await p.evaluate(()=>window.liberar())
 await atualizar.waitFor()
 assert(await focado(sair?titulo:atualizar))
}
async function testar(b,base){
 atual="a";falhar=false;semRede=false
 const ctx=await b.newContext({viewport:{width:390,height:844}})
 const p=await ctx.newPage()
 p.setDefaultTimeout(8000)
 await p.goto(base)
 const instalar=(aba=p)=>aba.evaluate(async()=>{
  const controle=window.controle=new AbortController()
  const pacote=await api.consultarPacote()
  let prontos=0
  try{await api.instalar(pacote,n=>window.prontos=prontos=n,controle.signal);return 'ok'}catch{return prontos}
 })
 const estado=(aba=p)=>aba.evaluate(async()=>{
  const i=await api.instalado()
  const copias=(await caches.keys()).filter(x=>x.startsWith('ped-estudo-v1:')&&x.includes('/:' )).length
  const ids=await api.carregarLivros().then(ls=>ls.map(l=>l.id+l.volume)).catch(e=>[e.message])
  return {posicao:localStorage.getItem('ped:leitor:v1:z:pos'),html:document.documentElement.dataset.id,versao:i?.versao[0],copias,ids,tema:localStorage.getItem('ped-tema'),favoritos:localStorage.getItem('ped:livros:favoritos')}
 })
 await p.evaluate(()=>{localStorage.setItem('ped:leitor:v1:z:pos','"b3"');localStorage.setItem('ped-tema' ,'escuro');localStorage.setItem('ped:livros:favoritos','["z"]')})
 assert.equal(await instalar(),'ok')
 await p.waitForFunction(()=>navigator.serviceWorker.controller)
 semRede=true;await ctx.setOffline(true)
 await p.reload()
 assert.deepEqual((await estado()).ids,["za"])
 const outra=await ctx.newPage()
 await outra.goto(base)
 assert.deepEqual((await estado(outra)).ids,["za"])
 semRede=false;await ctx.setOffline(false)
 const origem=await p.evaluate(()=>api.instalado())
 atual='b'
 await p.evaluate(async()=>{
  const r=await navigator.serviceWorker.ready
  await r.update()
  const w=r.installing||r.waiting
  await new Promise(resolve=>{navigator.serviceWorker.addEventListener("controllerchange",resolve,{once:true});w.postMessage("atualizar")})
 })
 falhar=["servidor","cancelar","fechar"].includes(modo)
 if(modo.startsWith("teclado"))await teclado(p,modo==="teclado-sair")
 else if(!falhar){
  // Apenas no perfil descartável. A cota e o disco do computador não mudam.
  await p.evaluate(modo=>{
   const gravar=Cache.prototype.put
   const abrir=CacheStorage.prototype.open
   window.eventos=[]
   let gravacoes=0
   Cache.prototype.put=async function(url,resposta){
    if(modo==="arquivo"&&++gravacoes===4){
     window.eventos.push("arquivo")
     throw new DOMException("X","QuotaExceededError")
    }
    if(String(url).endsWith("/pacote.json")){
     const dados=await resposta.clone().json()
     const etapa=dados.arquivos?"manifesto":"registro"
     window.eventos.push(etapa)
     if(modo===etapa)throw new DOMException("X","QuotaExceededError")
    }
    return gravar.call(this,url,resposta)
   }
   CacheStorage.prototype.open=async function(nome){
    const cache=await abrir.call(this,nome)
    if(modo==="cancelar-registro"&&nome==="ped-estudo-v1:"+location.origin+"/"){
     window.eventos.push("cancelar")
     window.controle.abort()
    }
    return cache
   }
  },modo)
  const resultado=await instalar()
  const esperado={arquivo:["arquivo"],manifesto:["manifesto"],registro:["manifesto","registro"],
    "cancelar-registro":["manifesto","cancelar"]}
  assert.deepEqual(await p.evaluate(()=>window.eventos),esperado[modo])
  assert.equal(resultado,modo==="arquivo"?3:4)
 }else if(modo==="servidor")assert.equal(await instalar(),3)
 else{
  const pendente=instalar(outra).catch(()=>"fechada")
  await outra.waitForFunction(()=>window.prontos===3)
  assert.equal(await instalar(),0)
  if(modo==="cancelar")await outra.evaluate(()=>window.controle.abort())
  else await outra.close()
  assert.equal(await pendente,modo==="cancelar"?3:"fechada")
 }
 semRede=true;await ctx.setOffline(true)
 await p.reload()
 const conferir=async()=>p.evaluate(async()=>{
  const atual=await api.instalado()
  return {atual,resultado:await api.auditarPacote(atual)}
 })
 const integro={falhas:0,bytes:0,ativo:true}
 assert.deepEqual(await conferir(),{atual:origem,resultado:integro})
 const anterior=await estado()
 // Uma aba fechada pode deixar uma cópia parcial até a próxima instalação.
 assert(anterior.copias===1||(modo==="fechar"&&anterior.copias===2))
 falhar=false
 semRede=false;await ctx.setOffline(false)
 assert.equal(await instalar(),'ok')
 semRede=true;await ctx.setOffline(true)
 await p.reload()
 const nova=await estado()
 const depois=await conferir()
 assert.notEqual(depois.atual.cache,origem.cache)
 assert.deepEqual(depois.resultado,integro)

 for(const [id,x] of [['a',anterior],['b',nova]])assert.deepEqual(x,{posicao:'"b3"',html:id,versao:id,copias:id==="a"?anterior.copias:1,ids:['z'+id],tema:'escuro',favoritos:'["z"]'})
 if(!outra.isClosed()){
  await outra.reload()
  assert.deepEqual(await estado(outra),nova)
 }
 await ctx.close()
 console.log(modo,"OK")
}
server.listen(0,'127.0.0.1',async()=>{
 let b
 try{
  b=await chromium.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
  for(modo of ["servidor","cancelar","fechar","arquivo","manifesto","registro","cancelar-registro","teclado","teclado-sair"])await testar(b,'http://127.0.0.1:'+server.address().port+'/')
 }catch(e){
  console.error(e)
  process.exitCode=1
 }finally{
  await b?.close()
  server.close()
  server.closeAllConnections()
 }
})
