// Após npm run build, execute node --import tsx scripts/conferir-residencias.mjs.
// Compara a importação com os dois índices de Treinar e os lotes servidos ao leitor.
// Só emite contagens e identificadores técnicos, inclusive em caso de divergência.
import {existsSync,readdirSync} from "node:fs";
import {isDeepStrictEqual} from "node:util";
import {ler} from "./conferir-arquivos.mjs";
import {categoria} from "../src/treino/categorias.ts";
import {resumoDaQuestao} from "../src/biblioteca/resumoDaQuestao.ts";

const pasta="dist/leituras/";
const arquivos=readdirSync(pasta);
const {livros}=ler(pasta+arquivos.find(nome=>nome.startsWith("indice-")));
const origem="public/provas/comentarios/";
const indice=ler(origem+"indice.json");
const banco=ler("dist/treino.json"),leve=ler("dist/provas/indicadores.json");
// O índice versionado tem o mesmo prefixo dos lotes.
const nome=arquivos.find(n=>n.startsWith("comentarios-")&&ler(pasta+n).lotes);
if(!nome)throw Error("Índice de comentários ausente");
const {tamanho,lotes}=ler(pasta+nome);
const totais={};
function exigir(ok,id,motivo){
  if(!ok)throw Error(id+" · "+motivo);
}
for(const prova of ler("public/provas/catalogo.json")){
  const grupo=categoria(prova);
  if(grupo!=="r1"&&grupo!=="r4")continue;
  const {id}=prova;
  const total=totais[grupo]??={itens:0,comentados:0,referencias:0,tabelas:0,resumos:0};
  const caminho=origem+id+".json";
  const dados=existsSync(caminho)?ler(caminho):{};
  const numeros=new Set(ler("public/provas/"+id+".json").map(q=>q.numero));
  exigir(numeros.size===prova.total,id,"total do catálogo");
  exigir(Object.keys(dados).length===(indice[id]??0),id,"total do índice");
  const publicados={};
  for(const [grupoLote,arquivo] of Object.entries(lotes[id]??{})){
    for(const [numero,c] of Object.entries(ler(pasta+arquivo))){
      exigir(numeros.has(+numero)&&Math.floor((numero-1)/tamanho)===+grupoLote,id+":"+numero,"lote incorreto");
      publicados[numero]=c;
    }
  }
  exigir(isDeepStrictEqual(dados,publicados),id,"lotes diferentes da importação");
  for(const base of [banco,leve]){
    const itens=base.itens[base.provas.findIndex(p=>p.id===id)];
    exigir(itens?.length===numeros.size&&new Set(itens.map(q=>q.numero)).size===numeros.size,id,"índice de Treinar");
    for(const q of itens){
      const chave=id+":"+q.numero;
      exigir(numeros.has(q.numero)&&!!q.comentada===!!dados[q.numero],chave,"indicador de comentário");
      if(base===leve){
        exigir(leve.classes[q.classe]?.[2]===banco.temas[chave]?.subtema,chave,"subtema divergente");
      }
    }
  }
  total.itens+=numeros.size;
  for(const [numero,c] of Object.entries(publicados)){
    const chave=id+":"+numero;
    const subtema=banco.temas[chave]?.subtema;
    exigir(subtema,chave,"sem classificação");
    total.comentados++;
    if(c.referencias?.length)total.referencias++;
    if(/^[ \t]*\|.*\|[ \t]*$/m.test(c.conceito))total.tabelas++;
    const livro=resumoDaQuestao(livros,{id:chave,subtema});
    if(livro){
      exigir(existsSync(pasta+livro.arquivo),chave,"arquivo de resumo ausente");
      total.resumos++;
    }
  }
}
console.table(totais);
