import {readFileSync,existsSync,mkdirSync,writeFileSync,renameSync,rmSync} from "node:fs";
import {dirname,join} from "node:path";
import {ler,provas} from "../conferir-arquivos.mjs";
import {lerArquivos,INDICE} from "../flashcards/arquivos.mjs";
import {serializar as cards} from "../flashcards/publicacao.mjs";
import {serializar as biblioteca} from "../resumos/publicacao.mjs";
import {serializar} from "../comentarios/publicacao.mjs";
import {converter} from "./converter.mjs";

function executar(args){
  const [id,...flags]=args;
  if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id??"")||flags.some(f=>!["--conferir","--com-aprofundamento","--descartar-antigo"].includes(f)))
    throw Error("Uso: node scripts/pacotes/publicar.mjs <id> [--conferir] [--com-aprofundamento | --descartar-antigo]");
  const pasta=join(process.env.PED_PACOTES??"../conteudo-ped/claude/pacotes",id);
  const obter=nome=>ler(join(pasta,nome+".json"));
  const pacote={id,resumo:obter("resumo-publicavel"),estrutura:existsSync(join(pasta,"resumo.json"))?obter("resumo"):null,
    simulados:obter("simulados"),cartoes:obter("flashcards")};
  const banco=lerArquivos(),bib="public/biblioteca-tep.json";
  const saida=converter(pacote,{...banco,provas:provas(),biblioteca:ler(bib)});
  const erros=[...banco.erros,...saida.erros];
  if(erros.length)throw Error(erros.join("\n"));
  console.log(id+": resumo, "+saida.lote.questoes.length+" questões e "+saida.baralho.cartoes.length+" cartões validados.");
  if(flags.includes("--conferir"))return;
  if(!flags.some(f=>f!=="--conferir"))throw Error("Nada gravado. Use --com-aprofundamento para guardar o texto anterior ou --descartar-antigo para retirá-lo.");
  if(flags.includes("--descartar-antigo"))delete saida.biblioteca.find(l=>l.id===id).aprofundamento;
  const dir="public/provas/",l=saida.lote,sid=l.prova.id;
  const catalogo=ler(dir+"catalogo.json"),temas=banco.acervo.classes,indice=ler(dir+"comentarios/indice.json");
  const pos=catalogo.findIndex(p=>p.id===sid);
  catalogo[pos<0?catalogo.length:pos]=l.prova;
  for(const chave of Object.keys(temas))if(chave.startsWith(sid+":"))delete temas[chave];
  Object.assign(temas,l.temas);
  indice[sid]=l.prova.total;
  const arquivos=[
    [dir+sid+".json",serializar(l.questoes)],
    [dir+"comentarios/"+sid+".json",serializar(l.comentarios)],
    [dir+"catalogo.json",JSON.stringify(catalogo)],
    [dir+"temas.json",JSON.stringify(temas)+"\n"],
    [dir+"comentarios/indice.json",serializar(Object.fromEntries(Object.entries(indice).sort(([a],[b])=>a.localeCompare(b))))],
    ["public/flashcards/"+saida.caminho+".json",cards(saida.baralho)],
    [INDICE,cards(saida.indice)],[bib,biblioteca(saida.biblioteca)]
  ];
  const pendentes=[];
  try{
    for(const [nome,conteudo] of arquivos){
      if(existsSync(nome)&&readFileSync(nome,"utf8")===conteudo)continue;
      mkdirSync(dirname(nome),{recursive:true});
      const temporario=nome+"."+process.pid+".tmp";
      writeFileSync(temporario,conteudo,{flag:"wx"});
      pendentes.push([temporario,nome]);
    }
    for(const [tmp,nome] of pendentes)renameSync(tmp,nome);
  }finally{for(const [tmp] of pendentes)rmSync(tmp,{force:true})}
  console.log(pendentes.length+" arquivos atualizados.");
}
try{executar(process.argv.slice(2))}catch(e){console.error(e.message);process.exitCode=1}
