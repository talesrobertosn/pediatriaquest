import {combinarNotas} from "./notasCopia";
import type {Leitura} from "../biblioteca/dados";
import {cores,type Marca} from "../biblioteca/leitor/texto";
import {CONTEXTO} from "../biblioteca/leitor/ancoras";
import {chaveLocal,estados,ordens,tipos,type Salvo} from "./filtros/motor";

type Estudo={
  versao:1;
  favoritos:string[];
  lidos:string[];
  ultimo:{id:string;titulo:string}|null;
  grifos:Record<string,Marca[]>;
  posicoes:Record<string,string>;
  leituras?:Record<string,Leitura>;
  filtros:Salvo[];
};
const livros="ped:livros:";
const leitor="ped:leitor:v1:";
const slug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const bloco=/^b(?:0|[1-9]\d{0,5})$/;
function exigir(ok:unknown):asserts ok {
  if(!ok)throw Error("Dados de leitura ou filtros inválidos.");
}
function objeto(v:unknown,chaves?:string[]):asserts v is Record<string,unknown>{
  exigir(v!==null&&typeof v==="object"&&!Array.isArray(v));
  exigir(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
  if(chaves)exigir(Object.keys(v).every(k=>chaves.includes(k)));
}
function texto(v:unknown,max:number,vazio=false):asserts v is string{
  exigir(typeof v==="string"&&v.length<=max&&(vazio||v.trim().length>0));
}
function id(v:unknown):asserts v is string{
  texto(v,180);
  exigir(slug.test(v)&&!["constructor","prototype"].includes(v));
}
function lista(v:unknown,max:number):asserts v is unknown[]{
  exigir(Array.isArray(v)&&v.length<=max);
}
function ids(v:unknown){
  lista(v,10000);
  return [...new Set(v.map(k=>{id(k);return k}))];
}
function unicos<T>(lista:T[],chave:(v:T)=>string){
  const usados=new Set<string>();
  return lista.filter(v=>{
    const k=chave(v);
    if(usados.has(k))return false;
    usados.add(k);
    return true;
  });
}
function instante(v:unknown):asserts v is number{
  exigir(typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<=8640000000000000);
}
function validarLeituras(v:unknown){
  if(v===undefined)return;
  objeto(v);
  const itens:Record<string,Leitura>={};
  exigir(Object.keys(v).length<=10000);
  for(const [livro,l] of Object.entries(v)){
    id(livro);
    objeto(l,["bloco","fracao","progresso","em","concluidoEm"]);
    texto(l.bloco,7,true);exigir(l.bloco===""||bloco.test(l.bloco));
    exigir(typeof l.fracao==="number"&&l.fracao>=0&&l.fracao<=1);
    exigir(typeof l.progresso==="number"&&Number.isInteger(l.progresso)&&l.progresso>=0&&l.progresso<=100);
    instante(l.em);
    if(l.concluidoEm!==undefined)instante(l.concluidoEm);
    itens[livro]={bloco:l.bloco,fracao:l.fracao,progresso:l.progresso,em:l.em};
    if(l.concluidoEm!==undefined)itens[livro].concluidoEm=l.concluidoEm;
  }
  return itens;
}
function marca(v:unknown,livro:string):Marca{
  objeto(v,["id","ancora","cor","nota","favorita","marcador","criadaEm"]);
  texto(v.id,36);
  const antigo=/^[1-9]\d{0,15}$/.test(v.id)&&Number.isSafeInteger(Number(v.id));
  exigir(antigo||/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v.id));
  const extras:Partial<Marca>={};
  for(const campo of ["favorita","marcador"] as const){
    const valor=v[campo];
    if(valor!==undefined){exigir(typeof valor==="boolean");extras[campo]=valor}
  }
  if(v.criadaEm!==undefined){instante(v.criadaEm);extras.criadaEm=v.criadaEm}
  texto(v.cor,16);exigir(cores.includes(v.cor));
  texto(v.nota,200000,true);
  const a=v.ancora;
  objeto(a,["capitulo","versao","trechos","prefixo","sufixo"]);
  exigir(a.capitulo===livro&&typeof a.versao==="number"&&Number.isSafeInteger(a.versao)&&a.versao>=1);
  texto(a.prefixo,CONTEXTO,true);
  texto(a.sufixo,CONTEXTO,true);
  lista(a.trechos,2000);exigir(a.trechos.length>0);
  let anterior=-1;
  const trechos=a.trechos.map(t=>{
    objeto(t,["inicio","fim","bloco","exato"]);
    texto(t.bloco,7);exigir(bloco.test(t.bloco));
    const numero=Number(t.bloco.slice(1));
    exigir(numero>anterior);anterior=numero;
    texto(t.exato,200000);
    const {inicio,fim}=t;
    exigir(typeof inicio==="number"&&Number.isSafeInteger(inicio)&&inicio>=0);
    exigir(typeof fim==="number"&&Number.isSafeInteger(fim)&&fim<=1000000&&fim-inicio===t.exato.length);
    return {bloco:t.bloco,inicio,fim,exato:t.exato};
  });
  return {...extras,id:v.id,cor:v.cor,nota:v.nota,ancora:{capitulo:livro,versao:a.versao,trechos,prefixo:a.prefixo,sufixo:a.sufixo}};
}
function filtro(v:unknown):Salvo{
  objeto(v,["nome","f"]);texto(v.nome,40);
  const f=v.f;
  objeto(f,["tipo","estado","ordem","modo","provas","temas","busca","imagem","chave","limite","dificuldade","comentario"]);
  for(const [k,opcoes] of [["tipo",tipos],["estado",estados],["ordem",ordens]] as const){
    const valor=f[k];exigir(typeof valor==="string"&&Object.hasOwn(opcoes,valor));
  }
  exigir(f.modo==="treino"||f.modo==="simulado");
  exigir(f.dificuldade===undefined||["","baixa","media","alta"].includes(String(f.dificuldade))&&typeof f.dificuldade==="string");
  exigir(typeof f.imagem==="boolean"&&typeof f.chave==="boolean");
  exigir(f.comentario===undefined||typeof f.comentario==="boolean");
  exigir(typeof f.limite==="number"&&Number.isSafeInteger(f.limite)&&f.limite>=0);
  texto(f.busca,10000,true);
  lista(f.temas,10000);
  const temas=f.temas.map(t=>{texto(t,500);return t});
  return {nome:v.nome.trim(),f:{...f,provas:ids(f.provas),temas:[...new Set(temas)]} as Salvo["f"]};
}

