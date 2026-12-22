// Regras da publicação dos resumos (sem ler nem gravar arquivo: quem faz isso é o publicar.mjs).
// Origem: conteudo-ped/claude/resumos/<id>.json (formato em METODO-RESUMOS.md, seção 9).
// Saída: o item de mesmo id em public/biblioteca-tep.json, só com o que o aluno vê.

import { radar, vinculos } from "./blocos.mjs";
import { existeFigura } from "../figuras.mjs";

/** Campos que vão para o site, nesta ordem. `pendencias` e `questoesNaoCobertas` são internos e nunca saem daqui. */
export const CAMPOS_PUBLICOS = ["id", "titulo", "area", "subtemas", "texto", "questoes", "ligacoes", "referencias", "geradoEm", "conferido", "versao", "aprofundamento"];
export const CAMPOS_INTERNOS = ["pendencias", "questoesNaoCobertas"];
const CAMPOS_DA_REFERENCIA = ["livro", "edicao", "capitulo", "pagina"];
/** Um resumo no padrão novo nunca tem menos que isto (os antigos tinham 4 mil caracteres). */
export const TAMANHO_MINIMO = 20000;
const ID_QUESTAO = /^[a-z0-9-]+:\d+$/;

const texto = (v) => (typeof v === "string" ? v.trim() : "");
const lista = (v) => (Array.isArray(v) ? v : []);

function limparReferencias(origem) {
  return lista(origem).map((r) => {
    if (typeof r === "string") return r.trim();
    if (!r || typeof r !== "object" || !texto(r.livro)) return "";
    const limpa = {};
    for (const campo of CAMPOS_DA_REFERENCIA) {
      const valor = typeof r[campo] === "number" ? String(r[campo]) : texto(r[campo]);
      if (valor) limpa[campo] = valor;
    }
    return limpa;
  }).filter(Boolean);
}

/**
 * Converte um resumo da origem no item publicado.
 * @param {string} id nome do arquivo sem ".json"
 * @param {any} origem conteúdo de conteudo-ped/claude/resumos/<id>.json
 * @param {{areas?: Set<string>, questoes?: Set<string>}} [acervo] áreas aceitas e ids de questão que existem no site
 * @returns {{item: Record<string, any>|null, erros: string[], avisos: string[]}} com erro, o resumo não é publicado
 */
