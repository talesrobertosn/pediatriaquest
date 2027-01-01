// node --import tsx scripts/conferir-ciclo.mjs [--json]
// Somente metadados na saída. Não modifica a biblioteca nem as provas.
import {pathToFileURL} from "node:url";
import {readdirSync} from "node:fs";
import {ler,provas} from "./conferir-arquivos.mjs";
import {montar,normal} from "../src/biblioteca/modelo.ts";
import {organizarSecoes} from "../src/biblioteca/leitor/citacoes.ts";
import {resumoDaQuestao} from "../src/biblioteca/resumoDaQuestao.ts";
import {partesDoResumo,parteQueExplica} from "../src/treino/sessao/trechoDoResumo.ts";

export function fontes(texto,refs=[]){
  const obras=new Set(),comLocal=new Set();
  for(const r of refs){
    const nome=normal(typeof r==="string"?r:r?.livro??"");
    if(!nome)continue;
    obras.add(nome);
    if(r.edicao&&r.capitulo&&r.pagina)comLocal.add(nome);
  }
  return {obras:obras.size,comLocal:comLocal.size,etiquetas:[...texto.matchAll(/\[\[[^\[\]\n]+\]\]/g)].length};
}
export function medirComentario(c){
  const partes=[c.alerta,c.conceito,c.correta,...Object.values(c.incorretas??{}),c.respostaModelo,
    ...(c.itens??[]).map(i=>i.resposta)].filter(t=>typeof t==="string").map(t=>t.trim());
  const caracteres=partes.reduce((s,t)=>s+t.length,0);
  return {caracteres,faixa:caracteres<4000?"abaixo":caracteres>8000?"acima":"dentro",...fontes(partes.join("\n"),c.referencias)};
}

