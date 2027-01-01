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
    if(typeof a.nome!=="string"||!/^(?:index\.html|leituras\/(?:indice|comentarios|(?:indice|resumo|busca|previas|comentarios)-[a-f0-9]{20})\.json|flashcards\/(?:indice|[\w-]+\/[\w-]+)\.json|(?:investiga|exantemas)\/(?:achados|doencas|casos)\.json|vacinas\/calendario\.json|treino\.json|biblioteca-tep\.json|gigi[\w-]*\.png|assets\/[\w.-]+\.(?:js|css|webp|woff2)|figuras\/[\w-]+\/[\w-][\w.-]*\.jpeg|provas\/(?:catalogo|temas|indicadores|acertos)\.json|provas\/figuras\/[\w-]+\.(?:png|webp)|provas\/comentarios\/[\w-]+\.json)$/.test(a.nome)||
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
// O nome de uma figura ou de um gabarito pode continuar igual após uma correção.
export async function confereArquivo(resposta:Response,a:Arquivo){
  if(!resposta.ok)return false;
  const dados=await resposta.arrayBuffer();
  if(dados.byteLength!==a.bytes)return false;
  const hash=await crypto.subtle.digest("SHA-256",dados);
  return "sha256-"+btoa(String.fromCharCode(...new Uint8Array(hash)))===a.integridade;
}
export async function auditarArquivos(p:Pacote,ler:(nome:string)=>Promise<Response|undefined>){
  validarPacote(p);
  let proximo=0,falhas=0,bytes=0;
  async function conferir(){
    while(proximo<p.arquivos.length){
      const a=p.arquivos[proximo++];
      const resposta=await ler(a.nome);
      if(!resposta||!await confereArquivo(resposta,a)){
        falhas++;
        bytes+=a.bytes;
      }
    }
  }
  await Promise.all(Array.from({length:4},conferir));
  return {falhas,bytes};
}

export function auditarPacote(atual:Instalado,oferta?:Pacote){
  return exclusivo(async()=>{
    if((await instalado())?.cache!==atual.cache)throw Error();
    const cache=await caches.open(atual.cache);
    const p:Pacote|undefined=oferta?.versao===atual.versao?oferta:await (await cache.match(manifesto()))?.json();
    if(!p||p.versao!==atual.versao||tamanho(validarPacote(p))!==atual.bytes)return;
    const resultado=await auditarArquivos(p,nome=>cache.match(base()+nome));
    const registro=await navigator.serviceWorker.getRegistration(base());
    const ativo=registro?.scope===base()&&registro.active?.scriptURL===base()+"ped-offline.js";
    return {...resultado,ativo};
  });
}

async function reaproveitar(cache:Cache|undefined,url:string,a:Arquivo){
  if(!cache)return;
  const salvo=await cache.match(url);
  if(salvo&&await confereArquivo(salvo.clone(),a))return salvo;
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
  const origem=anterior?await caches.open(anterior.cache):undefined;
  const cache=await caches.open(nome);
  let i=0,prontos=0,falhou=false;
  async function baixar(){
    while(!falhou&&i<p.arquivos.length){
      const a=p.arquivos[i++];
      try{
        const url=base()+a.nome;
        const copia=await reaproveitar(origem,url,a).catch(()=>undefined);
        if(signal.aborted)throw Error();
        const r=copia??await fetch(url,{credentials:"omit",cache:"no-store",integrity:a.integridade,redirect:"error",signal});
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
    // A lista fica junto dos arquivos da edição para permitir conferência sem rede.
    await cache.put(manifesto(),new Response(JSON.stringify(p)));
    const registro=await navigator.serviceWorker.register(base()+"ped-offline.js",{scope:base()});
    await navigator.serviceWorker.ready;
    if(registro.scope!==base()||signal.aborted)throw Error();
    // Só trocar o ponteiro depois de conferir e gravar todos os arquivos.
    const meta=await caches.open(prefixo());
    // O cancelamento pode chegar enquanto o navegador abre o registro.
    if(signal.aborted)throw Error();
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
  // O aplicativo continua usando o mesmo serviço mesmo sem o pacote completo.
}
