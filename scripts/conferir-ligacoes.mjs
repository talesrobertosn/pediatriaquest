// Somente leitura. Execute na raiz com node scripts/conferir-ligacoes.mjs.
import {existsSync, readdirSync} from "node:fs";
import {join, resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {ler, provas} from "./conferir-arquivos.mjs";
import {slug} from "./flashcards/publicacao.mjs";
import {caminhoFigura, radar} from "./resumos/blocos.mjs";

function arquivos(pasta, filtro) {
  return readdirSync(pasta, {recursive:true, withFileTypes:true})
    .filter(a=>a.isFile() && filtro.test(a.name))
    .map(a=>join(a.parentPath,a.name).replaceAll("\\","/")).sort();
}

export function carregar(pasta=process.env.PED_PACOTES) {
  const json = dir=>arquivos(dir,/\.json$/).filter(a=>!a.endsWith("/indice.json")).map(a=>[a,ler(a)]);
  // O publicador troca o id de autoria por caderno:número. Em CI só há os ids publicados.
  const pacotes=[];
  if(pasta) for(const nome of readdirSync(pasta).sort()){
    const arquivo=join(pasta,nome,"simulados.json");
    if(existsSync(arquivo)) pacotes.push([nome,ler(arquivo)]);
  }
  return {exantemas:ler("public/exantemas/doencas.json"),catalogo:provas(), biblioteca:ler("public/biblioteca-tep.json"), pacotes,
    baralhos:json("public/flashcards"), comentarios:json("public/provas/comentarios"),
    figuras:arquivos("public/figuras",/\.(?:jpe?g|png|webp|gif|svg|avif)$/i).map(a=>a.slice("public/".length))};
}

export function conferirTexto(texto, erro, questao, figura) {
  const secoes=[];
  let aberto;
  for(const [i,linha] of texto.replace(/\r/g,"").split("\n").entries()){
    const marcar=motivo=>erro("linha "+(i+1)+": "+motivo);
    const titulo=/^#{2,3} (.+)$/.exec(linha);
    if(titulo && !aberto) secoes.push(slug(titulo[1].replace(radar,"")));
    const resto=titulo ? linha.replace(radar,"") : linha;
    if(/\{radar\b|^\s*#{4,}|^\s*#{2,3}(?![# ])|`|~~|__|<\/?[a-z]+(?:\s[^>]*)?>|(?<!!)\[[^\]]+\]\([^)]+\)/i.test(resto)
      || (i>0 && /^# /.test(linha))) marcar("marcação não reconhecida");
    const semMarcas=linha.replace(/\[\[[^\[\]]+\]\]|==(?:[^=]|=(?!=))+==/g,"");
    if(/\[\[|\]\]|==/.test(semMarcas) || (semMarcas.match(/\*\*/g)??[]).length%2)
      marcar("marcação em linha incompleta");

    if(/^!fim\s*$/.test(linha)){
      if(!aberto) marcar("!fim sem abertura");
      aberto=undefined;
    } else if(/^!(figura|tabela|questoes) /.test(linha)){
      if(aberto) marcar("bloco dentro de "+aberto);
      aberto=linha.split(" ")[0];
      if(aberto==="!tabela" && !linha.slice(8).trim()) marcar("!tabela sem título");
      if(aberto==="!figura"){
        const arquivo=/^!figura\s+\S+\s+imagem=(\S+)\s*$/.exec(linha)?.[1];
        if(!caminhoFigura(arquivo)) marcar("!figura inválida");
        else figura("figuras/"+arquivo);
      }
      if(aberto==="!questoes"){
        const vistos=new Set();
        for(const campo of linha.trim().split(/\s+/).slice(1)){
          const m=/^(central|relacionadas|treino)=([a-z0-9-]+:\d+(?:[,;][a-z0-9-]+:\d+)*)$/.exec(campo);
          if(!m || vistos.has(m[1])) marcar("campo inválido em !questoes: "+campo);
          else {
            vistos.add(m[1]);
            for(const id of m[2].split(/[,;]/)) questao(id);
          }
        }
        if(!vistos.size) marcar("!questoes sem grupo válido");
      }
    } else {
      if(/^\s*!/.test(linha) && !/^!\[[^\]]+\]\(figuras\/[^()\s]+\)$/.test(linha))
        marcar("diretiva não reconhecida: "+linha.split(/\s/)[0]);
      for(const [id] of linha.matchAll(/\b(?:tep-\d{4}|ped-simulado-[\w-]+):\d+\b/g)) questao(id);
    }
  }
  if(aberto) erro(aberto+" sem !fim");
  return secoes;
}

export function conferir({exantemas=[],catalogo,biblioteca,figuras,comentarios,baralhos,pacotes=[]}){
  const erros=new Set(), disponiveis=new Set(figuras), usadas=new Set();
  const questoes=new Set(), oficiais=new Set(), donos=new Map(), destinos=new Set();
  function registrar(id,origem){
    if(donos.has(id)) erros.add("Id de simulado repetido: "+id+" em "+donos.get(id)+" e "+origem);
    else donos.set(id,origem);
  }
  for(const [nome,itens] of pacotes) for(const q of itens) if(q.id) registrar(q.id,nome);
  donos.clear(); // Não comparar o id de autoria com a própria cópia publicada.
  for(const p of catalogo){
    if(p.tipo==="simulado") registrar(p.id,"catálogo");
    for(const q of p.questoes){
      const id=p.id+":"+q.numero;
      questoes.add(id);
      if(p.tipo!=="simulado") oficiais.add(id);
      else {
        registrar(id,p.id);
        if(q.id && q.id!==id) registrar(q.id,p.id);
      }
    }
  }
  for(const p of catalogo) if(p.tipo==="simulado") for(const q of p.questoes){
    const id=p.id+":"+q.numero;
    if(!Array.isArray(q.baseadaEm)||!q.baseadaEm.length) erros.add(id+": falta Baseada em");
    else for(const chave of q.baseadaEm) if(!oficiais.has(chave))
      erros.add(id+": Baseada em questão oficial inexistente: "+chave);
  }
  function figura(origem,arquivo){
    if(!disponiveis.has(arquivo)) erros.add(origem+": figura inexistente: "+arquivo);
    else usadas.add(arquivo);
  }
  function imagens(origem,valor){
    if(typeof valor==="string"){
      for(const [,arquivo] of valor.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) figura(origem,arquivo);
    } else if(valor && typeof valor==="object"){
      if(valor.arquivo?.startsWith("figuras/")) figura(origem,valor.arquivo);
      for(const campo of Object.values(valor)) imagens(origem,campo);
    }
  }
  for(const d of exantemas){
    const nome="exantemas/"+d.id;
    if(d.resumo&&!biblioteca.some(l=>l.id===d.resumo)) erros.add(nome+": resumo inexistente: "+d.resumo);
    for(const q of d.questoes??[]) if(!questoes.has(q)) erros.add(nome+": questão inexistente: "+q);
    for(const f of d.figuras??[]) figura(nome,"figuras/"+f.arquivo);
  }
  for(const livro of biblioteca){
    for(const r of [livro,livro.aprofundamento].filter(Boolean)){
      const nome=livro.id+(r===livro?"":" (aprofundamento)");
      const erro=m=>erros.add(nome+": "+m);
      const verificar=id=>{if(!questoes.has(id)) erro("questão inexistente: "+id)};
      for(const id of r.questoes??[]) verificar(id);
      for(const l of r.ligacoes??[]) for(const id of l.questoes) verificar(id);
      imagens(nome,r.texto);
      const secoes=conferirTexto(r.texto,erro,verificar,a=>figura(nome,a));
      if(r===livro) for(const tema of [r.id,r.titulo,...r.subtemas??[]])
        for(const s of secoes) destinos.add(slug(tema)+"#"+s);
    }
  }
  for(const [arquivo,baralho] of baralhos) for(const c of baralho.cartoes){
    const nome=arquivo+" ("+c.id+")";
    if(c.resumo!==undefined && !destinos.has(String(c.resumo).split("#").map(slug).join("#")))
      erros.add(nome+": resumo ou seção inexistente: "+c.resumo);
    imagens(nome,c);
  }
  for(const [arquivo,lote] of comentarios) for(const [n,c] of Object.entries(lote)) imagens(arquivo+":"+n,c);
  const avisos=figuras.filter(a=>!usadas.has(a)).map(a=>"Figura sem uso: "+a);
  return {erros:[...erros],avisos};
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const local="../conteudo-ped/claude/pacotes";
  const pasta=process.env.PED_PACOTES ?? (existsSync(local)?local:undefined);
  const dados=carregar(pasta);
  console.log("Pacotes de autoria lidos: "+dados.pacotes.length);
  const {erros,avisos}=conferir(dados);
  for(const aviso of avisos) console.warn(aviso);
  for(const erro of erros) console.error(erro);
  console.log("Ligações internas: "+erros.length+" erro(s), "+avisos.length+" aviso(s).");
  if(erros.length) process.exitCode=1;
}
