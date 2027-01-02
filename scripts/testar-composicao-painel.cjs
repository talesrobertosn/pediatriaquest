// Executar na raiz do projeto. Componente real com dependências do painel isoladas.
const {build}=require("esbuild")
const {chromium}=require("playwright")
const assert=require("node:assert/strict")

async function montar(){
  const modulos={
    "../rotas":`
      export const areas=[{id:"X",nome:"X"}]
      export const buscarPartes=q=>["X1","X2","X3"].filter(id=>id.includes(q)).map(id=>({id,nome:id,area:"X"}))
      export const enderecoDe=id=>"#"+id,linkDaPessoa=enderecoDe`,
    "../pessoas":"export const selecionarPessoas=()=>[]",
    "../dados/usarFonte":'export const usarMesa=()=>({ler:async()=>({estado:"pronto",dados:[]})})',
    "./acesso":"export const SeloAcesso=()=>null,usarAcessos=()=>({acesso:new Map()})"
  }
  Object.assign(modulos,{
    "../componentes/Retrato":"export const Retrato=()=>null",
    "../componentes/RecuperarPagina":"export const RecuperarPagina=({children})=>children",
    "../componentes/Turma":"export const useTurma=()=>({escuro:false,trocar:()=>{}})",
    "./indicadores":"export const numero=String",
    "./rotas":'export const areas=[{id:"agora",nome:"X"}],grupos=[],enderecoDe=()=>"#X",partesDe=()=>[{id:"X",area:"agora"}],lerRota=()=>({parte:partesDe()[0]})',
    "./dados/usarFonte":'export const usarFonte=()=>({estado:"falha"}),criarMesa=()=>({}),Fontes=({children})=>children',
    "./dados/tempo":'export const hora=()=>"X"',
    "./triagem":"export const pendente=()=>false",
    "./Tela":"export const Tela=()=>null",
    "../arte/turma/retrato-gigi.webp":'export default ""'
  })
  const pacote=await build({
    stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
      import {createRoot} from "react-dom/client"
      import {useState} from "react"
      import {Casca} from "./src/admin/Casca"
      import {Gaveta,Paleta} from "./src/admin/ui/sobreposicoes"
      function Teste(){
        const [aberta,abrir]=useState(false)
        return <><button id="abrir" onClick={()=>abrir(true)}>X</button>
          <button id="gaveta" onClick={()=>abrir("gaveta")}>Y</button>
          {aberta==="gaveta"?<Gaveta titulo="X" fechar={()=>abrir(false)}>Y</Gaveta>:
            aberta&&<Paleta fechar={()=>abrir(false)}/>}</>
      }
      const raiz=createRoot(document.getElementById("raiz"))
      raiz.render(<Teste/>)
      window.mostrarPainel=()=>raiz.render(<Casca rota={[]} dados={{}} conferir={async()=>false}/>)`},
    jsx:"automatic",bundle:true,write:false,define:{"process.env.NODE_ENV":'"production"'},
    plugins:[{name:"isolado",setup(ctx){
      ctx.onResolve({filter:/.*/},args=>{
        if((args.importer.endsWith("/admin/ui/sobreposicoes.tsx")||args.importer.endsWith("/admin/Casca.tsx"))&&Object.hasOwn(modulos,args.path))
          return {path:args.path,namespace:"local"}
      })
      ctx.onLoad({filter:/.*/,namespace:"local"},({path})=>({contents:modulos[path]}))
    }}]
  })
  return pacote.outputFiles[0].text
}
async function conferir(b,codigo,width){
  const p=await b.newPage({viewport:{width,height:844},serviceWorkers:"block"})
  p.setDefaultTimeout(4000)
  let pedidos=0
  await p.route("**/*",r=>{pedidos++;return r.abort()})
  await p.setContent('<div id="raiz"></div>')
  await p.addScriptTag({content:codigo})
  await p.evaluate(()=>{
    window.cliques=0
    document.addEventListener("click",e=>{if(e.target.closest("#pn-achados a"))window.cliques++},true)
    window.addEventListener("keydown",e=>{window.compondo=e.isComposing},true)
  })
  const cdp=await p.context().newCDPSession(p)
  const compor=text=>cdp.send("Input.imeSetComposition",{text,selectionStart:text.length,selectionEnd:text.length})
  const abrir=async()=>{
    await p.locator("#abrir").click()
    await p.locator(".pn-paleta[open]").waitFor()
    await campo.focus()
  }
  const campo=p.locator(".pn-paleta input")
  const tecla=async(key,emEdicao)=>{
    await p.keyboard.press(key)
    assert.equal(await p.evaluate(()=>window.compondo),emEdicao,key)
    await p.waitForTimeout(100)
  }
  const selecionado=()=>campo.getAttribute("aria-activedescendant")
  const cliques=()=>p.evaluate(()=>window.cliques)
  const foco=()=>campo.evaluate(a=>a===document.activeElement)
  await abrir()
  await compor("X")
  for(const key of ["ArrowDown","ArrowUp","ArrowDown","Enter"]){
    await tecla(key,true)
    assert.equal(await cliques(),0,key)
    assert.equal(await selecionado(),"pn-achado-0",key)
    assert.ok(await foco())
  }
  // Escape não deve apagar o prefixo confirmado nem fechar o diálogo.
  await cdp.send("Input.insertText",{text:"X"})
  await compor("1")
  await tecla("Escape",true)
  assert.ok(await foco())
  assert.ok((await campo.inputValue()).startsWith("X"))
  await compor("")
  assert.equal(await campo.inputValue(),"X")
  assert.equal(await cliques(),0)
  assert.equal(await p.evaluate(()=>location.hash),"")
  // Fora da composição, as setas circulam e Enter segue o link uma única vez.
  for(const [key,i] of [["ArrowUp",2],["ArrowDown",0],["ArrowDown",1]]){
    await tecla(key,false)
    assert.equal(await selecionado(),"pn-achado-"+i)
  }
  await tecla("Enter",false)
  assert.equal(await cliques(),1)
  assert.equal(await p.evaluate(()=>location.hash),"#X2")
  assert.equal(await campo.count(),0)
  await abrir()
  await tecla("Escape",false)
  assert.equal(await campo.count(),0)
  assert.equal(await cliques(),1)
  for(const id of ["abrir","gaveta"]){
    const origem=p.locator("#"+id)
    const dialogo=p.locator("dialog[open]")
    for(const fechar of ["Escape","botão","fundo"]){
      await origem.click()
      await dialogo.waitFor()
      if(fechar==="Escape")await tecla("Escape",false)
      else if(fechar==="botão")await dialogo.locator("button").click()
      else await p.mouse.click(2,2)
      await dialogo.waitFor({state:"detached"})
      assert.ok(await origem.evaluate(a=>a===document.activeElement),id+" "+fechar)
    }
    // Reabrir sem aguardar o evento close da instância anterior.
    await origem.click()
    await dialogo.locator("button").evaluate((botao,id)=>{
      botao.click()
      queueMicrotask(()=>document.getElementById(id).click())
    },id)
    await p.waitForTimeout(200)
    assert.equal(await dialogo.count(),1)
    assert.ok(await dialogo.evaluate(el=>el.contains(document.activeElement)))
    await tecla("Escape",false)
    assert.ok(await origem.evaluate(a=>a===document.activeElement))
  }
  // O atalho abre sem transferir o foco para o botão de origem.
  await p.evaluate(()=>{
    document.addEventListener("keydown",e=>{
      if(e.ctrlKey&&e.key==="k"){
        e.preventDefault()
        document.getElementById("abrir").click()
      }
    })
  })
  for(const tag of ["input","textarea"]){
    const posicao=el=>[el===document.activeElement,el.selectionStart,el.selectionEnd,
      el.selectionDirection,el.scrollTop,el.scrollLeft,el.value.length]
    const origem=p.locator("#origem")
    await p.evaluate(tag=>{
      const el=document.createElement(tag)
      el.id="origem"
      el.value=tag==="input"?"X".repeat(150):"X\n".repeat(80)
      document.body.prepend(el)
      el.focus()
    },tag)
    for(const fim of [96,101]){
      await origem.evaluate((el,fim)=>{
        el.setSelectionRange(96,fim,"backward")
        el.scrollLeft=300
        el.scrollTop=450
      },fim)
      await p.waitForTimeout(100)
      const antes=await origem.evaluate(posicao)
      assert.ok(antes[4]+antes[5]>0)
      await p.keyboard.press("Control+k")
      await campo.waitFor()
      if(fim===96)await tecla("Escape",false)
      else await p.locator(".pn-paleta button").click()
      await p.waitForTimeout(150)
      assert.deepEqual(await origem.evaluate(posicao),antes)
    }
    await p.keyboard.press("Control+k")
    await campo.waitFor()
    await origem.evaluate(el=>el.remove())
    await tecla("Escape",false)
    assert.equal(await campo.count(),0)
  }
  if(width===390){
    await p.addStyleTag({path:"src/admin/casca.css"})
    await p.evaluate(()=>window.mostrarPainel())
    const grande=p.locator(".pn-gatilho"),pequeno=p.locator(".pn-topo button.so-movel").first()
    for(const fonte of [16,32]){
      await p.evaluate(f=>document.documentElement.style.fontSize=f+"px",fonte)
      for(const [de,para] of [[899,900],[900,899],[390,1440],[1440,390]]){
        await p.setViewportSize({width:de,height:844})
        const origem=de<900?pequeno:grande,destino=para<900?pequeno:grande
        await origem.focus()
        await p.keyboard.press("Enter")
        await campo.waitFor()
        await p.setViewportSize({width:para,height:844})
        await tecla("Escape",false)
        assert.ok(await destino.isVisible())
        assert.ok(await destino.evaluate(a=>a===document.activeElement))
      }
    }
    // A escolha de um destino deve prevalecer sobre o retorno ao botão.
    await pequeno.focus()
    await p.keyboard.press("Enter")
    await campo.waitFor()
    await p.setViewportSize({width:1440,height:844})
    await tecla("Enter",false)
    assert.equal(await p.evaluate(()=>location.hash),"#X1")
    assert.ok(await grande.evaluate(a=>a!==document.activeElement))
  }
  console.log(width,"OK")
  assert.equal(pedidos,0)
  await p.close()
}
;(async()=>{
  const codigo=await montar()
  const b=await chromium.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
  try{for(const w of [320,390,1440])await conferir(b,codigo,w)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
