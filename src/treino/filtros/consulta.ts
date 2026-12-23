import {ehPrograma} from "../programasR4";
import {categorias,type Categoria} from "../categorias";
import {faixas,type Faixa} from "../provaReal";
import {estados,ordens,padrao,recorteValido,tipos,type Recorte} from "./motor";

/**
 * O filtro do Treinar no endereço, como no Orto (src/util/filtros.ts): o link abre a mesma montagem em outro aparelho e
 * as outras páginas (erros, busca, temas) mandam para cá já com o recorte. Só vai para o link o que difere do padrão.
 * Uma área inteira vai pelo nome dela, sem listar os assuntos: assim o endereço fica curto.
 */
type No={nome:string;filhos:string[]};
const padraoDe=(tipo:Recorte["tipo"]):Recorte=>({...padrao,tipo,chave:tipo==="objetiva"});
const DIFICULDADES=["alta","media","baixa"];

export function paraConsulta(f:Recorte,arvore:No[]=[]):string{
  const p=new URLSearchParams(), base=padraoDe(f.tipo);
  if(f.tipo!=="objetiva") p.set("prova",f.tipo);
  if(f.programa) p.set("programa",f.programa);
  if(f.categoria) p.set("categoria",f.categoria);
  if(f.estado!==base.estado) p.set("situacao",f.estado);
  const marcados=new Set(f.temas), inteiras=arvore.filter(n=>n.filhos.length&&n.filhos.every(c=>marcados.has(c)));
  const cobertos=new Set(inteiras.flatMap(n=>n.filhos));
  inteiras.forEach(n=>p.append("tema",n.nome));
  f.temas.filter(t=>!cobertos.has(t)).forEach(t=>p.append("tema",t));
  f.provas.forEach(id=>p.append("edicao",id));
  if(f.busca.trim()) p.set("busca",f.busca.trim());
  if(f.real) p.set("real",f.real);
  if(f.dificuldade) p.set("dificuldade",f.dificuldade);
  if(f.comentario) p.set("comentario","1");
  if(f.imagem) p.set("imagem","1");
  if(f.chave!==base.chave) p.set("gabarito",f.chave?"1":"0");
  if(f.simulados) p.set("ped","1");
  if(f.ordem!==base.ordem) p.set("ordem",f.ordem);
  if(f.limite!==base.limite) p.set("n",f.limite?String(f.limite):"todas");
  if(f.modo!==base.modo) p.set("modo",f.modo);
  if(f.minutos) p.set("minutos",String(f.minutos));
  return p.toString();
}

/** O recorte pedido pelo endereço, ou null quando não há nenhum filtro nele. Valor desconhecido vira o padrão. */
export function daConsulta(p:URLSearchParams,arvoreDe:(tipo:Recorte["tipo"])=>No[]=()=>[]):Recorte|null{
  if(![...p.keys()].length) return null;
  const um=<T extends string>(k:string,validos:object)=>{const v=p.get(k);return v!==null&&Object.hasOwn(validos,v)?v as T:undefined};
  const programa=p.get("programa");
  const tipo=um<Recorte["tipo"]>("prova",tipos)??"objetiva";
  const base=padraoDe(tipo), n=p.get("n"), gab=p.get("gabarito"), dif=p.get("dificuldade")??"", min=Number(p.get("minutos"));
  const arvore=arvoreDe(tipo);
  const temas=p.getAll("tema").flatMap(t=>arvore.find(no=>no.nome===t)?.filhos??[t]);
  const f:Recorte={...base,
    estado:um<Recorte["estado"]>("situacao",estados)??base.estado,
    ordem:um<Recorte["ordem"]>("ordem",ordens)??base.ordem,
    temas:[...new Set(temas)],provas:[...new Set(p.getAll("edicao"))],busca:(p.get("busca")??"").slice(0,120),
    imagem:p.get("imagem")==="1",chave:gab===null?base.chave:gab==="1",
    limite:n==="todas"?0:n&&/^\d{1,4}$/.test(n)?Number(n):base.limite,
    modo:p.get("modo")==="simulado"?"simulado":"treino",
    ...(tipo==="objetiva"&&um<Faixa>("real",faixas)?{real:um<Faixa>("real",faixas)}:{}),
    ...(tipo==="externa"&&p.get("categoria")==="r4"&&ehPrograma(programa)?{programa}:{}),
    ...(tipo==="externa"&&um<Categoria>("categoria",categorias)?{categoria:um<Categoria>("categoria",categorias)}:{}),
    ...(DIFICULDADES.includes(dif)?{dificuldade:dif as Recorte["dificuldade"]}:{}),
    ...(p.get("comentario")==="1"?{comentario:true}:{}),
    ...(p.get("ped")==="1"&&tipo==="objetiva"?{simulados:true}:{}),
    ...(min>0&&min<=600&&Number.isInteger(min)?{minutos:min}:{})};
  return recorteValido(f)?f:null;
}
/** Link para o Treinar já filtrado. */
export const linkTreinar=(parte:Partial<Recorte>)=>{
  const c=paraConsulta({...padraoDe(parte.tipo??"objetiva"),...parte});
  return "#/treinar"+(c?"?"+c:"");
};