// O arquivo leva apenas os trechos selecionados e o contexto curto necessário
// para reencontrá-los, sem o corpo dos resumos nem chaves livres do navegador.
export function validarEstudo(bruto:unknown):Estudo{
  objeto(bruto,["versao","favoritos","lidos","ultimo","grifos","posicoes","filtros","leituras"]);
  exigir(bruto.versao===1);
  let ultimo:Estudo["ultimo"]=null;
  if(bruto.ultimo!==null){
    const u=bruto.ultimo;
    objeto(u,["id","titulo"]);id(u.id);texto(u.titulo,500);
    ultimo={id:u.id,titulo:u.titulo};
  }
  objeto(bruto.grifos);objeto(bruto.posicoes);
  const grifos:Estudo["grifos"]={},posicoes:Estudo["posicoes"]={};
  for(const [livro,marcas] of Object.entries(bruto.grifos)){
    id(livro);lista(marcas,10000);
    const validadas=marcas.map(m=>marca(m,livro));
    exigir(new Set(validadas.map(m=>m.id)).size===validadas.length);
    grifos[livro]=validadas;
  }
  for(const [livro,pos] of Object.entries(bruto.posicoes)){
    id(livro);texto(pos,7);exigir(bloco.test(pos));
    posicoes[livro]=pos;
  }
  lista(bruto.filtros,12);
  const leituras=validarLeituras(bruto.leituras);
  return {versao:1,...(leituras?{leituras}:{}),ultimo,favoritos:ids(bruto.favoritos),lidos:ids(bruto.lidos),grifos,posicoes,
    filtros:unicos(bruto.filtros.map(filtro),s=>s.nome)};
}

