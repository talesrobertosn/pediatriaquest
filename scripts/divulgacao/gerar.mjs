// Execute na raiz depois de npm run build. O navegador só recebe arquivos de dist.
import {readFile, mkdir, writeFile} from 'node:fs/promises'
import {resolve, extname, sep} from 'node:path'
import puppeteer from 'puppeteer-core'

const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const origem = 'http://localhost'
const dist = resolve('dist')
const id = 'tep-1998:76'
const questao = 'questao/' + id
const resumo = 'cardiopatias-congenitas'
const conceito = '.ped-cm-conceito'
const recortes = [
  // Nome, rota, sinal de que os dados chegaram, bloco, larguras para publicação e story.
  ['inicio', '', '.ini-heroi .cenario', '.ini-heroi', 590, 440],
  ['questao', questao, conceito+' .texto-editorial p', '.ped-cartao', 760, 610],
  ['no-livro', questao, conceito+' .te-nota--livro', conceito, 630, 510],
  ['tabela', questao, conceito+' .te-tabela', conceito, 540, 450],
  ['temas', 'temas', '.tq-top__item', '.tq', 800, 640],
  ['resumo', 'resumos/'+resumo, '.lr-bloco p', '.lr-pagina', 740, 610],
  ['cronograma', 'cronograma', '.cg-indicadores', '.cg-topo', 620, 480],
  ['desempenho', 'desempenho', '.dp-numeros', '.dp-topo', 720, 560],
  ['celular', '', '.ini-heroi .cenario', '.ini-heroi', 390, 390],
]

const json = async arquivo => JSON.parse(await readFile(resolve(dist, arquivo), 'utf8'))
const {provas, itens} = await json('treino.json')
const totalBanco = itens.reduce((total,grupo)=>total+grupo.length,0)
const prova = nome => itens[provas.findIndex(p => p.id === nome)]
const resposta = prova('tep-1998').find(q => q.numero === 76)?.gabarito
const texto = (await json('provas/comentarios/tep-1998.json'))[76]?.conceito
if (!resposta || !texto?.includes('**No livro:') || !texto.includes('| Tipo de CIA') ||
    !(await json('biblioteca-tep.json')).some(l => l.id === resumo)) {
  throw Error('Confira a questão, o comentário e o resumo escolhidos para divulgação.')
}
const marca = (await readFile('src/arte/marca.webp')).toString('base64')
const agora = Date.now()
const dia = 86400000
const data = dias => new Date(agora + dias*dia).toLocaleDateString('sv-SE', {timeZone:'America/Sao_Paulo'})
const lista = ['tep-2019','tep-2018','tep-2017'].flatMap(nome =>
  prova(nome).filter(q => q.gabarito && q.alternativas?.length > 1)
    .slice(0,56).map(q => ({id:nome+':'+q.numero, resposta:q.gabarito})))
lista.push({id, resposta})
const historico = lista.map(({id,resposta}, i) => {
  const distancia = lista.length-1-i
  const certa = distancia%7 !== 2 && distancia%5 !== 1
  return {id, resposta:certa ? resposta : resposta==='A'?'B':'A', certa,
    data:agora-Math.floor(distancia/8)*dia-(distancia%8)*90000,
    modo:'treino', segundos:42+i%38, confianca:certa?'seguro':'duvida'}
})
const marina = {
  'ped:perfil:v1': {nome:'Marina'},
  'ped:estudo:v1': {historico, favoritas:historico.slice(4,11).map(t=>t.id), notas:{}},
  'ped:cronograma:v1': {inicio:data(-21),tour:true},
  'ped:ritmo:v1': {minutos:60,novas:15,folgas:[0],dataProva:data(150)},
  'ped:leitor:visual:v1': {tema:'site',modo:'rolagem'},
  ['ped-sessao:questao-'+id]: {assinatura:'treino:'+id, pos:0, fim:false, pausada:false,
    inicio:agora, limite:0, decorrido:60000, itens:{[id]:{valor:resposta,enviada:true,tempo:60000}}},
}

