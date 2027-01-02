// Perfil descartável, sem conta e sem requisições externas. O Chrome só recebe marcadores.
// Executar da raiz com Playwright disponível.
const {chromium}=require("playwright")
const {buildSync}=require('esbuild')
const assert=require("node:assert/strict")
const fonte=`
import {createRoot} from "react-dom/client"
import {createElement,useState} from "react"
import {Backup} from "./src/treino/Backup.tsx"
import {lerDados} from "./src/treino/historico.ts"
const mapa=new Map(["x","y"].map(id=>[id,{id,prova:{id:"z"}}]))
function Painel(){
 const [dados,atualizar]=useState(lerDados)
 function salvar(acao,persistir){
  const novo=acao(lerDados())
  const ok=persistir(novo)
  if(!ok)return false
  atualizar(novo)
  return ok
 }
 return createElement(Backup,{dados,mapa,salvar,aberto:true})
}
createRoot(document.getElementById("app")).render(createElement(Painel))
`
const script=buildSync({stdin:{contents:fonte,resolveDir:process.cwd()},jsx:"automatic",bundle:true,write:false,define:{"import.meta.env.PROD":"true","import.meta.env.BASE_URL":'"/"'}}).outputFiles[0].text
const base="http://127.0.0.1:5399/"
const dados=id=>({historico:[],favoritas:[id],notas:{[id]:id.toUpperCase()}})
const a={
 "ped:estudo:v1":dados("x"),
 "ped:flashcards:v1:pessoais":[{id:"meu-00000000-0000-0000-0000-000000000001",assunto:"X",frente:"Y",verso:"Z",em:1}],
 "ped:livros:favoritos":["x"],
 "ped:livros:lidos":["x"],
 "ped:leitor:v1:x:pos":"b1",
 "ped:livros:leituras":{x:{bloco:"b1",fracao:0.2,progresso:20,em:1}},
 "ped:perfil:v1":{nome:"X",etapa:"",prova:""},
 "ped:conquistas:v1":{ganhas:{},avisos:true,pendentes:[]},
 "ped:ritmo:v1":{minutos:30},
 "ped:flashcards:v1":{versao:1,cartoes:{"x-x":{em:1,marcado:true}},limites:{novos:20,revisoes:200,em:0}}}
const b={"ped:estudo:v1":dados("y"),
 "ped:livros:favoritos":["y"],
 "ped:leitor:v1:y:pos":"b2",
 "ped:tema":"X"}
