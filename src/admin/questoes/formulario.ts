import type {Comentario} from "../../treino/comentarios";
import {letrasDe,type Edicao} from "../../treino/edicoes";
import {BUCKET,enderecoDaFigura} from "../../treino/imagens";
import type {FiguraQuestao,Questao} from "../../treino/tipos";

/** As regras do editor de questões, sem tela nem rede. */
type Ref=NonNullable<Questao["referencias"]>[number];
export const camposRef=["livro","edicao","capitulo","pagina","url"] as const;
export type RefForm=Record<typeof camposRef[number],string>;
export type Formulario={
  enunciado:string; alternativas:string[]; gabarito:string; area:string; tema:string; subtema:string;
  /** A figura que veio com a prova continua na questão. */
  manterImagem:boolean; figuras:FiguraQuestao[];
  alerta:string; conceito:string; correta:string; incorretas:Record<string,string>; referencias:RefForm[]; conferido:boolean;
};

const refForm=(r:Ref):RefForm=>typeof r==="string"?{livro:r,edicao:"",capitulo:"",pagina:"",url:""}
  :{livro:r.livro,edicao:r.edicao??"",capitulo:r.capitulo??"",pagina:String(r.pagina??""),url:r.url??""};
export const refVazia=()=>refForm("");
function limparRefs(refs:RefForm[]):Ref[]{
  return refs.filter(r=>r.livro.trim()).map(r=>{
    const campos=camposRef.map(k=>[k,r[k].trim()]).filter(([,v])=>v);
    return campos.length===1?r.livro.trim():Object.fromEntries(campos);
  });
}

/** `original` é a questão do arquivo; `q` e `c`, a questão e o comentário com a edição por cima. */
export function paraFormulario(original:Questao,q:Questao,c:Comentario|null):Formulario{
  return {enunciado:q.enunciado??"",alternativas:[...(q.alternativas??[])],gabarito:q.gabarito??"",area:q.area,tema:q.tema,subtema:q.subtema,
    manterImagem:!original.imagem||!!q.imagem,figuras:q.figuras??[],
    alerta:c?.alerta??"",conceito:c?.conceito??"",correta:c?.correta??"",incorretas:{...c?.incorretas},
    referencias:(c?.referencias??[]).map(refForm),conferido:c?.conferido===true};
}

function incorretasDe(f:Formulario,q:Questao){
  return Object.fromEntries(letrasDe(q).split("").filter(l=>l!==f.gabarito&&f.incorretas[l]?.trim()).map(l=>[l,f.incorretas[l].trim()]));
}
const iguais=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);

/** Só o que ficou diferente do arquivo. Objeto vazio: não sobrou edição nenhuma. */
export function paraEdicao(f:Formulario,original:Questao,comentario:Comentario|null):Edicao{
  const base=paraFormulario(original,original,comentario);
  const e:Edicao={};
  for(const k of ["enunciado","area","tema","subtema"] as const) if(f[k].trim()!==base[k].trim()) e[k]=f[k].trim();
  const alternativas=f.alternativas.map(a=>a.trim());
  if(!iguais(alternativas,base.alternativas.map(a=>a.trim()))) e.alternativas=alternativas;
  if(f.gabarito!==base.gabarito) e.gabarito=f.gabarito||null;
  if(!f.manterImagem&&original.imagem) e.imagem=null;
  if(!iguais(f.figuras,base.figuras)) e.figuras=f.figuras;
  const c:Partial<Comentario>={};
  for(const k of ["alerta","conceito","correta"] as const) if(f[k].trim()!==base[k].trim()) c[k]=f[k].trim();
  if(!iguais(incorretasDe(f,original),incorretasDe(base,original))) c.incorretas=incorretasDe(f,original);
  if(!iguais(limparRefs(f.referencias),limparRefs(base.referencias))) c.referencias=limparRefs(f.referencias);
  if(f.conferido!==base.conferido) c.conferido=f.conferido;
  if(Object.keys(c).length) e.comentario=c;
  return e;
}

