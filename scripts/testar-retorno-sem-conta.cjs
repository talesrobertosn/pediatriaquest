const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base="http://localhost:"+(process.env.PORTA||5173);
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 try{
 for(const caso of ['admin','resumos/caderno','indisponivel']){
 const erro=caso==='indisponivel',rota=erro?'admin':caso;
 const p=await b.newPage({serviceWorkers:'block',reducedMotion:'reduce'});
 await p.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==base||r.request().method()!=='GET')return r.abort();
   // O servidor local sem configuração abre o modo de desenvolvimento sem conta.
   // Simula apenas a configuração pública dentro da aba. Nenhuma consulta sai do localhost.
   if(u.pathname==='/src/treino/imagens.ts'){
     const response=await r.fetch();
     const body=(await response.text()).replace(/const contaPed = [^;]+;/,erro?"const contaPed = () => null;":'const contaPed = () => ({url:"https://example.invalid",chave:"Z"});');
     return r.fulfill({response,body});
   }
   if(u.pathname.startsWith('/leituras/indice'))return r.fulfill({json:{livros:[]}});
   return r.continue();
 });
 await p.goto(base+'/?v='+Date.now()+'#/'+rota);
 p.setDefaultTimeout(7000);
 const el=p.locator(erro?'.pn-porta button':rota==='admin'?'.pn-porta a':'.convite-saida');
 await el.waitFor({timeout:12000});
 if(rota==='admin')await p.getByRole('heading',{name:erro?'Página indisponível':'Acesso restrito'}).waitFor();
 assert.equal(await p.locator('.pn-casca,.bb-caderno').count(),0);
 if(!erro)assert.equal(await el.getAttribute('href'),rota==='admin'?'#/':'#/treinar');
 for(const width of [320,390,720,1440])for(const tema of ['claro','escuro']){
 await p.setViewportSize({width,height:844});await p.evaluate(t=>document.documentElement.dataset.tema=t,tema);
 await p.evaluate(()=>document.fonts.ready);await el.scrollIntoViewIfNeeded();
 await el.focus();await p.keyboard.press('Shift+Tab');await p.keyboard.press('Tab');
 await el.scrollIntoViewIfNeeded();await p.waitForTimeout(120);
 const r=await el.evaluate(e=>{
 const s=e.getBoundingClientRect(),x=s.x+s.width/2,y=s.y+s.height/2;
 const pontos=Array.from({length:44},(_,i)=>document.elementFromPoint(x,y-21.5+i)).filter(t=>e.contains(t)).length;
 return [s.height,pontos,document.activeElement===e,document.documentElement.scrollWidth-innerWidth,getComputedStyle(e).outlineStyle]
 });
 console.log(caso,width,tema,...r);
 assert(r[0]>=44&&r[1]===44&&r[2]&&r[3]===0);
 assert(r[4]!=='none');
 if(rota!=='admin'){
   const acoes=await p.locator('.convite-acoes a').evaluateAll(els=>els.map(e=>[e.getAttribute('href'),e.getBoundingClientRect().height]));
   assert(acoes.length>0&&acoes.every(([href,h])=>href.startsWith('#/')&&h>=44));
 }
 }
 await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,170));process.exitCode=1})
