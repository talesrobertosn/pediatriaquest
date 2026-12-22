import {publicarCaderno,indexarOficiais} from "../simulados/publicacao.mjs";
import {publicarResumo,juntar} from "../resumos/publicacao.mjs";
import {conferirSecoes} from "../resumos/validacao.mjs";
import {conferirBaralhos,caminhoDoBaralho,slug} from "../flashcards/publicacao.mjs";

const chave=q=>String(q).replace(/^(\d{4})-(\d+)$/,"tep-$1:$2");
const lista=v=>Array.isArray(v)?v:[];
const presente=v=>typeof v==="string"&&v.trim().length>0;

export function converter({id,resumo,estrutura,simulados,cartoes},{provas,biblioteca,arquivos,acervo}){
  const erros=[],sid="ped-simulado-"+id;
  const subtema=resumo.subtemas?.[0]??resumo.titulo;
  const area=Object.values(acervo.classes).find(c=>c.subtema===subtema)?.tema;
  if(!area)erros.push("Subtema não encontrado em temas.json");
  const titulos=[...resumo.texto.matchAll(/^## (.+)$/gm)].map(m=>m[1].trim());
  const secoes=new Map(titulos.map(t=>[slug(t),t]));
  for(const secao of lista(estrutura?.secoes)){
    if(!titulos.includes(secao.titulo))erros.push("Seção fora do resumo publicável: "+secao.id);
    else secoes.set(secao.id,secao.titulo);
  }
  const destinos=new Map(),numeros=new Set();
  if(!Array.isArray(simulados)||simulados.length!==20)erros.push("Esperadas 20 questões autorais");
  const questoes=lista(simulados).map((q,i)=>{
    const numero=Number(q.id?.match(/-(\d+)$/)?.[1]);
    const nome=q.id??"item "+(i+1);
    const secao=secoes.get(q.secaoDoResumo);
    if(!secao)erros.push(nome+": seção inexistente");
    if(!Number.isSafeInteger(numero)||numero<1||numeros.has(numero))erros.push(nome+": numeração ausente ou repetida");
    numeros.add(numero);
    destinos.set(q.id,{secao,id:sid+":"+numero});
    if(!presente(q.justificativa))erros.push(nome+": falta justificativa");
    const letras=["A","B","C","D"];
    if(Object.keys(q.alternativas??{}).sort().join("")!=="ABCD")erros.push(nome+": esperadas alternativas A a D");
    const c=q.comentario??{};
    if(!presente(c.conceito))erros.push(nome+": falta conceito");
    for(const letra of letras)if(letra!==q.gabarito&&!presente(c.incorretas?.[letra]))erros.push(nome+": falta comentário de "+letra);
    const titulo="### Por que esta questão foi criada";
    const conceito=c.conceito?.includes(titulo)?c.conceito:[c.conceito,titulo,q.justificativa].join("\n\n");
    return {numero,baseadaEm:lista(q.origem).map(chave),enunciado:q.enunciado,gabarito:q.gabarito,
      alternativas:letras.map(l=>q.alternativas?.[l]),comentario:{...c,conceito,geradoEm:c.geradoEm??resumo.geradoEm}};
  });
  const lote=publicarCaderno(sid,{id:sid,nome:"Ped Simulados · "+subtema,tema:area,subtema,questoes},indexarOficiais(provas));
  erros.push(...lote.erros);
  const links=new Map();
  function vincular(titulo,ids){
    if(!links.has(titulo))links.set(titulo,new Set());
    for(const q of ids)links.get(titulo).add(q);
  }
  for(const l of lista(resumo.ligacoes))vincular(l.secao,lista(l.questoes));
  let atual="";
  const texto=resumo.texto.split("\n").filter(linha=>{
    if(linha.startsWith("## "))atual=linha.slice(3).trim();
    if(!/^\*{0,2}Questões desta seção\b/iu.test(linha))return true;
    const ids=linha.match(/(?:tep-\d{4}:\d+|sim-[\w-]+)/g)??[];
    if(!ids.length)erros.push(atual+": linha de questões sem chaves");
    for(const q of ids){
      if(q.startsWith("tep-"))vincular(atual,[q]);
      else if(destinos.get(q)?.secao!==atual)erros.push(atual+": simulado ausente ou em outra seção: "+q);
    }
    return false;
  }).join("\n");
  for(const d of destinos.values())if(d.secao)vincular(d.secao,[d.id]);
  const ligacoes=[...links].map(([secao,ids])=>({secao,questoes:[...ids]}));
  const origem={...resumo,versao:"compacto",texto,ligacoes};
  const disponiveis=new Set([...acervo.questoes].filter(q=>!q.startsWith(sid+":")));
  for(const q of Object.keys(lote.temas??{}))disponiveis.add(q);
  const r=publicarResumo(id,origem,{questoes:disponiveis,areas:new Set([...biblioteca.map(l=>l.area),...Object.values(acervo.classes).map(c=>c.tema)])});
  erros.push(...r.erros,...r.avisos);
  if(r.item)erros.push(...conferirSecoes({...origem,texto:r.item.texto},disponiveis));
  const baralho={area,subtema,cartoes:lista(cartoes).map(c=>{
    const t=secoes.get(c.resumo);
    if(c.resumo!==undefined&&!t)erros.push(c.id+": seção inexistente: "+c.resumo);
    return {...c,resumo:t?id+"#"+slug(t):undefined,questoes:lista(c.questoes).map(q=>chave(q).replace(/:(\d+)$/,"-$1"))};
  })};
  const caminho=caminhoDoBaralho(area??"",subtema);
  const todos=[...arquivos.filter(a=>a.caminho!==caminho),{caminho,baralho}];
  const livros=r.item?juntar(biblioteca,[r.item]):biblioteca;
  const cards=conferirBaralhos(todos,{...acervo,biblioteca:livros,questoes:disponiveis});
  erros.push(...cards.erros);
  return {erros:[...new Set(erros)],lote,biblioteca:livros,baralho,caminho,indice:cards.indice};
}
