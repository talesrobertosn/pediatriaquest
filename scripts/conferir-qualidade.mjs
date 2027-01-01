// Somente leitura. A saída contém códigos, contagens, temas e IDs, sem trechos, URLs ou respostas.
import {existsSync,readdirSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {ler,provas} from "./conferir-arquivos.mjs";
import {conferirTexto} from "./conferir-ligacoes.mjs";
import {conferirCiclo,medirComentario,fontes} from "./conferir-ciclo.mjs";
import {letrasDaQuestao} from "./comentarios/publicacao.mjs";
import {celulasDaLinha} from "./resumos/blocos.mjs";
import {dadosReferencia,enderecoWeb} from "../src/treino/sessao/enderecoReferencia.ts";
import {montar,normal} from "../src/biblioteca/modelo.ts";

const cheio=v=>typeof v==="string"&&v.trim().length>0;
const unicos=lista=>[...new Set(lista)];
const contar=lista=>Object.fromEntries(Object.entries(Object.groupBy(lista,x=>x)).map(([k,v])=>[k,v.length]));
const limpo=t=>t.trim().replace(/\s+/g," ").normalize("NFC");
const arquivoLocal=nome=>/^figuras\/[\w./-]+\.(?:jpe?g|png|webp)$/i.test(nome)&&!nome.includes("..")&&existsSync("public/"+nome);

export function qualidade(catalogo,biblioteca,temas,lotes,existe=arquivoLocal,indice){
  const itens=[],comentarios=new Map(),porId=new Map(),vistos=new Map();
  const livros=montar(biblioteca).map(l=>l.aprofundamento?{...l,aprofundamento:montar([l.aprofundamento])[0]}:l);
  function ficha(id,tipo,assuntos){
    const f={id,tipo,temas:unicos(assuntos),tecnica:[],editorial:[],tabelas:0,figuras:0};
    if(porId.has(id)){porId.get(id).tecnica.push("id repetido");return porId.get(id)}
    porId.set(id,f);
    return f;
  }
  function duplicado(f,chave){
    const anterior=vistos.get(chave);
    if(anterior){
      f.editorial.push("texto integral repetido");
      anterior.editorial.push("texto integral repetido");
      f.repete=anterior.id;
    }else vistos.set(chave,f);
  }
  function examinar(f,campos,refs){
    const textos=campos.filter(cheio);
    if(!Array.isArray(refs)){
      if(refs!=null)f.tecnica.push("bibliografia fora do formato");
      refs=[];
    }
    const dados=fontes(textos.join("\n"),refs);
    Object.assign(f,dados);
    if(!dados.obras)f.editorial.push("sem bibliografia");
    if(!dados.etiquetas)f.editorial.push("sem etiqueta no corpo");
    const chaves=[];
    f.links=0;
    for(const r of refs??[]){
      if(!cheio(typeof r==="string"?r:r?.livro))f.editorial.push("referência sem identificação");
      chaves.push(JSON.stringify(typeof r==="string"?r.trim():[r?.livro,r?.edicao,r?.capitulo,r?.pagina,r?.url]));
      if(!r||typeof r!=="object")continue;
      const {link}=dadosReferencia(r);
      if(r.url&&!enderecoWeb(r.url))f.tecnica.push("endereço de referência inválido");
      if(link){
        if(f.tipo==="resumo")f.tecnica.push("endereço sem link no resumo");
        else f.links++;
      }else if([r.pagina,r.capitulo].some(v=>/(?:^|\s)(?:https?:|www\.)/i.test(String(v)))){
        f.editorial.push("conferir endereço sem link");
      }
    }
    if(chaves.length!==unicos(chaves).length)f.editorial.push("referência repetida");
    if(textos.length)duplicado(f,JSON.stringify(textos.map(limpo)));
    const verificar=id=>{if(!banco.has(id))f.tecnica.push("destino inexistente")};
    const imagem=nome=>{f.figuras++;if(!existe(nome))f.tecnica.push("imagem ausente ou incompatível")};
    for(const texto of textos){
      conferirTexto(texto,erro=>f.tecnica.push(erro.includes("marcação")?"marcação inválida":"bloco inválido"),verificar,imagem);
      let colunas=0,linhas=0;
      const fechar=()=>{
        if(colunas&&linhas<2)f.editorial.push("tabela sem corpo");
        colunas=linhas=0;
      };
      const lista=texto.split(/\r?\n/).map(t=>t.trim());
      for(const [i,t] of lista.entries()){
        if(t.startsWith("!figura ")&&!/^Fonte:/i.test(lista[i+1]??""))f.editorial.push("conferir fonte da figura");
        for(const [,legenda,nome] of t.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)){
          imagem(nome);
          if(!/^Fonte:/i.test(legenda))f.editorial.push("conferir fonte da figura");
          if(!/^!\[[^\]]+\]\([^()\s]+\)$/.test(t))f.tecnica.push("imagem fora de linha própria");
        }
        if(!t.startsWith("|")){fechar();continue}
        if(!t.endsWith("|")||t.length<2){f.tecnica.push("linha de tabela aberta");fechar();continue}
        const n=celulasDaLinha(t).length;
        if(!colunas){colunas=n;f.tabelas++}
        if(n!==colunas)f.tecnica.push("colunas divergentes");
        if(!/^\|[\s:|-]+\|$/.test(t))linhas++;
      }
      fechar();
    }
  }
  const banco=new Set(catalogo.flatMap(p=>p.questoes.map(q=>p.id+":"+q.numero)));
  for(const p of catalogo)for(const q of p.questoes){
    const id=p.id+":"+q.numero,subtema=temas[id]?.subtema||"Sem subtema";
    const tipo=p.tipo,simulada=tipo==="simulado",c=lotes.get(id);
    const f=ficha(id,tipo,[subtema]);
    itens.push({id,simulada,subtema,baseadaEm:q.baseadaEm,ano:p.ano});
    if(!temas[id])f.tecnica.push("sem classificação");
    if(!c){f.editorial.push("sem comentário");continue}
    if(indice&&!Object.hasOwn(indice,p.id))f.tecnica.push("comentário fora do índice");
    const medida=medirComentario(c);
    comentarios.set(id,medida);
    Object.assign(f,medida);
    if(!cheio(c.conceito))f.editorial.push("sem conceito");
    if(tipo==="discursiva"){
      if(!c.discursiva||!cheio(c.respostaModelo)||!c.itens?.length||c.itens.some(i=>!cheio(i?.pergunta)||!cheio(i?.resposta)))
        f.editorial.push("itens ou modelo incompletos");
    }else{
      const letras=letrasDaQuestao(q),chave=q.gabarito||c.provavel;
      if(c.discursiva||!letras||chave&&!letras.includes(chave))f.tecnica.push("formato incompatível");
      if(chave&&!cheio(c.correta))f.editorial.push("sem justificativa principal");
      const faltas=[...letras].filter(l=>l!==chave&&!cheio(c.incorretas?.[l])).length;
      if(faltas){f.faltas=faltas;f.editorial.push("análises de alternativas ausentes")}
      if(Object.keys(c.incorretas??{}).some(l=>l===chave||!letras.includes(l)))f.tecnica.push("análise fora do formato");
    }
    examinar(f,[c.alerta,c.conceito,c.correta,...Object.values(c.incorretas??{}),c.respostaModelo,...(c.itens??[]).map(i=>i.resposta)],c.referencias);
  }
  for(const id of lotes.keys())if(!banco.has(id))ficha(id,"órfão",["Sem subtema"]).tecnica.push("comentário sem item");
  for(const l of livros.flatMap(l=>l.aprofundamento?[l,l.aprofundamento]:[l])){
    const f=ficha(l.id+(l.versao==="compacto"?":compacto":":integral"),"resumo",l.subtemas?.length?l.subtemas:[l.titulo]);
    Object.assign(f,{minutos:l.minutos,palavras:l.palavras,secoes:l.secoes.length});
    if(!l.secoes.length)f.editorial.push("sem seção");
    if(unicos(l.secoes.map(s=>normal(s.titulo))).length!==l.secoes.length)f.editorial.push("seções homônimas");
    examinar(f,[l.texto],l.referencias);
  }
  const ciclo=conferirCiclo(itens,comentarios,livros);
  const revisao=new Set(["sem resumo","sem seção exata","citação sem seção","par sem seção comum","simulada sem origem"]);
  for(const {tipo,id} of ciclo.pendencias){
    if(/sem (etiqueta|bibliografia)/.test(tipo))continue;
    porId.get(id)?.[revisao.has(tipo)?"editorial":"tecnica"].push(tipo);
  }
  const registros=[...porId.values()];
  for(const f of registros)for(const k of ["tecnica","editorial"])f[k]=unicos(f[k]);
  function resumo(lista){
    return {itens:lista.length,links:lista.reduce((s,x)=>s+(x.links??0),0),tipos:contar(lista.map(f=>f.tipo)),tabelas:lista.reduce((s,x)=>s+x.tabelas,0),
      figuras:lista.reduce((s,x)=>s+x.figuras,0),extensao:contar(lista.flatMap(f=>f.faixa?[f.faixa]:[])),
      tecnica:contar(lista.flatMap(f=>f.tecnica)),editorial:contar(lista.flatMap(f=>f.editorial))};
  }
  const grupos=new Map();
  for(const f of registros)for(const tema of f.temas){
    if(!grupos.has(tema))grupos.set(tema,[]);
    grupos.get(tema).push(f);
  }
  const porTema=[...grupos].map(([tema,lista])=>({tema,...resumo(lista)})).sort((a,b)=>b.itens-a.itens);
  return {totais:resumo(registros),pares:ciclo.porSituacao,porTema,registros};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const pasta="public/provas/comentarios/",lotes=new Map();
  for(const nome of readdirSync(pasta).filter(n=>n.endsWith(".json")&&n!=="indice.json")){
    for(const [n,c] of Object.entries(ler(pasta+nome)))lotes.set(nome.slice(0,-5)+":"+n,c);
  }
  const r=qualidade(provas(),ler("public/biblioteca-tep.json"),ler("public/provas/temas.json"),lotes,arquivoLocal,ler(pasta+"indice.json"));
  console.log(JSON.stringify(process.argv.includes("--json")?r:r.totais));
}