/** Legenda numa linha só e sem colchetes, que fechariam a figura antes da hora. */
export const limparLegenda=(l:string)=>l.replace(/\s+/g," ").replace(/\[/g,"(").replace(/\]/g,")").trim();
export const legendaValida=(l:string)=>/^Fonte: ?\S.{3,}/.test(limparLegenda(l));
export const linhaDaFigura=(f:FiguraQuestao)=>"!["+limparLegenda(f.legenda)+"]("+f.arquivo+")";
const LINHA_FIGURA=/^\s*!\[([^\]]*)\]\((.*)\)\s*$/;

/** O que impede de salvar. */
export function problemas(f:Formulario,original:Questao):string[]{
  const p:string[]=[];
  if(original.enunciado&&!f.enunciado.trim()) p.push("O enunciado não pode ficar vazio.");
  if(f.alternativas.some(a=>!a.trim())) p.push("Preencha o texto de todas as alternativas.");
  if(!f.area.trim()||!f.tema.trim()||!f.subtema.trim()) p.push("Preencha área, tema e subtema.");
  if(f.figuras.some(x=>!legendaValida(x.legenda))) p.push("A legenda das figuras da questão começa por \"Fonte:\".");
  const textos=[f.conceito,f.correta,...Object.values(incorretasDe(f,original))];
  if((textos.some(t=>t.trim())||f.alerta.trim()||limparRefs(f.referencias).length)&&!(f.conceito.trim()&&f.correta.trim()))
    p.push("O comentário precisa do conceito e da explicação da correta.");
  for(const linha of textos.flatMap(t=>t.split("\n")).filter(l=>l.trimStart().startsWith("!["))){
    const [,legenda,arquivo]=LINHA_FIGURA.exec(linha)??[];
    if(!arquivo||!enderecoDaFigura(arquivo)) p.push("Há uma figura com endereço que o site não aceita. Use o botão de imagem.");
    else if(!legendaValida(legenda)) p.push("A legenda de cada figura do comentário começa por \"Fonte:\".");
  }
  return [...new Set(p)];
}

/** Onde a imagem entra: "questao", "correta", "incorretas.B" ou "conceito.N" (seção N; "conceito.fim" é o fim do texto). */
export type Destino={valor:string;rotulo:string};
const TITULO=/^\s*#{2,3} +(.+)$/;
function secoes(texto:string){
  const linhas=texto.split("\n");
  const inicios=linhas.flatMap((l,i)=>{const t=TITULO.exec(l);return t?[{titulo:t[1].replace(/\*\*|==/g,"").trim(),i}]:[]});
  if(inicios.length&&linhas.slice(0,inicios[0].i).some(l=>l.trim())) inicios.unshift({titulo:"",i:0});
  return inicios.map((s,n)=>({titulo:s.titulo,fim:inicios[n+1]?.i??linhas.length}));
}
export function destinos(f:Formulario,q:Questao):Destino[]{
  const lista:Destino[]=[];
  if(f.conceito.trim()){
    secoes(f.conceito).forEach((s,n)=>lista.push({valor:"conceito."+n,rotulo:s.titulo?"Conceito, no fim de \""+s.titulo+"\"":"Conceito, no fim da abertura"}));
    lista.push({valor:"conceito.fim",rotulo:"Conceito, no fim do texto"});
  }
  if(f.correta.trim()) lista.push({valor:"correta",rotulo:q.prova.tipo==="discursiva"?"Resposta comentada":"Explicação da correta"+(f.gabarito&&" ("+f.gabarito+")")});
  for(const l of Object.keys(incorretasDe(f,q))) lista.push({valor:"incorretas."+l,rotulo:"Explicação da "+l});
  lista.push({valor:"questao",rotulo:"Na questão, abaixo do enunciado"});
  return lista;
}
const juntar=(...partes:string[])=>partes.map(p=>p.trim()).filter(Boolean).join("\n\n");
/** O formulário com a figura no destino. Texto de comentário alterado volta a pedir a conferência da pediatra. */
export function inserirFigura(f:Formulario,destino:string,figura:FiguraQuestao):Formulario{
  const limpa={...figura,legenda:limparLegenda(figura.legenda)};
  if(destino==="questao") return {...f,figuras:[...f.figuras,limpa]};
  const linha=linhaDaFigura(limpa), [campo,parte]=destino.split(".");
  const novo={...f,conferido:false};
  if(campo==="correta") return {...novo,correta:juntar(f.correta,linha)};
  if(campo==="incorretas") return {...novo,incorretas:{...f.incorretas,[parte]:juntar(f.incorretas[parte]??"",linha)}};
  const secao=parte==="fim"?undefined:secoes(f.conceito)[Number(parte)];
  if(!secao) return {...novo,conceito:juntar(f.conceito,linha)};
  const linhas=f.conceito.split("\n");
  return {...novo,conceito:juntar(linhas.slice(0,secao.fim).join("\n"),linha,linhas.slice(secao.fim).join("\n"))};
}

