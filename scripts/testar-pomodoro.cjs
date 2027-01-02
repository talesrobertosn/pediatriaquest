// Relógio simulado em abas locais. Som desligado, sem abrir uma sessão de treino.
const {chromium}=require("playwright")
const {buildSync}=require("esbuild")
const assert=require("node:assert/strict")
const fonte=`
import {createRoot} from "react-dom/client"
import {useState} from "react"
import {usarPomodoro,usarPreferenciasSessao} from "./src/treino/sessao/preferencias"
function Painel(){
  const [ligado,ligar]=useState(true)
  window.p={...usarPreferenciasSessao(),...usarPomodoro(ligado,false),ligar}
  return null
}
createRoot(document.getElementById("app")).render(<Painel/>)
`
const js=buildSync({stdin:{contents:fonte,resolveDir:process.cwd(),loader:"jsx"},jsx:"automatic",bundle:true,write:false}).outputFiles[0].text
const inicio=Date.parse("2027-02-01T12:00:00Z"),min=60000
const medir=p=>p.evaluate(()=>window.p.estado)
const agir=async(p,n,...args)=>{
  await p.evaluate(([n,args])=>window.p[n](...args),[n,args])
  await p.waitForTimeout(80)
}
;(async()=>{
 const b=await chromium.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
 try{
  for(const caso of ["suspensao","duas","limite","cota","reinicio","ocultar","retorno","longo","adiado","mesmoTurno","cotaPrefs","mesmoCampo","preferencias"]){
    const c=await b.newContext({serviceWorkers:"block"})
    await c.route("**/*",r=>r.request().url()==="https://local.test/"?r.fulfill({contentType:"text/html",body:'<div id="app"></div>'}):r.abort())
    await c.clock.install({time:inicio-3000})
    await c.clock.pauseAt(inicio)
    const abrir=async(p=undefined)=>{
      p??=await c.newPage()
      await p.goto("https://local.test/")
      if(caso==="adiado")await p.evaluate(()=>{
        for(const tipo of ["storage","focus","pageshow"])
          window.addEventListener(tipo,e=>{if(window.suspensa)e.stopImmediatePropagation()},true)
      })
      await p.evaluate(js)
      await p.waitForTimeout(100)
      return p
    }
    const a=await abrir()
    await agir(a,"iniciar")
    const salto=async n=>{await c.clock.setSystemTime(inicio+n*min);await c.clock.runFor(1100);await a.waitForTimeout(80)}
    if(caso==="suspensao"){
      await salto(26)
      const e=await medir(a)
      assert.equal(e.fimEm,inicio+30*min)
      assert.equal(e.ciclos,1)
      await salto(80)
      await abrir(a)
      assert.deepEqual(await medir(a),{fase:"foco",fimEm:null,minutosFoco:25,minutosPausa:5,restanteMs:25*min,ciclos:1})
    }
    if(caso==="duas"){
      const outra=await abrir()
      await c.clock.setSystemTime(inicio+10*min)
      await agir(a,"pausar")
      await salto(31)
      assert.deepEqual(await medir(a),await medir(outra))
      assert.equal((await medir(a)).restanteMs,15*min)
      await abrir(a)
      assert.equal((await medir(a)).ciclos,0)
      assert.equal((await medir(a)).restanteMs,15*min)
    }
    if(caso==="limite"){
      await c.clock.setSystemTime(inicio+25*min)
      await agir(a,"pausar")
      const e=await medir(a)
      assert.equal(e.fase,"pausa")
      assert.equal(e.ciclos,1)
      assert.equal(e.restanteMs,5*min)
      assert.equal(e.fimEm,null)
    }
    if(caso==="cota"){
      await a.evaluate(()=>{
        const set=Storage.prototype.setItem
        Storage.prototype.setItem=function(k,v){
          Storage.prototype.setItem=set
          throw new DOMException("X","QuotaExceededError")
        }
      })
      await c.clock.setSystemTime(inicio+10*min)
      await agir(a,"pausar")
      assert.equal((await medir(a)).restanteMs,15*min)
      await agir(a,"iniciar")
      await agir(a,"pausar")
      await abrir(a)
      assert.equal((await medir(a)).restanteMs,15*min)
    }
    if(caso==="reinicio"){
      await salto(30)
      const outra=await abrir()
      await agir(a,"iniciar")
      await agir(outra,"trocarRitmo",50,10)
      await salto(56)
      await abrir(a)
      assert.deepEqual(await medir(a),{fase:"foco",fimEm:null,minutosFoco:50,minutosPausa:10,restanteMs:50*min,ciclos:1})
    }
    if(caso==="ocultar"){
      await c.clock.setSystemTime(inicio+5*min)
      await agir(a,"ligar",false)
      await salto(40)
      await agir(a,"ligar",true)
      const e=await medir(a)
      assert.equal(e.fimEm,null)
      assert.equal(e.restanteMs,20*min)
      assert.equal(e.ciclos,0)
    }
    if(caso==="retorno"){
      await c.clock.setSystemTime(inicio+26*min)
      await a.evaluate(()=>window.dispatchEvent(new Event("pageshow")))
      await a.waitForTimeout(80)
      assert.ok(await a.evaluate(()=>!!window.p.aviso))
      assert.equal((await medir(a)).fimEm,inicio+30*min)
      await abrir(a)
      await salto(30)
      assert.equal((await medir(a)).ciclos,1)
      assert.equal((await medir(a)).fimEm,null)
    }
    if(caso==="longo"){
      await agir(a,"trocarRitmo",50,10)
      await agir(a,"iniciar")
      const outra=await abrir()
      await salto(50)
      assert.equal((await medir(a)).fimEm,inicio+60*min)
      assert.equal((await medir(a)).fase,"pausa")
      assert.deepEqual(await medir(a),await medir(outra))
      await salto(60)
      await abrir(outra)
      assert.equal((await medir(a)).ciclos,1)
      assert.equal((await medir(a)).fimEm,null)
      assert.deepEqual(await medir(a),await medir(outra))
    }
    if(caso==="adiado"){
      const outra=await abrir()
      await a.evaluate(()=>{window.suspensa=true})
      await agir(outra,"trocarRitmo",50,10)
      assert.equal((await medir(a)).minutosFoco,25)
      await salto(31)
      assert.deepEqual(await medir(a),await medir(outra))
      await abrir(a)
      assert.equal((await medir(a)).minutosFoco,50)
      assert.equal((await medir(a)).ciclos,0)
    }
    if(caso==="mesmoTurno"){
      await a.evaluate(()=>{
        window.p.alternar("mapa")
        window.p.alternar("placar")
        window.p.alternar("mapa")
        window.p.ajustar(160)
      })
      await a.waitForTimeout(80)
      const opcoes=()=>a.evaluate(()=>[window.p.prefs.mapa,window.p.prefs.placar,window.p.prefs.fonte])
      assert.deepEqual(await opcoes(),[false,true,150])
      await abrir(a)
      assert.deepEqual(await opcoes(),[false,true,150])
    }
    if(["cotaPrefs","mesmoCampo","preferencias"].includes(caso)){
      const outra=await abrir()
      if(caso!=="preferencias")await a.evaluate(()=>{
        const set=Storage.prototype.setItem
        Storage.prototype.setItem=function(k,v){
          if(k==="ped:sessao:preferencias:v2"){
            Storage.prototype.setItem=set
            throw new DOMException("X","QuotaExceededError")
          }
          return set.call(this,k,v)
        }
      })
      await agir(a,"ajustar",135)
      await agir(outra,"espacar","confortavel")
      if(caso==="mesmoCampo")await agir(outra,"ajustar",120)
      if(caso!=="preferencias")await agir(a,"alternar","mapa")
      await abrir(a)
      assert.deepEqual(await a.evaluate(()=>[window.p.prefs.fonte,window.p.prefs.espaco,window.p.prefs.mapa]),[caso==="mesmoCampo"?120:135,"confortavel",caso!=="preferencias"])
    }
    console.log(caso,"fim")
    await c.close()
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
