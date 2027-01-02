const {chromium}=require("playwright"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict")
// Execute depois de npx vite build, com Playwright e Chrome locais.
const origem="http://localhost:5196",pasta=path.resolve("dist")
const livro={id:"z",titulo:"Z",arquivo:"z.json",area:"X",volume:1,subtemas:[],cor:"#12766C",minutos:2,secoes:[{id:"b0",titulo:"X",nivel:2}],abertura:{partes:1,blocos:180}}
const texto="## X"+"\n\nX".repeat(180)
const marca={id:"M1",cor:"verde",nota:"",ancora:{capitulo:"z",versao:1,trechos:[{bloco:"b32",inicio:0,fim:1,exato:"X"}],prefixo:"",sufixo:""}}
async function testarRascunho(p,outra,publicar){
 const campo=p.locator(".bb-nota-item textarea").nth(1)
 const link=p.locator(".bb-nota-item__acoes a").nth(1)
 const avisos=[]
 p.on("dialog",async d=>{avisos.push(d.type());await d.dismiss()})
 await campo.fill("X1")
 await p.evaluate(()=>{
  const salvar=Storage.prototype.setItem
  Storage.prototype.setItem=function(k,v){
   if(k==="ped:leitor:v1:z")throw new DOMException("X","QuotaExceededError")
   return salvar.call(this,k,v)
  }
  window.liberar=()=>Storage.prototype.setItem=salvar
 })
 publicar()
 await campo.fill("X2")
 await p.locator(".bb-nota-item [role=status]").waitFor()
 await link.press("Enter")
 assert.deepEqual(avisos,["confirm"])
 assert.equal(await campo.inputValue(),"X2")
 assert.equal(await p.evaluate(()=>JSON.stringify(history.state).includes("X2")||location.href.includes("X2")),false)
 await outra.locator(".bb-nota-item textarea").first().fill("Y1")
 await p.waitForFunction(()=>document.querySelector(".bb-nota-item textarea").value==="Y1")
 assert.equal(await campo.inputValue(),"X2")
 await p.evaluate(()=>window.liberar())
 await p.locator(".bb-nota-item [role=status] button").click()
 await p.locator(".bb-nota-item [role=status]").waitFor({state:"detached"})
 await link.click()
 await p.locator(".lr-rolagem").waitFor()
 await p.goBack()
 await campo.waitFor()
 assert.deepEqual(avisos,["confirm"])
 assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage["ped:leitor:v1:z"]).map(m=>[m.id,m.nota])),
  [["M1","Y1"],["M2","X2"],["M3","N3"]])
}

