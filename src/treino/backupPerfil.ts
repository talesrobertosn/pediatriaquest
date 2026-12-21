import {chavePerfil,normalizarPerfil,type Perfil} from "./minha/perfil";
import {chaveConquistas,FAMILIAS,type Guardado} from "./conquistas/album";

export type BackupPerfil={perfil?:Perfil;conquistas?:Guardado};
export const chavesPerfil=[chavePerfil,chaveConquistas];
const ids=new Set<number>(FAMILIAS.flatMap(f=>[...f.ids]));

function exigir(ok:unknown):asserts ok{
  if(!ok)throw Error("Perfil ou conquistas inválidos.");
}
function objeto(v:unknown,campos?:string[]):asserts v is Record<string,unknown>{
  exigir(v!==null&&typeof v==="object"&&!Array.isArray(v));
  exigir(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
  if(campos)exigir(Object.keys(v).every(k=>campos.includes(k)));
}
function validarAlbum(valor:unknown):Guardado{
  objeto(valor,["ganhas","avisos","pendentes"]);
  const {ganhas,avisos,pendentes}=valor;
  objeto(ganhas);
  const limpas:Record<string,number>={};
  for(const [id,em] of Object.entries(ganhas)){
    exigir(String(Number(id))===id&&ids.has(Number(id)));
    exigir(typeof em==="number"&&Number.isSafeInteger(em)&&em>=0&&em<=Date.now()+86400000);
    limpas[id]=em;
  }
  exigir(typeof avisos==="boolean"&&Array.isArray(pendentes)&&pendentes.length<=ids.size);
  exigir(pendentes.every(id=>Number.isInteger(id)&&Object.hasOwn(limpas,id)));
  exigir(new Set(pendentes).size===pendentes.length&&(avisos||!pendentes.length));
  return {ganhas:limpas,pendentes:[...pendentes],avisos};
}

export function validarPerfil(valor:unknown):BackupPerfil{
  if(valor===undefined)return {};
  objeto(valor,["perfil","conquistas"]);
  const resultado:BackupPerfil={};
  if(Object.hasOwn(valor,"perfil")){
    const p=valor.perfil;
    objeto(p,["nome","etapa","prova"]);
    const limpo=normalizarPerfil(p);
    exigir(p.nome===limpo.nome&&p.etapa===limpo.etapa&&p.prova===limpo.prova);
    resultado.perfil=limpo;
  }
  if(Object.hasOwn(valor,"conquistas"))resultado.conquistas=validarAlbum(valor.conquistas);
  return resultado;
}

export function exportarPerfil():BackupPerfil{
  const p=localStorage.getItem(chavePerfil),c=localStorage.getItem(chaveConquistas);
  return validarPerfil({...(p===null?{}:{perfil:JSON.parse(p)}),...(c===null?{}:{conquistas:JSON.parse(c)})});
}

export function unirPerfil(local:BackupPerfil,recebido:BackupPerfil):BackupPerfil{
  const a=validarPerfil(local),b=validarPerfil(recebido);
  const resultado:BackupPerfil={};
  if(a.perfil||b.perfil){
    resultado.perfil={nome:a.perfil?.nome||b.perfil?.nome||"",etapa:a.perfil?.etapa||b.perfil?.etapa||"",
      prova:a.perfil?.prova||b.perfil?.prova||""};
  }
  const x=a.conquistas,y=b.conquistas;
  if(x&&y){
    const ganhas={...x.ganhas};
    for(const [id,em] of Object.entries(y.ganhas)){
      // Zero indica um emblema anterior ao registro das datas.
      ganhas[id]=ganhas[id]&&em?Math.min(ganhas[id],em):ganhas[id]||em;
    }
    const pendentes=x.avisos?[...x.pendentes,...y.pendentes.filter(id=>!Object.hasOwn(x.ganhas,id))]:[];
    resultado.conquistas={ganhas,pendentes,avisos:x.avisos};
  }else if(x||y)resultado.conquistas=x??y;
  return resultado;
}

export function salvarPerfil(valor:BackupPerfil):boolean{
  const alteradas:[string,string|null][]=[];
  try{
    const {perfil,conquistas}=validarPerfil(valor);
    for(const [chave,dado] of [[chavePerfil,perfil],[chaveConquistas,conquistas]] as const){
      if(!dado)continue;
      const antigo=localStorage.getItem(chave),novo=JSON.stringify(dado);
      if(antigo===novo)continue;
      localStorage.setItem(chave,novo);
      alteradas.push([chave,antigo]);
    }
    return true;
  }catch{
    for(const [chave,antigo] of alteradas.reverse()){
      try{if(antigo===null)localStorage.removeItem(chave);else localStorage.setItem(chave,antigo)}
      catch{/* O chamador informa que a cópia não foi salva. */}
    }
    return false;
  }
}
export function mesclarPerfil(recebido:BackupPerfil):boolean{
  try{return salvarPerfil(unirPerfil(exportarPerfil(),recebido))}
  catch{return false}
}