// Servidor virtual do Puppeteer. Não abre porta nem envia pedidos para contas ou produção.
const tipos = {html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',json:'application/json',
  webp:'image/webp',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',svg:'image/svg+xml',woff2:'font/woff2'}
async function servir(pedido) {
  const url = new URL(pedido.url())
  const arquivo = resolve(dist, '.' + (url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)))
  if (url.origin!==origem || !arquivo.startsWith(dist+sep)) return pedido.abort()
  const body = await readFile(arquivo).catch(()=>null)
  return pedido.respond(body ? {body, contentType:tipos[extname(arquivo).slice(1)] || 'application/octet-stream'} : {status:404})
}

// Trabalha só na aba descartável. Encerra cada trecho em um bloco inteiro.
async function enquadrar(nome, seletor, alto, total) {
  const buscar = s => document.querySelector(s)
  const bloco = buscar(seletor)
  function manter(pai, filhos) {
    for (const filho of pai.children) if (!filhos.includes(filho)) filho.style.setProperty('display','none','important')
  }
  if (nome==='questao') {
    if (!buscar('.ped-opcao[data-estado="certa"][data-marcada="true"]')) throw Error('Faltou a resposta correta.')
    const editorial = buscar('.ped-cm-conceito .texto-editorial')
    manter(editorial, [editorial.firstElementChild])
    manter(buscar('.ped-comentario'), [buscar('.ped-cm-cabeca'), buscar('.ped-cm-conceito')])
    const partes = ['.ped-metadados','.ped-enunciado-area','.ped-opcoes','.ped-ancora-comentario']
    const cartao = partes.map(s=>bloco.querySelector(':scope > '+s))
    if (cartao.some(el=>!el)) throw Error('Cartão de questão incompleto.')
    manter(bloco, cartao)
  }
  if (nome==='no-livro' || nome==='tabela') {
    const alvo = bloco.querySelector(nome==='tabela'?'.te-tabela':'.te-nota--livro')
    const anterior = alvo.previousElementSibling
    const trechos = [anterior, alvo, alvo.nextElementSibling]
    if (nome==='no-livro') trechos.unshift(anterior.previousElementSibling)
    if (nome==='tabela' && !alvo.nextElementSibling.querySelector('cite')) throw Error('Tabela sem fonte.')
    manter(alvo.parentElement, trechos)
  }
  if (nome==='temas') {
    manter(bloco, [buscar('.tq-heroi'), buscar('.tq-top')])
    manter(buscar('.tq-top'), [buscar('.tq-top__lista')])
    manter(buscar('.tq-top__lista'), [...document.querySelectorAll('.tq-top__item')].slice(0,alto?4:3))
  }
  if (nome==='resumo') {
    const partes = [...bloco.querySelectorAll(':scope > .lr-bloco')]
    manter(bloco, [buscar('.lr-capa'), ...partes.slice(0,alto?4:3)])
  }
  // Oculta os vizinhos sem mudar a largura da coluna nem os estilos herdados.
  for (let el=bloco; el!==document.body; el=el.parentElement) {
    for (const irmao of el.parentElement.children) if (irmao!==el) irmao.style.visibility='hidden'
  }
  const imagens = [...bloco.querySelectorAll('img')].filter(img=>img.getClientRects().length)
  for (const img of imagens) img.loading='eager'
  await Promise.all(imagens.map(img=>img.decode()))
  await document.fonts.ready
  window.scrollTo(0,0)
  await new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(f)))
  const numeros = bloco.innerText.match(/\d[\d.]*\d/g) || []
  if (numeros.some(n=>Number(n.replaceAll('.',''))===total)) throw Error('Total do banco no recorte.')
  const tabela = bloco.querySelector('.te-tabela')
  if (tabela && tabela.scrollWidth>tabela.clientWidth+1) throw Error('A tabela ficou cortada.')
  const r = bloco.getBoundingClientRect()
  if (!r.width || !r.height || r.left < -1 || r.right > innerWidth+1 || r.top < -1) throw Error('Bloco fora da tela: '+nome)
  const x = Math.max(0,Math.floor(r.left)-8), y = Math.max(0,Math.floor(r.top)-8)
  return {x,y,width:Math.min(innerWidth-x,Math.ceil(r.right)-x+8),height:Math.ceil(r.bottom)-y+8}
}

