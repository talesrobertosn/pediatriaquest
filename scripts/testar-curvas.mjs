// Teste local com valores sintéticos. Requer npm run dev sem servidor de contas.
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const base=process.argv[2]??"http://127.0.0.1:5173";
if (!["localhost","127.0.0.1"].includes(new URL(base).hostname)) throw Error("Use o servidor local.");
const navegador=await puppeteer.launch({
  executablePath:process.env.CHROME??"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
});
try {
  const pagina=await navegador.newPage();
  pagina.setDefaultTimeout(6000);
  const abrir=async id=>{
    await pagina.goto(base+"/#/calculadoras/"+id);
    await pagina.waitForSelector(".ci select");
  };
  const clicar=async texto=>pagina.evaluate(t=>{
    const b=[...document.querySelectorAll(".ci button")].find(b=>b.innerText===t||b.getAttribute("aria-label")===t);
    if (!b||b.disabled) throw Error("Botão indisponível: "+t);
    b.click();
  },texto);
  const campo=async (indice,valor)=>{
    const campos=await pagina.$$(".ci-campo input");
    await campos[indice].click({clickCount:3});
    await campos[indice].type(valor);
  };
  await pagina.setViewport({width:390,height:844});
  await abrir("curvas");
  await pagina.select(".ci select","feminino");
  await campo(0,"4");
  await campo(2,"16,5");
  await campo(3,"103.2");
  await clicar("Adicionar medida");
  await clicar("Nova medida");
  await campo(0,"5");
  await campo(2,"19");
  await campo(3,"109");
  await clicar("Adicionar medida");
  await pagina.waitForSelector(".ci-item");
  assert.match(await pagina.$eval(".ci",e=>e.innerText),/Variação de Z/);
  await clicar("Editar");
  await clicar("Aumentar Peso (kg)");
  await clicar("Salvar edição");
  await clicar("Percentis");
  // A série já abre ampliada. Passe pelos dois estados antes de conferir o teclado.
  await clicar("Faixa completa");
  assert.equal(await pagina.$eval(".ci-grafico svg",e=>e.getAttribute("aria-valuemax")),"120");
  await clicar("Ampliar faixa");
  await pagina.$eval(".ci svg",e=>e.focus());
  await pagina.keyboard.press("ArrowRight");
  assert.equal(await pagina.$eval(".ci svg",e=>e.getAttribute("aria-valuenow")),"49");
  await pagina.keyboard.down("Shift");
  await pagina.keyboard.press("ArrowUp");
  await pagina.keyboard.up("Shift");
  assert.equal(await pagina.$eval(".ci-dados>div:nth-child(4) input",e=>e.value),"16,7");
  await clicar("Salvar edição");
  await clicar("Etapas");
  await pagina.waitForSelector(".calc-etapas dialog[open]");
  await pagina.keyboard.press("Escape");
  await clicar("Remover");
  assert.equal(await pagina.$$eval(".ci-item",itens=>itens.length),1);
  await clicar("Editar");
  await abrir("pressao");
  await pagina.waitForSelector(".ci-par");
  assert.equal(await pagina.$eval(".ci select",e=>e.value),"feminino");
  await campo(4,"100");
  await campo(5,"60");
  await clicar("Adicionar medida");
  await campo(6,"110");
  await campo(7,"70");
  await pagina.waitForSelector(".ci-regua");
  assert.match(await pagina.$eval(".ci-resultado",e=>e.innerText),/105 \/ 65/);
  await clicar("Limpar tudo");
  await abrir("estatura-para-idade");
  await pagina.waitForSelector(".ci-abas");
  assert.equal(await pagina.$eval(".ci-abas [aria-pressed=true]",e=>e.innerText),"Estatura");
  assert.equal(await pagina.$eval(".ci select",e=>e.value),"");
  assert.equal(await pagina.$(".ci-item"),null);
  console.log("Curvas, edição, teclado, pressão, memória e limpeza conferidos.");
} finally {
  await navegador.close();
}
