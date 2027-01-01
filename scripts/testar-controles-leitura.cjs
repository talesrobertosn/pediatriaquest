// Com o Vite local e o Playwright disponível, execute node scripts/testar-controles-leitura.cjs.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const base="http://localhost:"+(process.env.PORTA||5173);
const texto="## X\n\n==X = Y== [[Z]]\n\n| A | B |\n|---|---|\n| "+"W".repeat(48)+" | Z |";
const livro={id:"z",arquivo:"z.json",titulo:"Z",area:"X",subtemas:["Z"],referencias:["X"],
  secoes:[{id:"b0",titulo:"X",nivel:2}],abertura:{partes:1,blocos:3},minutos:1,palavras:12,volume:1,cor:"#12766C"};
const arquivos={"/leituras/indice.json":{livros:[livro]},"/leituras/z.json":{texto,referencias:["X"]},
  "/provas/indicadores.json":{provas:[],itens:[],temas:{}},"/provas/temas.json":{}};

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"});
 try{
  const p=await browser.newPage({reducedMotion:"reduce",serviceWorkers:"block"});
  await p.route("**/*",r=>{
    const u=new URL(r.request().url());
    if(u.origin!==base)return r.abort();
    return arquivos[u.pathname]?r.fulfill({json:arquivos[u.pathname]}):r.continue();
  });
  const medir=async seletor=>{
    const lista=p.locator(seletor+":visible");
    await lista.first().waitFor();
    await p.keyboard.press("Tab");
    for(const elemento of await lista.all()){
      await elemento.focus();
      const [w,h,foco,cabe]=await elemento.evaluate(e=>{
        const r=e.getBoundingClientRect();
        return [r.width,r.height,e.matches(":focus-visible")&&getComputedStyle(e).outlineStyle!=="none",e.scrollWidth<=e.clientWidth+1];
      });
      assert(w>=44&&h>=44&&foco&&cabe,seletor+" "+w+"×"+h+" foco="+foco);
    }
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  };
  await p.goto(base+"/#/resumos");
  for(const tela of ["estante","leitor"]){
    if(tela==="leitor")await p.evaluate(()=>location.hash="#/resumos/z");
    for(const width of [390,1440])for(const tema of ["claro","escuro"]){
      await p.setViewportSize({width,height:840});
      await p.evaluate(t=>document.documentElement.dataset.tema=t,tema);
      if(tela==="estante"){
        await p.locator(width<860?".bbc-filtro--lista:first-child":".bbc-filtro--lista:last-child").waitFor();
        await medir(".bbc-filtro");
        await medir(".bbc-fileira__tudo");
      }else{
        await medir(".lr-ferr");
        await p.locator(".lr").evaluate((l,t)=>l.dataset.tema=t==="escuro"?"dia":"noite",tema);
        const tabela=p.locator(".lr-pagina .te-tabela");
        assert(await tabela.evaluate(e=>e.scrollWidth<=e.clientWidth));
        assert.equal(await p.locator(".lr-pagina mark.te-destaque").textContent(),"X = Y");
        if(width===390){
          await medir(".te-curta");
          await p.locator(".te-curta").press("Enter");
          await p.locator("dialog.te-referencia[open]").waitFor();
          await p.keyboard.press("Escape");
          await p.locator("dialog.te-referencia[open]").waitFor({state:"hidden"});
          assert(await p.locator(".te-curta").evaluate(e=>document.activeElement===e));
        }
      }
      console.log(tela,width,tema,"OK");
    }
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