export function conferirCiclo(itens,comentarios,livros){
  const banco=new Map(itens.map(q=>[q.id,q])),pendencias=[];
  const registrar=(tipo,id,alvo)=>pendencias.push({tipo,id,alvo});
  const partes=new Map(),secoes=new Map(),resumos=[];
  const leitor=new Map(),destinos=new Map(),declaradas=new Set();
  const versao=l=>l.id+(l.versao==="compacto"?":compacto":":integral");
  const todos=livros.flatMap(l=>l.aprofundamento?[l,l.aprofundamento]:[l]);
  for(const l of todos){
    const chave=versao(l);
    leitor.set(l,organizarSecoes(l,banco).inicio);
    const dados=fontes(l.texto,l.referencias);
    resumos.push({chave,palavras:l.palavras,minutos:l.minutos,...dados});
    if(!dados.etiquetas)registrar("resumo sem etiqueta",chave);
    if(!dados.obras)registrar("resumo sem bibliografia",chave);
    partes.set(l,partesDoResumo(l.blocos));
    const citadas=new Set(l.questoes),ligadas=new Set();
    for(const {secao,questoes} of l.ligacoes??[]){
      const alvos=l.secoes.filter(s=>normal(s.titulo)===normal(secao));
      for(const id of new Set(questoes)){
        ligadas.add(id);
        declaradas.add(id);
        if(!banco.has(id))registrar("seção sem item",chave,id);
        if(!citadas.has(id))registrar("fora da lista do resumo",chave,id);
        if(alvos.length!==1){registrar(alvos.length?"seção ambígua":"seção ausente",chave,id);continue}
        const lista=secoes.get(id)??new Set();
        lista.add(chave+"#"+alvos[0].id);
        secoes.set(id,lista);
      }
    }
    for(const id of citadas){
      if(!banco.has(id))registrar("resumo sem item",chave,id);
      if(!ligadas.has(id))registrar("citação sem seção",chave,id);
    }
  }
  for(const id of comentarios.keys())if(!banco.has(id))registrar("comentário sem item",id);
  const origens=new Set(),pares=[],temas=new Map(),medidas=[];
  for(const q of itens){
    const {id,subtema,simulada}=q;
    const tema=temas.get(subtema)??{subtema,oficiais:0,comentadas:0,comVariacao:0,simuladas:0,simuladasComentadas:0,
      comBibliografia:0,comEtiqueta:0,comResumo:0,comIntegral:0,semSecao:0,falhaNavegacao:0,idaEVolta:0,abaixo:0,dentro:0,acima:0};
    temas.set(subtema,tema);
    tema[simulada?"simuladas":"oficiais"]++;
    const c=comentarios.get(id);
    if(c){
      tema[simulada?"simuladasComentadas":"comentadas"]++;
      tema[c.faixa]++;
      if(c.obras)tema.comBibliografia++;else registrar("comentário sem bibliografia",id);
      if(c.etiquetas)tema.comEtiqueta++;else registrar("comentário sem etiqueta",id);
    }
    if(simulada){
      if(!q.baseadaEm?.length)registrar("simulada sem origem",id);
      for(const origem of new Set(q.baseadaEm)){
        const base=banco.get(origem);
        if(!base||base.simulada){registrar("origem inválida",id,origem);continue}
        origens.add(origem);
        const juntas=[...secoes.get(id)??[]].some(s=>secoes.get(origem)?.has(s));
        pares.push({origem,id,juntas,ano:base.ano,extensaoOriginal:base.extensao,extensaoSimulada:q.extensao});
        if(!juntas)registrar("par sem seção comum",id,origem);
      }
    }
    const l=resumoDaQuestao(livros,q);
    if(l){
      tema.comResumo++;
      if(l.versao!=="compacto"||l.aprofundamento)tema.comIntegral++;
    }
    const destino=l&&parteQueExplica(partes.get(l),l.ligacoes,id);
    // Testar o bloco realmente escolhido e a lista de treino que o leitor monta nele.
    const rota=destino&&versao(l)+"#"+destino.bloco;
    const navegacao=!declaradas.has(id)?"sem vínculo de seção":
      !secoes.has(id)?"seção inválida":
      !rota||!secoes.get(id).has(rota)?"falha na ida":
      !leitor.get(l).get(destino.bloco)?.includes(id)?"falha no retorno":"ida e volta";
    if(navegacao==="ida e volta"){
      tema.idaEVolta++;
      destinos.set(id,rota);
    }else if(navegacao==="sem vínculo de seção"){
      tema.semSecao++;
      if(c)registrar(l?"sem seção exata":"sem resumo",id,l?.id);
    }else{
      tema.falhaNavegacao++;
      registrar(navegacao,id,l?.id);
    }
    medidas.push({id,simulada,subtema,...c,resumo:l?.id,bloco:destino?.bloco,navegacao});
  }
  const porSituacao={};
  for(const par of pares){
    const a=secoes.get(par.origem),b=secoes.get(par.id);
    const original=destinos.get(par.origem),simulada=destinos.get(par.id);
    par.situacao=par.juntas?"seção comum":
      !a&&!b?"ambas sem seção":!a?"original sem seção":!b?"simulada sem seção":
      [...a].some(x=>[...b].some(y=>x.split("#")[0]===y.split("#")[0]))?"seções distintas na mesma versão":"livros ou versões distintos";
    par.mesmoDestino=!!original&&original===simulada;
    porSituacao[par.situacao]=(porSituacao[par.situacao]??0)+1;
  }
  for(const id of origens)temas.get(banco.get(id).subtema).comVariacao++;
  const fila=[...temas.values()].sort((a,b)=>b.oficiais-a.oficiais||a.subtema.localeCompare(b.subtema,"pt-BR"));
  const integrais=resumos.filter(l=>l.chave.endsWith(":integral"));
  const totais={oficiais:itens.filter(q=>!q.simulada).length,simuladas:itens.filter(q=>q.simulada).length,
    originaisComVariacao:origens.size,pares:pares.length,paresNaMesmaSecao:pares.filter(p=>p.juntas).length,
    paresComMesmoDestino:pares.filter(p=>p.mesmoDestino).length,
    falhasNavegacao:fila.reduce((n,t)=>n+t.falhaNavegacao,0),
    integrais:integrais.length,mediaMinutos:integrais.length?integrais.reduce((s,l)=>s+l.minutos,0)/integrais.length:null};
  return {totais,porSituacao,fila,resumos,medidas,pares,pendencias};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const temas=ler("public/provas/temas.json");
  const catalogo=provas();
  const itens=catalogo.flatMap(p=>p.questoes.map(q=>{
    const id=p.id+":"+q.numero;
    return {id,ano:p.ano,subtema:temas[id]?.subtema||"Sem subtema",simulada:p.tipo==="simulado",baseadaEm:q.baseadaEm,
      extensao:(q.enunciado?.length??0)+(q.alternativas??[]).join("").length};
  }));
  const pasta="public/provas/comentarios/",comentarios=new Map();
  for(const arquivo of readdirSync(pasta).filter(n=>n.endsWith(".json")&&n!=="indice.json")){
    for(const [n,c] of Object.entries(ler(pasta+arquivo)))comentarios.set(arquivo.slice(0,-5)+":"+n,medirComentario(c));
  }
  const indice=ler(pasta+"indice.json");
  const foraDoIndice=[];
  for(const id of comentarios.keys()){
    if(!Object.hasOwn(indice,id.split(":")[0])){
      foraDoIndice.push({tipo:"comentário fora do índice",id});
      comentarios.delete(id);
    }
  }
  const livros=montar(ler("public/biblioteca-tep.json")).map(l=>l.aprofundamento?{...l,aprofundamento:montar([l.aprofundamento])[0]}:l);
  const r=conferirCiclo(itens,comentarios,livros);
  r.pendencias.push(...foraDoIndice);
  if(process.argv.includes("--json"))console.log(JSON.stringify(r));
  else{
    console.table(r.fila);
    console.table(r.totais);
    console.table(r.porSituacao);
    console.table(Object.fromEntries(Object.entries(Object.groupBy(r.pendencias,p=>p.tipo)).map(([k,v])=>[k,v.length])));
  }
}
