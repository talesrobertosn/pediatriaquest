// Não interceptar autenticação, sincronização, downloads privados ou outros projetos do mesmo domínio.
const base=self.registration.scope;
const prefixo="ped-estudo-v1:"+base;
const manifesto=base+"pacote.json";
self.addEventListener("activate",evento=>evento.waitUntil(self.clients.claim()));

async function buscar(pedido,endereco){
  try{return await fetch(pedido)}
  catch(erro){
    const meta=await caches.match(manifesto,{cacheName:prefixo});
    if(!meta)throw erro;
    const {cache}=await meta.json();
    if(typeof cache!=="string"||!cache.startsWith(prefixo+":"))throw erro;
    const salvo=await caches.match(endereco,{cacheName:cache});
    if(!salvo)throw erro;
    return salvo;
  }
}
self.addEventListener("fetch",evento=>{
  const r=evento.request;
  if(r.integrity||r.method!=="GET"||!r.url.startsWith(base)||r.headers.has("authorization")||r.headers.has("range"))return;
  const url=new URL(r.url);
  const caminho=url.pathname.slice(new URL(base).pathname.length);
  if(url.search&&!(caminho==="treino.json"&&/^\?v=[0-9a-f]{20}$/.test(url.search)))return;
  if(r.mode==="navigate"&&/^(?:temas|resumos(?:\/[a-z0-9-]+)?)\/$/.test(caminho)){
    evento.respondWith(buscar(r,base+"index.html"));
    return;
  }
  if(!/^(?:index\.html|treino\.json|biblioteca-tep\.json|gigi[\w-]*\.png|assets\/[\w.-]+|figuras\/[\w-]+\/[\w-][\w.-]*\.jpeg|provas\/(?:catalogo|temas)\.json|provas\/(?:figuras|comentarios)\/[\w.-]+)?$/.test(caminho))return;
  evento.respondWith(buscar(r,base+(caminho||"index.html")));
});