export function publicarResumo(id, origem, acervo = {}) {
  const erros = [], avisos = [];
  const recusar = (motivo) => { erros.push(id + ": " + motivo); return { item: null, erros, avisos }; };
  if (!origem || typeof origem !== "object" || Array.isArray(origem)) return recusar("o arquivo não é um resumo");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) return recusar("id fora do formato (minúsculas, números e hífen)");
  if (origem.id !== id) return recusar("o id de dentro (" + origem.id + ") não é o nome do arquivo");
  const titulo = texto(origem.titulo), area = texto(origem.area);
  const compacto=origem.versao==="compacto";
  const minimo=compacto?8000:TAMANHO_MINIMO;
  let corpo=texto(origem.texto).replace(/\r/g, "");
  if(compacto){
    let numero=0;
    corpo=corpo.replace(/^!\[([^\]\n]+)\]\(figuras\/([^\s)]+)\)[ \t]*$/gm,
      (_,legenda,arquivo)=>"!figura "+(++numero)+" imagem="+arquivo+"\n"+legenda+"\n!fim");
  }
  if (!titulo || !area) return recusar("falta título ou área");
  if (acervo.areas && !acervo.areas.has(area)) return recusar("área desconhecida: " + area);
  if (corpo.length < minimo) return recusar("texto curto demais (" + corpo.length + " caracteres; o mínimo é " + minimo + ")");
  if (!/^# \S/.test(corpo) || !/^## \S/m.test(corpo)) return recusar("o texto precisa começar com \"# Título\" e ter seções \"## \"");
  if (/<\/?[a-z][^>]*>|!\[|\]\(http/i.test(corpo)) return recusar("o texto tem HTML, imagem ou link, que o leitor não mostra");
  const referencias = limparReferencias(origem.referencias);
  if (!referencias.length) return recusar("sem referências de livro");

  const existe = (q) => typeof q === "string" && ID_QUESTAO.test(q) && (!acervo.questoes || acervo.questoes.has(q));
  const fora = new Set();
  const filtrar = (ids) => [...new Set(lista(ids))].filter((q) => existe(q) || (fora.add(String(q)), false));
  for (const linha of corpo.match(/^!figura .*$/gm)??[]) {
    const arquivo = linha.match(/imagem=(\S+)/)?.[1];
    if (!existeFigura(arquivo)) return recusar("figura ausente ou inválida: "+arquivo);
  }
  const derivadas = vinculos(corpo);
  const questoes = filtrar([...lista(origem.questoes), ...derivadas.flatMap(l=>l.questoes)]);
  const ligacoes = lista(origem.ligacoes)
    .map((l) => ({ secao: texto(l?.secao), questoes: filtrar(l?.questoes) }))
    .filter((l) => l.secao && l.questoes.length);
  for (const l of derivadas) {
    const ids = filtrar(l.questoes);
    if (!ids.length) continue;
    const anterior = ligacoes.find(a=>a.secao===l.secao);
    if (anterior) anterior.questoes = [...new Set([...anterior.questoes,...ids])];
    else ligacoes.push({secao:l.secao,questoes:ids});
  }
  for(const l of ligacoes)for(const q of l.questoes)if(!questoes.includes(q))questoes.push(q);
  if (fora.size) avisos.push(id + ": questões citadas que não existem no site (ficaram fora das ligações): " + [...fora].join(", "));
  const secoes = new Set([...corpo.matchAll(/^#{2,3} (.+)$/gm)].map((m) => m[1].replace(radar,"").replace(/\*\*|==/g, "").trim()));
  const semSecao = ligacoes.filter((l) => !secoes.has(l.secao)).map((l) => l.secao);
  if (semSecao.length) avisos.push(id + ": ligações para seções que não estão no texto: " + semSecao.join(" | "));

  const limpo = {
    ...(compacto?{versao:"compacto"}:{}),
    id, titulo, area, subtemas: lista(origem.subtemas).map(texto).filter(Boolean), texto: corpo, questoes, ligacoes, referencias,
    conferido: origem.conferido === true,
  };
  if (texto(origem.geradoEm)) limpo.geradoEm = texto(origem.geradoEm);
  // A ordem dos campos é fixa para o arquivo publicado não mudar à toa entre uma publicação e outra.
  return { item: Object.fromEntries(CAMPOS_PUBLICOS.filter((k) => k in limpo).map((k) => [k, limpo[k]])), erros, avisos };
}

/**
 * Junta os resumos novos à biblioteca: substitui o item de mesmo id no lugar em que estava, acrescenta os que não
 * existiam (em ordem de id) e não toca nos demais.
 */
export function juntar(biblioteca, novos) {
  const porId = new Map(novos.map((n) => [n.id, n]));
  const saida = biblioteca.map(item=>{
    const novo=porId.get(item.id);
    if(!novo)return item;
    if(item.versao==="compacto"&&novo.versao!=="compacto")return {...item,aprofundamento:novo};
    if(novo.versao==="compacto"){
      const longo=item.versao==="compacto"?item.aprofundamento:item;
      if(longo)return {...novo,aprofundamento:longo};
    }
    return novo;
  });
  const tinha = new Set(biblioteca.map((item) => item.id));
  return [...saida, ...novos.filter((n) => !tinha.has(n.id)).sort((a, b) => a.id.localeCompare(b.id))];
}

/** Problemas de uma biblioteca já publicada (usado pelo teste e pelo --conferir). */
export function conferirBiblioteca(biblioteca) {
  const erros = [], vistos = new Set();
  for (const item of biblioteca) {
    const id = item?.id ?? "(sem id)";
    if (vistos.has(id)) erros.push(id + ": id repetido");
    vistos.add(id);
    if (!texto(item?.titulo) || !texto(item?.area) || !texto(item?.texto)) erros.push(id + ": sem título, área ou texto");
    const estranhos = Object.keys(item ?? {}).filter((k) => !CAMPOS_PUBLICOS.includes(k));
    if (estranhos.length) erros.push(id + ": tem campo que não é público: " + estranhos.join(", "));
  }
  return erros;
}

/** Um resumo por linha: a troca de um resumo aparece como uma linha só no histórico do repositório. */
export const serializar = (biblioteca) => "[\n" + biblioteca.map((item) => JSON.stringify(item)).join(",\n") + "\n]\n";
