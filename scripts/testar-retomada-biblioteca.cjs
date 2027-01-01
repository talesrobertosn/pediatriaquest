// Com o Vite local e o Playwright disponível, execute node scripts/testar-retomada-biblioteca.cjs.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const base="http://localhost:"+(process.env.PORTA||5173);
const livro={id:"z",arquivo:"z.json",titulo:"Z",area:"X",subtemas:["Z"],referencias:["X"],
  secoes:[{id:"b0",titulo:"X",nivel:2}],abertura:{partes:1,blocos:3},minutos:1,palavras:12,volume:1,cor:"#12766C"};
const arquivos={"/leituras/indice.json":{livros:[],busca:"b.json",previas:"p.json"},"/leituras/b.json":{},"/leituras/p.json":{},
  "/provas/indicadores.json":{provas:[],itens:[],temas:{}},"/provas/temas.json":{}};
arquivos["/leituras/indice.json"].livros=[livro];
arquivos["/leituras/z.json"]={texto:"# Z\n\n## X\n\nY",referencias:[]};
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"});
  try{
    for(const width of [390,1440])for(const tema of ["claro","escuro"]){
      const p=await b.newPage({viewport:{width,height:844},serviceWorkers:"block",reducedMotion:"reduce"});
      p.setDefaultTimeout(10000);
      let indice=0,busca=0,leitura=0;
      await p.route("**/*",r=>{
        const u=new URL(r.request().url());
        if(u.origin!==base||r.request().method()!=="GET")return r.abort();
        const k=u.pathname.startsWith("/leituras/indice")?"/leituras/indice.json":u.pathname;
        if(k==="/leituras/indice.json"&&++indice<=2)return r.abort();
        if(k==="/leituras/z.json"&&++leitura<=2)return r.abort();
        if(["/leituras/b.json","/leituras/p.json"].includes(k)&&++busca===1)return r.abort();
        return arquivos[k]?r.fulfill({json:arquivos[k]}):r.continue();
      });
      await p.goto(base+"/#/resumos");
      await p.evaluate(t=>document.documentElement.dataset.tema=t,tema);
      const botao=p.getByRole("button",{name:"Tentar de novo"});
      const campo=p.locator(".bb-busca input");
      const repetir=async()=>{
        await botao.focus();
        assert(await botao.evaluate(e=>e.getBoundingClientRect().height>=44));
        await p.keyboard.press("Enter");
        await p.waitForSelector(".bb-erro button:focus");
        await p.keyboard.press("Enter");
      };
      await repetir();
      await p.waitForSelector("h1:focus");
      await campo.fill("Z");
      await botao.focus();
      await p.keyboard.press("Enter");
      await p.waitForSelector(".bb-busca input:focus");
      await p.waitForFunction(()=>!document.querySelector(".bb-porta[role=alert],.bb-porta[role=status]"));
      assert.equal(await campo.inputValue(),"Z");
      await p.goto(base+"/#/resumos/zzzz-404");
      const voltar=p.locator(".bb-erro a");
      await voltar.focus();
      assert(await voltar.evaluate(e=>e.getBoundingClientRect().height>=44));
      await p.keyboard.press("Enter");
      await p.waitForSelector("h1:focus");
      assert.equal(new URL(p.url()).hash,"#/resumos");
      await p.goto(base+"/#/resumos/z");
      await repetir();
      await p.waitForSelector(".lr:focus");
      assert.deepEqual([indice,busca,leitura],[3,2,3]);
      console.log(width,tema,"OK");
      await p.close();
    }
  }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,140));process.exitCode=1});