async function testarHistorico(p,c,outra){
 const campo=p.locator(".bb-nota-item textarea").nth(1)
 await p.locator(".bb-nota-item__acoes a").nth(1).click()
 await p.locator(".lr-rolagem").waitFor()
 await p.goBack()
 await campo.fill("X1")
 const cd=await c.newCDPSession(p)
 const historico=()=>cd.send("Page.getNavigationHistory")
 const {entries,currentIndex}=await historico()
 const url=p.url()
 let aceitar=false,avisos=0
 p.on("dialog",async d=>{
  avisos++
  if(aceitar)await d.accept()
  else await d.dismiss()
 })
 await p.evaluate(()=>{
  const gravar=Storage.prototype.setItem
  Storage.prototype.setItem=function(k,v){
   if(k==="ped:leitor:v1:z"&&window.falhar)throw new DOMException("X","QuotaExceededError")
   return gravar.call(this,k,v)
  }
 })
 for(const delta of [-1,1]){
  const nota=delta<0?"X2":"X4"
  const ir=()=>cd.send("Page.navigateToHistoryEntry",{entryId:entries[currentIndex+delta].id})
  const voltar=async()=>{
   await p.locator(".lr-rolagem").waitFor()
   await cd.send("Page.navigateToHistoryEntry",{entryId:entries[currentIndex].id})
   await campo.waitFor()
  }
  aceitar=false
  await p.evaluate(()=>window.falhar=true)
  await campo.fill(nota)
  await campo.click()
  const antes=avisos
  // O Chrome pode não permitir outro cancelamento sem interação entre os dois.
  await ir()
  await p.waitForTimeout(150)
  assert.equal(avisos,antes+1)
  assert.equal(p.url(),url)
  await ir()
  await p.waitForTimeout(150)
  if(p.url()!==url)await voltar()
  else assert.equal(avisos,antes+2)
  assert.equal(await campo.inputValue(),nota)
  await campo.click()
  const y=await p.evaluate(()=>scrollY)
  await ir()
  await p.waitForTimeout(150)
  assert.equal(p.url(),url)
  assert.equal(await campo.evaluate(el=>el===document.activeElement),true)
  assert.equal(await p.evaluate(()=>scrollY),y)
  await p.evaluate(()=>window.falhar=false)
  await p.locator(".bb-nota-item [role=status] button").click()
  const salvos=avisos
  await ir()
  await voltar()
  assert.equal(avisos,salvos)
  assert.equal(await campo.inputValue(),nota)
  aceitar=true
  await p.evaluate(()=>window.falhar=true)
  await campo.fill("X3")
  await campo.click()
  await ir()
  await voltar()
  assert.equal(avisos,salvos+1)
  assert.equal(await campo.inputValue(),nota)
  assert.deepEqual((await historico()).entries.map(e=>e.id),entries.map(e=>e.id))
 }
 // Sem cancelamento nativo, a outra aba remove a marca enquanto a pessoa está fora.
 await p.evaluate(()=>Object.defineProperty(window,"navigation",{value:undefined}))
 await outra.goto(origem+"/#/resumos/caderno")
 const externo=outra.locator(".bb-nota-item textarea").nth(1)
 const salva=()=>p.evaluate(()=>JSON.parse(localStorage["ped:leitor:v1:z"])[1].nota)
 const janela=p.viewportSize()
 const reduzir=async alvo=>{
  await alvo.evaluate(el=>el.scrollIntoView({block:"center"}))
  await p.setViewportSize({...janela,height:420})
  await p.waitForFunction(el=>{
   const r=el.getBoundingClientRect(),x=r.x+r.width/2
   return document.activeElement===el&&[r.top+3,r.bottom-3].every(y=>el.contains(document.elementFromPoint(x,y)))
  },await alvo.elementHandle())
  const topo=await p.evaluate(()=>scrollY)
  await p.setViewportSize({...janela,height:419})
  await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
  assert.equal(await p.evaluate(()=>scrollY),topo)
  await p.setViewportSize(janela)
 }
 const conflito=p.locator(".bb-nota-conflito")
 const substituir=conflito.getByRole("button",{name:"Salvar meu rascunho"})
 for(const [ir,voltar,id] of [["goBack","goForward","1"],["goForward","goBack","2"]]){
  await p.evaluate(()=>window.falhar=true)
  await campo.fill("D"+id)
  if(id==="1"){
   const abrir=p.locator(".bb-caderno__acoes .bb-botao-ler")
   await p.setViewportSize({width:320,height:844})
   await abrir.evaluate(el=>el.scrollIntoView({block:"center"}))
   await abrir.click()
   await p.keyboard.press("ArrowRight")
   assert.equal(await p.locator(".bb-revisao__nota").textContent(),"D1")
   await p.setViewportSize({width:320,height:420})
   await p.keyboard.press("Escape")
   assert.equal(await abrir.evaluate(el=>{
    const r=el.getBoundingClientRect()
    return el===document.activeElement&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
   }),true)
   assert.equal(await campo.inputValue(),"D1")
   await p.setViewportSize(janela)
  }
  await p[ir]()
  await p.locator(".lr-rolagem").waitFor()
  await externo.fill("E"+id)
  await p[voltar]()
  await conflito.waitFor()
  assert.equal(await campo.inputValue(),"D"+id)
  assert.equal(await salva(),"E"+id)
  await p.evaluate(()=>window.falhar=false)
  await campo.fill("D"+id+"B")
  assert.equal(await salva(),"E"+id)
  await reduzir(campo)
  // Desfazer recupera a edição local sem gravá-la sobre a versão externa.
  await p.getByRole("button",{name:"Remover o destaque"}).nth(1).click()
  const desfazer=p.getByRole("button",{name:"Desfazer a remoção"})
  await reduzir(desfazer)
  await desfazer.evaluate(el=>el.scrollIntoView({block:"center"}))
  await p.setViewportSize({...janela,height:420})
  await p.evaluate(()=>window.falhar=true)
  await desfazer.click()
  assert.equal(await desfazer.evaluate(el=>{
   const r=el.getBoundingClientRect()
   return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
  }),true)
  await p.setViewportSize(janela)
  await p.evaluate(()=>window.falhar=false)
  await desfazer.click()
  await conflito.waitFor()
  assert.equal(await campo.inputValue(),"D"+id+"B")
  assert.equal(await salva(),"E"+id)
  assert.equal(await campo.evaluate(el=>el===document.activeElement),true)
  if(id==="1"){
   if(process.env.CAPTURAS)await conflito.locator("..").screenshot({path:path.join(process.env.CAPTURAS,
    "conflito-"+p.viewportSize().width+"-"+await p.evaluate(()=>document.documentElement.dataset.tema)+".png")})
   await conflito.getByRole("button",{name:"Manter nota salva"}).click()
   assert.equal(await campo.inputValue(),"E1")
  }else{
   aceitar=false
   await substituir.click()
   assert.equal(await salva(),"E2")
   aceitar=true
   // A gravação pode mudar depois da exibição e antes do clique.
   await substituir.evaluate(el=>el.addEventListener("click",()=>{
    const k="ped:leitor:v1:z",lista=JSON.parse(localStorage[k])
    lista[1].nota="E3"
    localStorage[k]=JSON.stringify(lista)
   },{once:true}))
   await substituir.click()
   assert.equal(await salva(),"E3")
   await conflito.getByText("E3",{exact:true}).waitFor()
   await p.evaluate(()=>window.falhar=true)
   await substituir.click()
   assert.equal(await salva(),"E3")
   assert.equal(await campo.inputValue(),"D2B")
   await p.evaluate(()=>window.falhar=false)
   await substituir.click()
   assert.equal(await salva(),"D2B")
  }
  assert.equal(await conflito.count(),0)
 }
 await p.evaluate(()=>window.falhar=true)
 await p.getByRole("button",{name:"Com nota",exact:true}).click()
 await campo.fill("D8")
 await externo.fill("")
 await conflito.waitFor()
 const copia=p.waitForEvent("download")
 await p.locator(".bb-caderno__acoes .bb-botao-linha").click()
 assert(fs.readFileSync(await (await copia).path(),"utf8").includes("D8"))
 await externo.fill("D8")
 await conflito.waitFor({state:"detached"})
 assert.equal(await p.locator(".bb-nota-item [role=status]").count(),0)
 assert.equal(await p.evaluate(()=>window.dispatchEvent(new Event("beforeunload",{cancelable:true}))),true)
 await p.getByRole("button",{name:"Com nota",exact:true}).click()
 await campo.fill("X5")
 await p.goBack()
 await p.locator(".lr-rolagem").waitFor()
 await outra.locator(".bb-nota-item button[aria-label]").nth(1).click()
 await p.goForward()
 const avulsa=p.locator(".bb-nota-sem-marca")
 assert.equal(await avulsa.locator("textarea[readonly]").inputValue(),"X5")
 assert.equal(await p.locator(".bb-notas li").count(),2)
 if(process.env.CAPTURAS)await avulsa.screenshot({path:path.join(process.env.CAPTURAS,
   "pendente-"+p.viewportSize().width+"-"+await p.evaluate(()=>document.documentElement.dataset.tema)+".png")})
 aceitar=false
 await avulsa.locator("button").click()
 assert.equal(await avulsa.count(),1)
 aceitar=true
 await avulsa.locator("button").click()
 assert.equal(await avulsa.count(),0)
 assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage["ped:leitor:v1:z"]).map(m=>m.id)),["M1","M3"])
 assert.equal(await p.evaluate(()=>window.dispatchEvent(new Event("beforeunload",{cancelable:true}))),true)
}

