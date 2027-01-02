// Após compilar, rodar da raiz com Chrome e Playwright locais.
// Barra isolada com marcadores neutros e os ícones e estilos do aplicativo.
const fs=require("node:fs"),assert=require("node:assert/strict")
const {chromium}=require("playwright")
const {createElement:h}=require("react")
const {renderToStaticMarkup}=require("react-dom/server")
const icons=require("lucide-react")
const icone=nome=>renderToStaticMarkup(h(icons[nome]))
const folha=fs.readdirSync("dist/assets").find(n=>/^index-.*\.css$/.test(n))
const barra=`<main id="conteudo"><section class="ped-sessao ped-gestos" data-lateral="false">
 <div class="ped-topo"><div class="ped-linha ped-barra">
 <button aria-label="Sair da sessão">${icone("ArrowLeft")}<span class="ped-largo">Sair</span></button>
 <h1><span class="ped-largo">Simulado</span><span class="ped-posicao">1/20</span></h1>
 <span class="ped-viva">Z</span><span class="ped-tempo">${icone("Clock")}00:00</span>
 <button aria-label="Pausar sessão">${icone("Pause")}</button>
 <span class="ped-letras"><button>A−</button><button>A+</button></span>
 <button aria-label="Preferências">${icone("Settings")}</button>
 <button aria-label="Mapa">${icone("Grid3X3")}<span class="ped-largo">Mapa</span></button>
 </div></div></section></main>`
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
 try{
 const p=await browser.newPage({hasTouch:true,reducedMotion:"reduce",deviceScaleFactor:2})
 await p.route("**/*",r=>r.abort())
 await p.setContent('<!DOCTYPE html><body>'+barra+'</body>')
 await p.addStyleTag({path:"dist/assets/"+folha})
 let total=0
 for(const tema of ["claro","escuro"])for(const espaco of ["normal","compacto"])for(const revisao of [false,true]){
   await p.evaluate(({tema,espaco,barra,revisao,seta})=>{
     document.documentElement.dataset.tema=tema
     document.body.innerHTML=barra
     document.querySelector("section").dataset.espaco=espaco
     if(revisao){
       document.querySelector('[aria-label="Pausar sessão"]').remove()
       document.querySelector(".ped-barra").insertAdjacentHTML("beforeend",'<button class="ped-principal ped-barra__proxima"><span>Próxima</span>'+seta+'</button>')
     }
   },{tema,espaco,barra,revisao,seta:icone("ArrowRight")})
   for(const width of [320,390,640,641,850,851,1440,390]){
     await p.setViewportSize({width,height:width===320?420:844})
     const r=await p.evaluate(()=>{
       const controles=[...document.querySelectorAll(".ped-barra button")].filter(e=>e.offsetWidth)
       const alvos=controles.map(e=>{
         const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2
         const medir=h=>Array.from({length:44},(_,i)=>document.elementFromPoint(x+(h?i-21.5:0),y+(h?0:i-21.5))?.closest("button")===e).every(Boolean)
         return medir(true)&&medir(false)
       })
       return {alvos,largura:document.documentElement.scrollWidth}
     })
     assert.equal(r.largura,width)
     assert.ok(r.alvos.length>=4&&r.alvos.every(Boolean),JSON.stringify({tema,espaco,revisao,width,r}))
     total+=r.alvos.length
     if(width===320||width===390){
       const botoes=p.locator(".ped-barra button:visible")
       await botoes.first().focus()
       await p.keyboard.press("Tab")
       assert.ok(await botoes.nth(1).evaluate(e=>e===document.activeElement))
       await p.keyboard.press("Shift+Tab")
       assert.ok(await botoes.first().evaluate(e=>e===document.activeElement))
     }
     if(width===1440){
       const grupo=p.locator(".ped-letras button")
       for(const i of [0,1]){
         const botao=grupo.nth(i)
         await botao.evaluate(e=>{window.alvo=null;document.onclick=ev=>{window.alvo=ev.target.closest("button")}})
         const b=await botao.boundingBox()
         await p.touchscreen.tap(b.x+b.width/2+(i?-21:21),b.y+b.height/2)
         assert.ok(await botao.evaluate(e=>window.alvo===e))
       }
     }
     if(process.env.PRINTS&&[320,390,1440].includes(width)&&espaco==="normal"){
       await p.waitForTimeout(200)
       await p.screenshot({path:process.env.PRINTS+"/"+width+"-"+tema+"-"+revisao+".png",animations:"disabled",clip:{x:0,y:0,width,height:180}})
     }
   }
 }
 console.log(total,"alvos aprovados")
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