async function montar({foto,marca,altura,barra}) {
  async function abrir(tipo,dados) {
    const img = new Image()
    img.src='data:image/'+tipo+';base64,'+dados
    await img.decode()
    return img
  }
  const cena = await abrir('png',foto)
  const assinatura = await abrir('webp',marca)
  const nav = barra && await abrir('png',barra)
  const tela = document.createElement('canvas')
  tela.width=1080
  tela.height=altura
  const ctx=tela.getContext('2d')
  ctx.fillStyle='white'
  ctx.fillRect(0,0,1080,altura)
  ctx.imageSmoothingQuality='high'
  const h = cena.height+(nav?nav.height*cena.width/nav.width:0)
  const escala = Math.min(992/cena.width,(altura-200)/h)
  const largura = cena.width*escala
  const x=(1080-largura)/2, y=(altura-156-h*escala)/2
  ctx.drawImage(cena,x,y,largura,cena.height*escala)
  if (nav) ctx.drawImage(nav,x,y+cena.height*escala,largura,nav.height*largura/nav.width)
  const alturaMarca=330*assinatura.height/assinatura.width
  ctx.drawImage(assinatura,375,altura-78-alturaMarca/2,330,alturaMarca)
  return tela.toDataURL('image/png').split(',')[1]
}

async function capturar(browser, [nome,rota,espera,bloco,curta,longa], tema, altura) {
  const pagina = await browser.newPage()
  try {
    const alto = altura===1920
    await pagina.setViewport({width:alto?longa:curta,height:1800,deviceScaleFactor:3})
    await pagina.setRequestInterception(true)
    pagina.on('request',servir)
    await pagina.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
    await pagina.evaluateOnNewDocument((perfil,tema)=>{
      for (const [chave,valor] of Object.entries(perfil)) localStorage.setItem(chave,JSON.stringify(valor))
      localStorage.setItem('ped-tema',tema)
      localStorage.setItem('ped-pausa','sim')
    },marina,tema)
    await pagina.goto(origem+'/#/'+rota,{waitUntil:'networkidle2'})
    await pagina.waitForSelector(espera,{visible:true})
    await pagina.waitForSelector('html[data-tema="'+tema+'"]')
    await pagina.addStyleTag({content:`
      *,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}
      .tq .tq-passos,.ini-acervo{display:none!important}
      .lr .lr-pagina{padding-bottom:26px}
    `})
    const opcoes = {encoding:'base64',type:'png'}
    let barra
    if (nome==='celular') {
      const nav = await pagina.waitForSelector('.navegacao-mobile',{visible:true})
      await pagina.evaluate(()=>document.fonts.ready.then(()=>true))
      barra = await nav.screenshot(opcoes)
    }
    const clip = await pagina.evaluate(enquadrar,nome,bloco,alto,totalBanco)
    const foto = await pagina.screenshot({...opcoes,clip})
    const png = Buffer.from(await pagina.evaluate(montar,{foto,marca,altura,barra}),'base64')
    if (png.readUInt32BE(16)!==1080 || png.readUInt32BE(20)!==altura) throw Error('Dimensões incorretas.')
    const arquivo = 'divulgacao/'+nome+'-'+tema+'-1080x'+altura+'.png'
    await writeFile(arquivo,png)
    console.log(arquivo)
  } catch (erro) {
    throw Error('Falha em '+nome+' ('+tema+', 1080x'+altura+'). Confira se o site foi construído sem contas configuradas.', {cause:erro})
  } finally {
    await pagina.close()
  }
}

await mkdir('divulgacao',{recursive:true})
const browser = await puppeteer.launch({executablePath:chrome,headless:true,pipe:true}).catch(erro=>{
  throw Error('Não foi possível iniciar o Google Chrome. Confira a instalação em Aplicativos e a permissão para abrir o navegador.', {cause:erro})
})
try {
  for (const recorte of recortes) for (const tema of ['claro','escuro']) for (const altura of [1350,1920]) {
    await capturar(browser,recorte,tema,altura)
  }
} finally {
  await browser.close()
}