function ler(chave:string,padrao:unknown):unknown{
  const v=localStorage.getItem(chave);
  return v===null?padrao:JSON.parse(v);
}
export function exportarEstudo():Estudo{
  const grifos:Record<string,unknown>=Object.create(null),posicoes:Record<string,unknown>=Object.create(null);
  for(let i=0;i<localStorage.length;i++){
    const chave=localStorage.key(i);
    if(!chave?.startsWith(leitor))continue;
    const parte=chave.slice(leitor.length);
    const pos=parte.endsWith(":pos");
    const livro=pos?parte.slice(0,-4):parte;
    if(!slug.test(livro)||livro==="constructor"||livro==="prototype")continue;
    (pos?posicoes:grifos)[livro]=ler(chave,null);
  }
  return validarEstudo({versao:1,favoritos:ler(livros+"favoritos",[]),lidos:ler(livros+"lidos",[]),
    ultimo:ler(livros+"ultimo",null),leituras:ler(livros+"leituras",undefined),grifos,posicoes,filtros:ler(chaveLocal,[])});
}

// Uma marcação por correspondência. Duas notas criadas separadamente no mesmo
// trecho de um único arquivo continuam separadas ao restaurar e reimportar.
export function unirMarcas(locais:Marca[],recebidas:Marca[]){
  const saida=[...locais];
  const ids=new Map(locais.map((m,i)=>[m.id,i]));
  const usadas=new Set<number>();
  const chave=(m:Marca)=>JSON.stringify([m.ancora.capitulo,!!m.marcador,m.ancora.trechos]);
  const porTrecho=new Map<string,number[]>();
  function combinar(i:number,m:Marca){
    const anterior=locais[i];
    const nota=combinarNotas(anterior.nota,m.nota);
    texto(nota,200000,true);
    saida[i]={...anterior,nota,...(m.favorita?{favorita:true}:{})};
    usadas.add(i);
  }
  const restantes=recebidas.filter(m=>{
    const i=ids.get(m.id);
    if(i===undefined||chave(locais[i])!==chave(m))return true;
    combinar(i,m);
    return false;
  });
  // Contexto e versão podem mudar sem que o trecho tenha mudado de lugar.
  for(let i=locais.length-1;i>=0;i--){
    if(usadas.has(i))continue;
    const k=chave(locais[i]);
    if(!porTrecho.has(k))porTrecho.set(k,[]);
    porTrecho.get(k)!.push(i);
  }
  for(const m of restantes){
    const i=porTrecho.get(chave(m))?.pop();
    if(i!==undefined){combinar(i,m);continue}
    // Colisão de identificadores em trechos diferentes. O leitor poderá
    // reencontrar o original ou mostrá-lo como órfão na edição atual.
    const nova=ids.has(m.id)?{...m,id:crypto.randomUUID()}:m;
    ids.set(nova.id,saida.length);
    saida.push(nova);
  }
  exigir(saida.length<=10000);
  return saida;
}

export function mesclarEstudo(validado:ReturnType<typeof validarEstudo>):boolean{
  const antes=new Map<string,string|null>();
  try{
    const novo=validarEstudo(validado),local=exportarEstudo();
    const gravar=(k:string,v:unknown)=>{
      const s=JSON.stringify(v),antigo=localStorage.getItem(k);
      if(s===antigo)return;
      localStorage.setItem(k,s);
      antes.set(k,antigo);
    };
    for(const campo of ["favoritos","lidos"] as const){
      if(novo[campo].length)gravar(livros+campo,[...new Set([...local[campo],...novo[campo]])]);
    }
    if(!local.ultimo&&novo.ultimo)gravar(livros+"ultimo",novo.ultimo);
    // O leitor consulta o progresso detalhado antes de tentar a posição antiga.
    // Preservar os dois juntos evita que um arquivo altere uma retomada local.
    const temPosicao=(livro:string)=>local.posicoes[livro]||local.leituras?.[livro];
    const leituras={...local.leituras};
    for(const [livro,l] of Object.entries(novo.leituras??{})){
      if(!temPosicao(livro))leituras[livro]=l;
    }
    if(Object.keys(leituras).length)gravar(livros+"leituras",leituras);
    for(const [livro,pos] of Object.entries(novo.posicoes)){
      if(!temPosicao(livro))gravar(leitor+livro+":pos",pos);
    }
    for(const [livro,marcas] of Object.entries(novo.grifos)){
      if(marcas.length)gravar(leitor+livro,unirMarcas(local.grifos[livro]??[],marcas));
    }
    if(novo.filtros.length)gravar(chaveLocal,unicos([...local.filtros,...novo.filtros],s=>s.nome).slice(0,12));
    return true;
  }catch{
    for(const [k,v] of [...antes].reverse()){
      try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}
      catch{ /* A permissão de armazenamento pode ter mudado. */ }
    }
    return false;
  }
}