export type ParaExportar={original:Questao;questao:Questao;comentario:Comentario|null;edicao:Edicao};
/**
 * As edições no formato dos arquivos de origem: `provas` (public/provas/<prova>.json), `temas` (public/provas/temas.json)
 * e `comentarios` (conteudo-ped/claude/comentarios/<prova>.json, chave "<ano>-<numero>"). As imagens do bucket já saem
 * com o caminho de public/figuras, e a lista `imagens` diz o que baixar e onde guardar.
 */
export function montarExportacao(itens:ParaExportar[],quando=new Date().toISOString()){
  const provas:Record<string,unknown[]>={}, temas:Record<string,unknown>={}, comentarios:Record<string,Record<string,Comentario>>={};
  const imagens=new Map<string,string>();
  const local=(arquivo:string)=>{
    if(arquivo.startsWith("figuras/")||!enderecoDaFigura(arquivo)) return arquivo;
    const destino="figuras/editor/"+arquivo.split("/"+BUCKET+"/")[1].replace(/\//g,"-");
    imagens.set(arquivo,destino);
    return destino;
  };
  const noTexto=(t:string)=>t.split("\n").map(l=>{
    const [,legenda,arquivo]=LINHA_FIGURA.exec(l)??[];
    return arquivo?linhaDaFigura({legenda,arquivo:local(arquivo)}):l;
  }).join("\n");
  for(const {original,questao:q,comentario:c,edicao:e} of itens){
    const {comentario:doComentario,area,tema,subtema,...daQuestao}=e;
    if(Object.keys(daQuestao).length){
      const {id:_i,prova:_p,area:_a,tema:_t,subtema:_s,tamanhoImagem:_m,...bruta}=q;
      if(bruta.figuras) bruta.figuras=bruta.figuras.map(f=>({...f,arquivo:local(f.arquivo)}));
      (provas[original.prova.id]??=[]).push(bruta);
    }
    if(area||tema||subtema) temas[q.id]={area:q.area,tema:q.tema,subtema:q.subtema};
    if(doComentario&&c){
      const ano=/^tep-(\d{4})$/.exec(original.prova.id)?.[1];
      (comentarios[original.prova.id]??={})[(ano?ano+"-":"")+q.numero]={...c,
        ...(c.conceito?{conceito:noTexto(c.conceito)}:{}),...(c.correta?{correta:noTexto(c.correta)}:{}),
        incorretas:Object.fromEntries(Object.entries(c.incorretas??{}).map(([l,t])=>[l,noTexto(t)]))};
    }
  }
  return {formato:"ped-edicoes",versao:1,exportadoEm:quando,provas,temas,comentarios,imagens:[...imagens].map(([baixar,guardar])=>({baixar,guardar:"public/"+guardar}))};
}