async function abrir(ctx,semente){
 const p=await ctx.newPage()
 p.setDefaultTimeout(5000)
 await p.route("**/*",r=>{
  const u=r.request().url()
  if(u===base)return r.fulfill({contentType:"text/html",body:'<div id="app"></div><script src="/x.js"></script>'})
  if(u===base+"x.js")return r.fulfill({contentType:"application/javascript",body:script})
  if(u===base+"leituras/indice.json")return r.fulfill({json:{livros:[{id:"x",titulo:"X"},{id:"y",titulo:"Y"}]}})
  return r.abort()
 })
 await p.goto(base)
 if(semente){
  await p.evaluate(o=>{for(const [k,v] of Object.entries(o))localStorage.setItem(k,JSON.stringify(v))},semente)
  await p.reload()
 }
 await p.locator("input[type=file]").waitFor()
 return p
}
const estado=p=>p.evaluate(()=>Object.fromEntries(Object.entries(localStorage).map(([k,v])=>[k,JSON.parse(v)])))
async function exportar(p){
 const d=p.waitForEvent("download")
 await p.getByRole("button",{name:"Baixar cópia"}).click()
 const download=await d,partes=[]
 for await(const chunk of await download.createReadStream())partes.push(chunk)
 await download.delete()
 return JSON.parse(Buffer.concat(partes))
}
async function importar(p,texto,valido=true){
 await p.locator("input[type=file]").setInputFiles({name:"x.json",mimeType:"application/json",buffer:Buffer.from(texto)})
 const unir=p.getByRole("button",{name:"Unir ao meu histórico"})
 if(!valido){await p.getByRole("alert").waitFor();assert.equal(await unir.count(),0);return}
 await unir.click()
 await p.waitForFunction(()=>document.querySelector('details:first-of-type [role=alert]')||document.querySelector('details:first-of-type [role=status]')?.textContent.includes("integrada"))
}
;(async()=>{
 const chrome=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
 try{
  const origem=await chrome.newContext({serviceWorkers:"block"})
  const inicial=await abrir(origem,a)
  const arquivo=await exportar(inicial)
  assert.equal(arquivo.cartoesPessoais.length,1)
  assert.equal(arquivo.estudo.posicoes.x,"b1")
  assert.equal(arquivo.flashcards.cartoes["x-x"].marcado,true)
  await inicial.evaluate(()=>localStorage.setItem("ped:flashcards:v1","{"))
  let baixou=false
  inicial.on("download",()=>{baixou=true})
  await inicial.getByRole("button",{name:"Baixar cópia"}).click()
  await inicial.getByRole("alert").waitFor()
  assert(!baixou)
  await origem.close()
  for(const width of [320,390,1440])for(const tema of ["claro","escuro"]){
    const ctx=await chrome.newContext({serviceWorkers:"block",reducedMotion:"reduce",viewport:{width,height:844}})
    const p=await abrir(ctx,{"ped:estudo:v1":{...dados("x"),notas:{x:"Z"}},"ped:ritmo:v1":{teto:15}})
    await p.evaluate(t=>{
      document.documentElement.dataset.tema=t
      document.querySelector("#app").className="cad-backup"
      document.body.className="cad"
      document.body.style.maxWidth="720px"
      document.body.style.margin="auto"
    },tema)
    for(const path of ["src/estilo.css","src/treino/minha-pagina.css"])await p.addStyleTag({path})
    const campo=p.locator("input[type=file]"),caixa=p.locator("input[type=checkbox]")
    const mesmo={name:"x.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({...arquivo,ritmo:{teto:15,retomadaEm:"2027-01-31"}}))}
    for(const fonte of [16,32]){
      await p.evaluate(f=>document.body.style.fontSize=document.documentElement.style.fontSize=f+"px",fonte)
      await campo.setInputFiles(mesmo)
      await caixa.focus()
      await p.keyboard.press("Space")
      assert.ok(await caixa.isChecked())
      await p.locator(".copia-local section details summary").first().click()
      const medidas=await p.evaluate(()=>{
        const caixa=document.querySelector(".copia-local input[type=checkbox]")
        caixa.scrollIntoView({block:"center",behavior:"instant"})
        const r=caixa.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
        const pontos=Array.from({length:44},(_,i)=>document.elementFromPoint(x,y+i-21.5)?.closest("label")===caixa.closest("label")).filter(Boolean).length
        const seletor=document.querySelector(".copia-local select")
        const horizontal=Array.from({length:44},(_,i)=>document.elementFromPoint(x+i-21.5,y)?.closest("label")===caixa.closest("label")).filter(Boolean).length
        const ctx=document.createElement("canvas").getContext("2d")
        ctx.font=getComputedStyle(seletor).font
        const cabem=[...seletor.options].every(o=>ctx.measureText(o.text).width+16<=seletor.clientWidth)
        return [pontos,horizontal,seletor.offsetHeight,document.documentElement.scrollWidth-innerWidth,cabem]
      })
      console.log(width,tema,fonte,medidas)
      assert.deepEqual(medidas.slice(0,2),[44,44])
      assert.ok(medidas[2]>=44)
      assert.equal(medidas[3],0)
      assert.ok(medidas[4])
      await p.getByRole("button",{name:"Cancelar"}).click()
      await p.waitForFunction(()=>document.activeElement===document.querySelector("input[type=file]")&&!document.activeElement.value)
    }
    await ctx.close()
  }
  const texto=JSON.stringify(arquivo)
  const ctx=await chrome.newContext({serviceWorkers:"block"})
  const p=await abrir(ctx,b)
  for(const invalido of [texto.slice(0,-3),JSON.stringify({...arquivo,notas:undefined}),JSON.stringify({...arquivo,estudo:{...arquivo.estudo,posicoes:null}})]){
   await importar(p,invalido,false);assert.deepEqual(await estado(p),b)
  }
  console.log("incompletos OK")
  await p.setViewportSize({width:320,height:900})
  await p.evaluate(()=>{document.querySelector("#app").className="cad-backup";document.body.className="cad"})
  for(const path of ["src/estilo.css","src/treino/minha-pagina.css"])await p.addStyleTag({path})
  const nome="x".repeat(100)+".json"
  const selecionar=()=>p.locator("input[type=file]").setInputFiles({name:nome,mimeType:"application/json",buffer:Buffer.from(texto)})
  await selecionar()
  await p.locator(".copia-local__nome").waitFor()
  assert.equal(await p.locator(".copia-local__nome").textContent(),nome)
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert(await p.locator(".copia-local :is(button,input[type=file])").evaluateAll(itens=>
   itens.length===4&&itens.every(e=>e.offsetHeight>=44)))
  await p.getByRole("button",{name:"Cancelar"}).click()
  await p.waitForFunction(()=>document.querySelector('input[type=file]').files.length===0)
  assert.deepEqual(await estado(p),b)
  await importar(p,texto)
  const resultado=await estado(p)
  assert.deepEqual(resultado["ped:estudo:v1"].favoritas,["y","x"])
  const alvos=Object.keys(resultado).filter(k=>JSON.stringify(resultado[k])!==JSON.stringify(b[k]))
  assert.equal(alvos.length,10)
  assert.deepEqual(resultado["ped:livros:favoritos"],["y","x"])
  assert.equal(resultado["ped:flashcards:v1:pessoais"].length,1)
  assert.equal(resultado["ped:leitor:v1:y:pos"],"b2")
  assert.equal(resultado["ped:leitor:v1:x:pos"],"b1")
  await importar(p,texto)
  assert.deepEqual(await estado(p),resultado)
  await p.close()
  const nova=await abrir(ctx)
  assert.deepEqual(await estado(nova),resultado)
  console.log("repetir OK")
  await ctx.close()
  for(const chave of alvos){
   const c=await chrome.newContext({serviceWorkers:"block"})
   const t=await abrir(c,b)
   const anterior=await exportar(t)
   await t.evaluate(k=>{
    window.eventos=0
    for(const evento of ["ped:flashcards","ped:cartoes-pessoais"])window.addEventListener(evento,()=>window.eventos++)
    const salvar=Storage.prototype.setItem
    Storage.prototype.setItem=function(nome,v){
     if(nome===k){Storage.prototype.setItem=salvar;throw new DOMException("X","QuotaExceededError")}
     return salvar.call(this,nome,v)
    }
   },chave)
   await importar(t,texto)
   const apos=await estado(t)
   assert.equal(await t.getByRole("alert").count(),1)
   assert.equal(await t.evaluate(()=>window.eventos),0)
   assert.deepEqual(apos,b)
   const outra=await exportar(t)
   assert.deepEqual({...outra,exportadoEm:null},{...anterior,exportadoEm:null})
   await t.getByRole("button",{name:"Unir ao meu histórico"}).click()
   await t.waitForFunction(()=>document.querySelector('details:first-of-type [role=status]')?.textContent.includes("integrada"))
   assert.deepEqual(await estado(t),resultado)
   await t.reload()
   assert.deepEqual(await estado(t),resultado)
   await c.close()
  }
  console.log(alvos.length,"recusas e novas tentativas OK")
  for(const alteracao of ["nota","ritmo"]){
   const c=await chrome.newContext({serviceWorkers:"block"})
   const t=await abrir(c,b),outra=await abrir(c)
   await t.locator("input[type=file]").setInputFiles({name:"x.json",mimeType:"application/json",buffer:Buffer.from(texto)})
   const confirmar=t.getByRole("button",{name:"Unir ao meu histórico"})
   await confirmar.waitFor()
   await outra.evaluate(alvo=>{
    if(alvo==="ritmo")localStorage.setItem("ped:ritmo:v1",JSON.stringify({minutos:45}))
    else{
     const local=JSON.parse(localStorage.getItem("ped:estudo:v1"))
     local.notas.x="Z"
     localStorage.setItem("ped:estudo:v1",JSON.stringify(local))
    }
   },alteracao)
   const antes=await estado(outra)
   await confirmar.click()
   await t.getByRole("alert").waitFor()
   assert.deepEqual(await estado(t),antes)
   await c.close()
  }
  console.log("alterações em outra aba OK")
  const marca={id:"1",nota:"X",cor:"verde",favorita:true,ancora:{capitulo:"x",versao:1,prefixo:"",sufixo:"",trechos:[{bloco:"b1",inicio:0,fim:1,exato:"X"}]}}
  const grifo="ped:leitor:v1:x",favoritos="ped:livros:favoritos",dadosLocais="ped:estudo:v1"
  const antigo=JSON.stringify({...arquivo,estudo:{...arquivo.estudo,grifos:{x:[marca]}}})
  const mudancas={
   [grifo]:[],[favoritos]:[],[dadosLocais]:{...dados("x"),favoritas:[]},
   "ped:livros:lidos":[],
   "ped:perfil:v1":{nome:"",etapa:"",prova:""}
  }
  const recentes={
   "ped:livros:leituras":{x:{bloco:"b4",fracao:0.6,progresso:60,em:4}},
   "ped:leitor:v1:x:pos":"b4",
   "ped:conquistas:v1":{ganhas:{},avisos:false,pendentes:[]},
   "ped:flashcards:v1":{versao:1,cartoes:{"x-x":{em:1,marcasEm:4}},limites:{novos:9,revisoes:100,em:4}}
  }
  for(const edicao of [...Object.entries(mudancas).map(([k,v])=>({[k]:v})),{[grifo]:[{...marca,favorita:false}]},{...mudancas,...recentes},recentes]){
   const c=await chrome.newContext({serviceWorkers:"block"})
   const t=await abrir(c,{...a,[grifo]:[marca]})
   const outra=await abrir(c)
   const confirmar=t.getByRole("button",{name:"Unir ao meu histórico"})
   await t.locator("input[type=file]").setInputFiles({name:"x.json",mimeType:"application/json",buffer:Buffer.from(antigo)})
   await confirmar.waitFor()
   await outra.evaluate(o=>{for(const [k,v] of Object.entries(o))localStorage.setItem(k,JSON.stringify(v))},edicao)
   const antes=await estado(outra)
   await confirmar.focus()
   await t.keyboard.press("Enter")
   const depois=await estado(outra)
   if(edicao!==recentes){
    await t.getByRole("alert").waitFor()
    assert.deepEqual(depois,antes)
    assert.equal(await confirmar.count(),0)
    await t.waitForFunction(()=>document.activeElement.matches('input[type=file]'))
    await t.reload()
    assert.deepEqual(await estado(t),antes)
    await t.locator("input[type=file]").setInputFiles({name:"x.json",mimeType:"application/json",buffer:Buffer.from(antigo)})
    await t.getByRole("button",{name:"Cancelar",exact:true}).focus()
    await t.keyboard.press("Enter")
    await t.waitForFunction(()=>document.activeElement.matches('input[type=file]'))
    assert.deepEqual(await estado(t),antes)
    await importar(t,antigo)
    const integrado=await estado(t)
    assert.equal(integrado[grifo].length,1)
    assert.deepEqual(integrado[favoritos],["x"])
    assert.deepEqual(integrado[dadosLocais].favoritas,["x"])
    await t.reload()
    await importar(t,antigo)
    assert.deepEqual(await estado(t),integrado)
   }else{
    assert.equal(await t.getByRole("alert").count(),0)
    for(const [k,v] of Object.entries(recentes))assert.deepEqual(depois[k],v)
    await t.reload()
    await importar(t,antigo)
    assert.deepEqual(await estado(t),depois)
   }
   await c.close()
  }
  console.log("prévia e segunda aba OK")
  const legado=await chrome.newContext({serviceWorkers:"block"})
  const t=await abrir(legado,b)
  await importar(t,JSON.stringify({aplicativo:arquivo.aplicativo,versao:1,...dados("x")}))
  assert.deepEqual(await estado(t),{...b,"ped:estudo:v1":resultado["ped:estudo:v1"]})
  await legado.close()
  console.log("cópia anterior OK")
 }finally{await chrome.close()}
})().catch(e=>{console.error(e.message.slice(0,150));process.exitCode=1})
