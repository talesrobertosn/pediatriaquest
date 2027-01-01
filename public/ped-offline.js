// O Vite inclui a versão e as dependências da página inicial na compilação.
const inicial=self.inicialPed;
const base=self.registration.scope;
const prefixo="ped-aplicativo:"+base+":";
const casca=prefixo+inicial.versao;
const leituras="ped-leituras:"+base;
const pacote="ped-estudo-v1:"+base;

self.addEventListener("install",evento=>evento.waitUntil((async()=>{
  const cache=await caches.open(casca);
  await cache.addAll(inicial.arquivos.map(nome=>new Request(base+nome,{
    cache:"reload",credentials:"omit",redirect:"error"
  })));
})()));
self.addEventListener("message",evento=>{
  if(evento.data==="atualizar")evento.waitUntil(self.skipWaiting());
});
self.addEventListener("activate",evento=>evento.waitUntil((async()=>{
  for(const nome of await caches.keys()){
    if(nome.startsWith(prefixo)&&nome!==casca)await caches.delete(nome);
  }
  await self.clients.claim();
})()));

function estrategia(r){
  if(r.method!=="GET"||r.integrity||!r.url.startsWith(base)||
    ["authorization","apikey","range"].some(h=>r.headers.has(h)))return;
  const url=new URL(r.url);
  const nome=url.pathname.slice(new URL(base).pathname.length);
  if(url.search&&!((nome==="treino.json"||nome==="provas/indicadores.json"||/^provas\/textos\/[\w-]+\.json$/.test(nome))&&/^\?v=[0-9a-f]{20}$/.test(url.search)))return;
  // A navegação nunca é gravada. Na queda da rede, só servir o HTML estático da instalação.
  if(r.mode==="navigate"){
    if(/^(?:index\.html|(?:temas|vacinas)\/|resumos\/(?:[a-z0-9-]+\/)?)?$/.test(nome))return "pagina";
    return;
  }
  if(/^assets\/[\w.-]+\.(?:js|css|webp|png|woff2?)$/.test(nome))return "arte";
  if(/^(?:leituras\/(?:indice|comentarios|(?:indice|resumo|busca|previas|comentarios)-[a-f0-9]{20})\.json|treino\.json|biblioteca-tep\.json|provas\/(?:(?:comentarios|textos)\/)?[\w-]+\.json|provas\/figuras\/[\w-]+\.(?:png|webp)|flashcards\/(?:[\w-]+\/)?[\w-]+\.json|figuras\/[\w-]+\/[\w.-]+\.jpeg)$/.test(nome))return "leitura";
  if(/^(?:gigi(?:-q-\d+)?\.png|manifest\.webmanifest)$/.test(nome))return "marca";
  if(nome==="vacinas/calendario.json"||/^(?:exantemas|investiga)\/(?:achados|doencas|casos)\.json$/.test(nome))return "pacote";
}

async function doPacote(chave){
  const meta=await caches.match(base+"pacote.json",{cacheName:pacote});
  if(!meta)return;
  const {cache}=await meta.json();
  if(typeof cache==="string"&&cache.startsWith(pacote+":"))return caches.match(chave,{cacheName:cache});
}

function publica(r){
  return r.status===200&&!r.redirected&&r.type==="basic"&&
    !/private|no-store/i.test(r.headers.get("cache-control")||"")&&
    !/cookie|authorization|\*/i.test(r.headers.get("vary")||"")&&
    !/text\/html/i.test(r.headers.get("content-type")||"");
}

async function buscar(r,tipo){
  const chave=tipo==="pagina"?base+"index.html":r.url.split("?")[0];
  const nome=tipo==="leitura"?leituras:casca;
  const copia=()=>caches.match(chave,{cacheName:nome}).catch(()=>undefined);
  const instalado=()=>doPacote(chave).catch(()=>undefined);
  // Uma leitura anterior pode ter sido guardada antes da atualização do pacote.
  // Sem rede, o índice e os textos devem seguir a edição que a pessoa baixou.
  // A página define os nomes dos índices. Uma atualização interrompida pode
  // deixar a casca mais nova que o último pacote completo, ou o inverso.
  const reserva=async()=>tipo==="leitura"||tipo==="pagina"
    ?await instalado()||copia()
    :await copia()||instalado();
  if(tipo==="arte"){
    const arte=await copia();
    if(arte)return arte;
  }
  let resposta;
  try{
    // Apenas treino, indicadores e textos das provas podem ter consulta, sempre com uma versão validada em estrategia.
    const versionado=tipo==="leitura"&&new URL(r.url).search;
    const cache=versionado&&["force-cache","reload"].includes(r.cache)?r.cache:tipo==="arte"?"default":"no-cache";
    resposta=await fetch(r,tipo==="pagina"?{cache:"no-cache"}:{credentials:"omit",cache});
  }catch(erro){
    const salva=await reserva();
    if(salva)return salva;
    throw erro;
  }
  if(resposta.status>=500)return await reserva()||resposta;
  if(tipo!=="pagina"&&tipo!=="pacote"){
    try{
      if(publica(resposta))await (await caches.open(nome)).put(chave,resposta.clone());
      else if([404,410].includes(resposta.status))await (await caches.open(nome)).delete(chave);
    }catch{/* A falta de espaço não impede a leitura pela rede. */}
  }
  return resposta;
}
self.addEventListener("fetch",evento=>{
  const tipo=estrategia(evento.request);
  if(tipo)evento.respondWith(buscar(evento.request,tipo));
});
