// Chrome local e IDs sintéticos. A seção deve permanecer visível após a mudança de largura.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const base="http://localhost:"+(process.env.PORTA||5173);
const id="b32";
const livro={id:"z",titulo:"Z",arquivo:"z.json",subtemas:[],area:"X",volume:1,cor:"#12766C",minutos:1,
  secoes:[{id:"b0",titulo:"A",nivel:2},{id,titulo:"B",nivel:3}],abertura:{partes:2,blocos:40}};
const texto="# Z\n\n## A\n\n"+"X\n\n".repeat(30)+"!tabela T\n| X | Y |\n|---|---|\n| A | B |\n!fim\n\n### B"+"\n\nX".repeat(220);
async function testar(browser,tema){
  const p=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:"block",reducedMotion:"reduce"});
  p.setDefaultTimeout(7000);
  // Entregar o erro depois de girar e depois de avançar, sem depender da velocidade da máquina.
  let liberar;
  const atrasar=()=>new Promise(r=>{liberar=r});
  let espera=atrasar();
  const falhar=async()=>{
    const alerta=p.locator(".lr-capa [role=alert]");
    assert.equal(await alerta.isVisible(),false);
    liberar();
    await alerta.waitFor({state:"visible"});
  };
  await p.route("**/*",r=>{
    const u=new URL(r.request().url());
    if(u.origin!==base||r.request().method()!=="GET")return r.abort();
    if(u.pathname.startsWith("/leituras/indice"))return r.fulfill({json:{livros:[livro]}});
    if(u.pathname==="/leituras/z.json")return r.fulfill({json:{texto,referencias:[]}});
    if(u.pathname==="/provas/indicadores.json")return espera.then(()=>r.fulfill({status:404,body:""}));
    if(u.pathname.startsWith("/provas/"))return r.fulfill({json:{provas:[],itens:[],temas:{}}});
    return r.continue();
  });
  await p.addInitScript(t=>localStorage.setItem("ped:leitor:visual:v2",JSON.stringify({tema:t,modo:"paginas"})),tema);
  const visivel=async()=>{
    await p.waitForSelector('.lr[data-modo=paginas] [data-bloco=b32]');
    await p.evaluate(()=>document.fonts.ready);
    await p.waitForTimeout(400);
    assert(await p.locator('[data-bloco=b32] h3').evaluate(e=>{
      const r=e.getBoundingClientRect(),c=e.closest(".lr-rolagem").getBoundingClientRect();
      return r.left>=c.left-1&&r.right<=c.right+1&&r.top>=c.top-1&&r.bottom<=c.bottom+1;
    }),"A seção saiu da página");
  };
  await p.goto(base+"/#/resumos/z?bloco="+id);
  await visivel();
  for(const [width,height] of [[844,390],[390,844],[720,422],[390,844]]){
    await p.setViewportSize({width,height});
    if(width===844){await visivel();await falhar()}
    await visivel();
  }
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem("ped:livros:leituras"))?.z?.bloco==="b32");
  await p.goto(base+"/#/resumos");
  await p.locator(".bb-busca input").waitFor();
  await p.setViewportSize({width:844,height:390});
  espera=atrasar();
  await p.goto(base+"/#/resumos/z");
  await visivel();
  const marcar=p.locator('[data-guia=lr-marcar]');
  await marcar.click();
  const ler=()=>p.evaluate(()=>JSON.parse(localStorage.getItem("ped:leitor:v1:z")??"[]").map(m=>m.ancora.trechos[0].bloco));
  assert.deepEqual(await ler(),[id]);
  await p.getByRole("button",{name:"Próxima página",exact:true}).click();
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem("ped:livros:leituras"))?.z?.bloco!=="b32");
  await falhar();
  assert.equal(await marcar.getAttribute("aria-pressed"),"false");
  await marcar.click();
  const segunda=(await ler())[1];
  assert(segunda&&segunda!==id);
  await p.getByRole("button",{name:"Página anterior",exact:true}).click();
  await visivel();
  assert.equal(await marcar.getAttribute("aria-pressed"),"true");
  await marcar.click();
  assert.deepEqual(await ler(),[segunda]);
  await p.getByRole("button",{name:"Próxima página",exact:true}).click();
  await p.waitForSelector('[data-guia=lr-marcar][aria-pressed=true]');
  await marcar.click();
  assert.deepEqual(await ler(),[]);
  console.log(tema,"OK");
  await p.close();
}
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"});
  try{for(const tema of ["claro","noite"])await testar(b,tema)}finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,160));process.exitCode=1});
