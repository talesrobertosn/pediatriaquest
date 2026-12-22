type Arquivo={nome:string;bytes:number;integridade:string};
export type Pacote={versao:string;arquivos:Arquivo[]};
export type Instalado={versao:string;bytes:number;cache:string};
const base=()=>new URL(import.meta.env.BASE_URL,location.href).href;
const prefixo=()=>"ped-estudo-v1:"+base();
const manifesto=()=>base()+"pacote.json";
export const tamanho=(p:Pacote)=>p.arquivos.reduce((n,item)=>n+item.bytes,0);
export function validarPacote(p:Pacote){
  if(!p||!/^([a-f0-9]{12})$/.test(p.versao)||!Array.isArray(p.arquivos))throw Error();
  const nomes=new Set<string>();
  for(const a of p.arquivos){
    if(typeof a.nome!=="string"||!/^(?:index\.html|treino\.json|biblioteca-tep\.json|gigi[\w-]*\.png|assets\/[\w.-]+\.(?:js|css|webp|woff2)|provas\/(?:catalogo|temas)\.json|provas\/figuras\/[\w-]+\.png|provas\/comentarios\/[\w-]+\.json)$/.test(a.nome)||
      !Number.isSafeInteger(a.bytes)||a.bytes<1||!/^sha256-[A-Za-z0-9+/]{43}=$/.test(a.integridade)||nomes.has(a.nome))throw Error();
    nomes.add(a.nome);
  }
  if(!nomes.has("index.html")||!nomes.has("treino.json"))throw Error();
  return p;
}
export async function consultarPacote(){
  const r=await fetch(manifesto(),{cache:"no-store",credentials:"omit"});
  if(!r.ok)throw Error();
  return validarPacote(await r.json());
}
export async function instalado():Promise<Instalado|null>{
  const r=await caches.match(manifesto(),{cacheName:prefixo()});
  if(!r)return null;
  const p:Instalado=await r.json();
  if(!p.cache.startsWith(prefixo()+":")||!await caches.has(p.cache))return null;
  return p;
}
// Evita que uma segunda aba troque o pacote enquanto a primeira ainda está baixando.
function exclusivo<T>(executar:()=>Promise<T>){
  if(!navigator.locks)return executar();
  return navigator.locks.request(prefixo(),{ifAvailable:true},async trava=>{
    if(!trava)throw Error("Outra aba já está alterando o pacote.");
    return executar();
  });
}
export function instalar(p:Pacote,progresso:(n:number)=>void,signal:AbortSignal){
  return exclusivo(()=>baixarPacote(p,progresso,signal));
}
async function baixarPacote(p:Pacote,progresso:(n:number)=>void,signal:AbortSignal){
  validarPacote(p);
  const anterior=await instalado();
  if(navigator.locks){
    // Uma aba fechada à força pode deixar uma tentativa incompleta.
    for(const k of await caches.keys()){
      if(k.startsWith(prefixo()+":")&&k!==anterior?.cache)await caches.delete(k);
    }
  }
  const nome=prefixo()+":"+crypto.randomUUID();
  const cache=await caches.open(nome);
  let i=0,prontos=0,falhou=false;
  async function baixar(){
    while(!falhou&&i<p.arquivos.length){
      const a=p.arquivos[i++];
      try{
        const url=base()+a.nome;
        const r=await fetch(url,{credentials:"omit",cache:"no-store",integrity:a.integridade,redirect:"error",signal});
        if(!r.ok)throw Error();
        await cache.put(url,r);
        progresso(++prontos);
      }catch{falhou=true}
    }
  }
  const novo={cache:nome,versao:p.versao,bytes:tamanho(p)};
  try{
    await Promise.all(Array.from({length:6},baixar));
    if(falhou||signal.aborted)throw Error();
    const registro=await navigator.serviceWorker.register(base()+"ped-offline.js",{scope:base()});
    await navigator.serviceWorker.ready;
    if(registro.scope!==base()||signal.aborted)throw Error();
    // Só trocar o ponteiro depois de conferir e gravar todos os arquivos.
    const meta=await caches.open(prefixo());
    await meta.put(manifesto(),new Response(JSON.stringify(novo)));
  }catch(erro){
    await caches.delete(nome);
    throw erro;
  }
  if(anterior)await caches.delete(anterior.cache).catch(()=>false);
  return novo;
}
export function removerPacote(){
  return exclusivo(remover);
}
async function remover(){
  const atual=await instalado();
  if(!atual)return;
  await caches.delete(atual.cache);
  await caches.delete(prefixo());
  const registro=await navigator.serviceWorker.getRegistration(base());
  if(registro?.scope===base()&&registro.active?.scriptURL===base()+"ped-offline.js")await registro.unregister();
}