// Passe como argumento outra compilação com nomes diferentes para simular publicação.
async function testar(b,width,tema,versao,historico=false){
 let raiz=pasta,documentos=0,ausentes=0
 const c=await b.newContext({viewport:{width,height:844},hasTouch:true,serviceWorkers:"block",reducedMotion:"reduce"})
 try{
  const p=await c.newPage(),outra=await c.newPage()
  c.setDefaultTimeout(5000)
  await c.route("**/*",r=>{
   const u=new URL(r.request().url()),f=u.pathname.endsWith("/")?u.pathname.slice(1)+"index.html":u.pathname.slice(1)
   if(u.origin!==origem||r.request().method()!=="GET"||f.includes(".."))return r.abort()
   if(f.startsWith("leituras/indice"))return r.fulfill({json:{livros:[livro,{...livro,id:"zz",titulo:"ZZ",arquivo:"zz.json"}]}})
   if(f==="leituras/z.json")return r.fulfill({json:{texto,referencias:[]}})
   if(f.startsWith("leituras/"))return r.fulfill({json:{}})
   if(f.endsWith(".json"))return r.fulfill({json:{provas:[],itens:[],temas:{}}})
   if(f!=="index.html"&&!f.startsWith("assets/"))return r.abort()
   const local=path.join(raiz,f)
   if(versao&&r.request().isNavigationRequest())documentos++
   if(versao&&f.startsWith("assets/Leitor-")&&!fs.existsSync(local))ausentes++
   return fs.existsSync(local)?r.fulfill({path:local}):r.abort()
  })
  await c.addInitScript(({marca,tema})=>{
   localStorage["ped-tema"]=tema
   const k="ped:leitor:v1:z"
   if(!localStorage[k]&&!localStorage["ped:leitor:v1:zz"])localStorage[k]=JSON.stringify([1,2,3].map(n=>({
    ...marca,id:"M"+n,nota:"N"+n,favorita:true,
    ancora:{...marca.ancora,trechos:[{...marca.ancora.trechos[0],bloco:"b"+n*10}]}
   })))
  },{marca,tema})
  const url=origem+"/#/resumos/caderno"
  if(versao)await c.addInitScript(()=>{window.requestIdleCallback=()=>1})
  if(historico==="catalogo"){
   await p.goto(origem+"/#/resumos")
   const abrir=p.locator("[data-guia=caderno]").first()
   await abrir.click()
   const campo=p.locator(".bb-nota-item textarea").nth(1)
   await campo.waitFor()
   const url=p.url()
   const avisos=[]
   p.on("dialog",async d=>{avisos.push(d.type());await d.dismiss()})
   await p.evaluate(()=>{
    const salvar=Storage.prototype.setItem
    Storage.prototype.setItem=function(k,v){
     if(k==="ped:leitor:v1:z")throw new DOMException("X","QuotaExceededError")
     return salvar.call(this,k,v)
    }
    window.liberar=()=>Storage.prototype.setItem=salvar
   })
   await campo.fill("C1")
   await p.locator(".bb-caderno__trilha a").click()
   assert.deepEqual(avisos,["confirm"])
   assert.equal(p.url(),url)
   await p.evaluate(()=>window.liberar())
   await p.locator(".bb-nota-item [role=status] button").click()
   for(let i=0;i<2;i++){
    await p.goBack()
    await abrir.waitFor()
    assert.equal(new URL(p.url()).pathname,"/resumos/")
    await p.goForward()
    await campo.waitFor()
    assert.equal(p.url(),url)
    assert.equal(await campo.inputValue(),"C1")
   }
   assert.deepEqual(avisos,["confirm"])
   console.log(width,tema,"catálogo OK")
   return
  }
  if(historico){
   await p.goto(origem+"/#/resumos/z?bloco=b10")
   await p.locator(".lr-rolagem").waitFor()
   await p.evaluate(()=>location.hash="/resumos/caderno")
   await testarHistorico(p,c,outra)
   console.log(width,tema,"histórico OK")
   return
  }
  await p.goto(url)
  await p.locator(".bb-nota-item").last().waitFor()
  await outra.goto(url)
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.tema),tema)
  if(versao){
   await outra.locator(".bb-nota-item").last().waitFor()
   await testarRascunho(p,outra,()=>{raiz=versao})
   assert.equal(documentos,versao===pasta?2:3)
   assert.equal(ausentes>0,versao!==pasta)
   console.log(width,tema,"rascunho",documentos,ausentes)
   return
  }
  const linhas=outra.locator(".bb-nota-item")
  const alternar=n=>linhas.nth(n).locator("button[aria-pressed]").click()
  await p.getByRole("button",{name:"Favoritos",exact:true}).click()
  const abrir=p.locator(".bb-caderno__acoes .bb-botao-ler")
  // O histórico guarda só o identificador da entrada. A outra aba segue sem filtros.
  const busca=p.locator(".bb-caderno__busca input")
  if(width===390)await p.setViewportSize({width,height:420})
  await busca.fill("N2")
  for(const seletor of [".bb-nota-item__acoes a",".bb-nota-item__onde a",".bb-revisao a"]){
   const revisando=seletor===".bb-revisao a"
   if(revisando)await abrir.click()
   const origem=p.locator(seletor)
   const href=await origem.getAttribute("href")
   if(!revisando)await origem.evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().bottom-innerHeight+2))
   await origem.press("Enter")
   await p.locator(".lr-rolagem").waitFor()
   await p.goBack()
   const alvo=p.locator(revisando?".bb-nota-item__acoes a":seletor)
   await alvo.waitFor()
   assert.equal(await busca.inputValue(),"N2")
   assert.equal(await alvo.getAttribute("href"),href)
   assert.equal(await alvo.evaluate(el=>{
    const r=el.getBoundingClientRect()
    return el===document.activeElement&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
   }),true)
   assert.equal(await p.getByRole("button",{name:"Favoritos",exact:true}).getAttribute("aria-pressed"),"true")
   assert.equal(await p.evaluate(()=>JSON.stringify(history.state).includes("N2")||location.href.includes("N2")),false)
   assert.equal(await linhas.count(),3)
  }
  if(width===390)await p.setViewportSize({width,height:844})
  await busca.fill("")
  await abrir.click()
  await p.keyboard.press("ArrowRight")
  const nota=p.locator(".bb-revisao__nota")
  assert.equal(await nota.textContent(),"N2")
  const destino=()=>p.locator(".bb-revisao a").getAttribute("href")
  const link=await destino()
  await alternar(0)
  await p.locator(".bb-nota-item").nth(2).waitFor({state:"detached"})
  assert.equal(await nota.textContent(),"N2")
  assert.equal(await destino(),link)
  assert.match(await p.locator(".bb-revisao__conta").textContent(),/^1 de 2/)
  await outra.locator("textarea").nth(1).fill("N2B")
  await p.locator(".bb-revisao__nota").filter({hasText:"N2B"}).waitFor()
  await p.keyboard.press("Escape")
  const campo=p.locator(".bb-nota-item textarea").first()
  await campo.focus()
  await alternar(0)
  await p.locator(".bb-nota-item").nth(2).waitFor()
  assert.equal(await p.evaluate(()=>document.activeElement.value),"N2B")
  await p.keyboard.press("End")
  await p.keyboard.type("C")
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage["ped:leitor:v1:z"]).map(m=>[m.id,m.nota])),[["M1","N1"],["M2","N2BC"],["M3","N3"]])
  await abrir.click()
  await alternar(0)
  await nota.waitFor({state:"detached"})
  await alternar(0)
  await p.locator(".bb-nota-item").nth(2).waitFor()
  assert.equal(await nota.count(),0)
  await alternar(2)
  await alternar(1)
  await p.locator(".bb-nota-item").nth(1).waitFor({state:"detached"})
  await abrir.click()
  await alternar(0)
  await nota.waitFor({state:"detached"})
  assert.equal(await p.evaluate(()=>document.activeElement.type),"search")
  await alternar(0)
  await abrir.click()
  await outra.evaluate(()=>localStorage.removeItem("ped:leitor:v1:z"))
  await nota.waitFor({state:"detached"})
  assert.equal(await p.locator(".bb-caderno__trilha a:focus").count(),1)
  // A mesma chave local pode aparecer em livros diferentes.
  await outra.evaluate(m=>{
   for(const id of ["z","zz"])localStorage["ped:leitor:v1:"+id]=JSON.stringify([
    {...m,nota:id,favorita:true,ancora:{...m.ancora,capitulo:id}}
   ])
  },marca)
  await p.locator(".bb-nota-item").nth(1).waitFor()
  await abrir.click()
  await p.keyboard.press("ArrowRight")
  assert.equal(await nota.textContent(),"zz")
  const segundo=await destino()
  await outra.evaluate(()=>localStorage.removeItem("ped:leitor:v1:z"))
  await p.locator(".bb-nota-item").nth(1).waitFor({state:"detached"})
  assert.equal(await destino(),segundo)
  assert.equal(await nota.textContent(),"zz")
  await p.keyboard.press("Escape")
  assert.equal(await abrir.evaluate(el=>el===document.activeElement),true)
  // A recusa só vale nesta aba e nesta chave, sem ocupar espaço em disco.
  await p.evaluate(()=>{
   const gravar=Storage.prototype.setItem
   Storage.prototype.setItem=function(k,v){
    if(k==="ped:leitor:v1:zz")throw new DOMException("X","QuotaExceededError")
    return gravar.call(this,k,v)
   }
   window.retomar=()=>{Storage.prototype.setItem=gravar}
  })
  await campo.fill("R8")
  await p.locator(".bb-nota-item [role=status]").waitFor()
  await outra.reload()
  await outra.locator(".bb-nota-item textarea").first().fill("A9")
  await p.waitForFunction(()=>JSON.parse(localStorage["ped:leitor:v1:zz"])[0].nota==="A9")
  assert.equal(await campo.inputValue(),"R8")
  const arquivo=p.waitForEvent("download")
  await p.locator(".bb-caderno__acoes .bb-botao-linha").click()
  assert.ok(fs.readFileSync(await (await arquivo).path(),"utf8").includes("R8"))
  await abrir.click()
  assert.equal(await nota.textContent(),"R8")
  assert.equal(await p.locator(".bb-revisao [role=status]").count(),1)
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  if(process.env.CAPTURAS)await p.locator(".bb-revisao").screenshot({path:path.join(process.env.CAPTURAS,"revisao-"+width+"-"+tema+".png")})
  await p.keyboard.press("Escape")
  await p.evaluate(()=>window.retomar())
  p.once("dialog",d=>d.accept())
  await p.getByRole("button",{name:"Salvar meu rascunho"}).click()
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage["ped:leitor:v1:zz"])[0].nota),"R8")
  // A inserção antes da marca atual deve atualizar a posição, sem trocar a marca.
  await p.locator(".bb-caderno select").last().selectOption("recentes")
  await abrir.click()
  await outra.evaluate(m=>{
   localStorage["ped:leitor:v1:z"]=JSON.stringify([{...m,nota:"M9",favorita:true,criadaEm:900}])
  },marca)
  await p.locator(".bb-nota-item").nth(1).waitFor()
  assert.equal(await nota.textContent(),"R8")
  await p.keyboard.press("ArrowLeft")
  assert.equal(await nota.textContent(),"M9")
  await p.keyboard.press("ArrowRight")
  assert.equal(await nota.textContent(),"R8")
  assert.equal(await destino(),segundo)
  const caixa=p.locator(".bb-revisao")
  const verificarTopo=async()=>{
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
   assert.deepEqual(await caixa.evaluate(el=>[el.scrollTop,el.contains(document.activeElement)]),[0,true])
  }
  const voltar=async()=>{
   await caixa.locator("button").first().press("Enter")
   await verificarTopo()
   assert.equal(await caixa.locator("button").first().isDisabled(),true)
  }
  await voltar()
  await p.keyboard.press("Escape")
  // No mesmo destaque, preservar a leitura. No próximo, começar pelo topo.
  await outra.evaluate(()=>{
   for(const id of ["z","zz"]){
    const k="ped:leitor:v1:"+id
    const lista=JSON.parse(localStorage[k])
    lista[0].nota=(id+" ").repeat(2400)
    localStorage[k]=JSON.stringify(lista)
   }
  })
  await p.waitForFunction(()=>[...document.querySelectorAll(".bb-nota-item textarea")].every(el=>el.value.length>2000))
  await abrir.click()
  await verificarTopo()
  await caixa.evaluate(el=>el.scrollTop=200)
  await outra.evaluate(()=>localStorage.removeItem("ped:leitor:v1:zz"))
  await p.locator(".bb-nota-item").nth(1).waitFor({state:"detached"})
  assert.equal(await caixa.evaluate(el=>el.scrollTop),200)
  await outra.evaluate(m=>localStorage["ped:leitor:v1:zz"]=JSON.stringify([
   {...m,nota:"Z ".repeat(2400),favorita:true,ancora:{...m.ancora,capitulo:"zz"}}
  ]),marca)
  await p.locator(".bb-nota-item").nth(1).waitFor()
  await p.keyboard.press("ArrowRight")
  await verificarTopo()
  await voltar()
  await caixa.locator(".bb-botao-ler").tap()
  await verificarTopo()
  assert.equal(await destino(),segundo)
  await p.keyboard.press("Escape")
  assert.equal(await abrir.evaluate(el=>el===document.activeElement),true)
  console.log(width,tema,"OK")
 }finally{await c.close()}
}
;(async()=>{
 const b=await chromium.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
 try{for(const width of [390,1440])for(const tema of ["claro","escuro"]){
  await testar(b,width,tema)
  await testar(b,width,tema,undefined,true)
  await testar(b,width,tema,undefined,"catalogo")
  await testar(b,width,tema,pasta)
  if(process.argv[2])await testar(b,width,tema,path.resolve(process.argv[2]))
 }}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
