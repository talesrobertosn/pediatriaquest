// Regras dos baralhos de flashcards (sem ler nem gravar arquivo: quem faz isso é o publicar.mjs).
// Um baralho por subtema: public/flashcards/<area>/<subtema>.json, com os nomes de área e subtema de provas/temas.json.
// O resumo de uma doença só também pode ter baralho próprio: a área e o título do resumo.

const texto = (v) => (typeof v === "string" ? v.trim() : "");
export const slug = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const caminhoDoBaralho = (area, subtema) => slug(area) + "/" + slug(subtema);

/** O mesmo formato que o site aceita ao guardar o progresso (src/flashcards/progresso.ts). */
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)+$/;
const ARQUIVO = /^figuras\/[\w-][\w./-]*\.(?:jpe?g|png|webp)$/i;
const FIGURA = /!\[([^\]]*)\]\(([^)]+)\)/g;
const HTML = /<\/?[a-z][^>]*>/i;
const CAMPOS_BARALHO = ["area", "subtema", "cartoes"];
const CAMPOS_CARTAO = ["id", "frente", "verso", "fonte", "questoes", "figura", "resumo"];
const CAMPOS_FONTE = ["livro", "edicao", "capitulo", "pagina"];
const CAMPOS_FIGURA = ["arquivo", "legenda", "lado"];
const estranhos = (o, campos) => Object.keys(o).filter((k) => !campos.includes(k));
const objeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Confere os baralhos.
 * @param {{caminho:string, baralho:any}[]} arquivos caminho sem ".json", a partir de public/flashcards
 * @param {{classes:Record<string,{tema:string,subtema:string}>, questoes:Set<string>, temFigura:(arquivo:string)=>boolean}} acervo
 *   classes: provas/temas.json; questoes: ids no formato "tep-2017:31"
 * @returns {{erros:string[], indice:{versao:1, baralhos:object[]}}}
 */
export function conferirBaralhos(arquivos, { classes, questoes, temFigura, biblioteca = [] }) {
  const secoes = new Set();
  for (const livro of biblioteca) {
    for (const [, titulo] of livro.texto.matchAll(/^#{2,3} (.+)$/gm)) {
      for (const tema of [livro.id, livro.titulo, ...(livro.subtemas ?? [])])
        secoes.add(slug(tema) + "#" + slug(titulo));
    }
  }
  const erros = [], baralhos = [], donos = new Map();
  const cobrados = new Map(), conhecidos = new Set();
  for (const [id, { tema, subtema }] of Object.entries(classes)) {
    const chave = tema + "\n" + subtema;
    conhecidos.add(chave);
    if (id.startsWith("tep-")) cobrados.set(chave, (cobrados.get(chave) ?? 0) + 1);
  }
  for (const { area, titulo, questoes: ligadas = [] } of biblioteca) {
    const chave = area + "\n" + titulo;
    if (!area || conhecidos.has(chave)) continue;
    conhecidos.add(chave);
    cobrados.set(chave, ligadas.filter((q) => q.startsWith("tep-")).length);
  }
  for (const { caminho, baralho } of arquivos) {
    const recusar = (motivo) => erros.push(caminho + ": " + motivo);
    if (!objeto(baralho)) { recusar("o arquivo não é um baralho"); continue; }
    const { area, subtema, cartoes } = baralho;
    if (estranhos(baralho, CAMPOS_BARALHO).length) recusar("campo desconhecido: " + estranhos(baralho, CAMPOS_BARALHO).join(", "));
    if (!texto(area) || !texto(subtema)) { recusar("falta a área ou o subtema"); continue; }
    if (!conhecidos.has(area + "\n" + subtema)) recusar(`"${area}" com "${subtema}" não existe em provas/temas.json nem é resumo da biblioteca`);
    if (caminho !== caminhoDoBaralho(area, subtema)) recusar("o arquivo deveria se chamar " + caminhoDoBaralho(area, subtema) + ".json");
    if (!Array.isArray(cartoes) || !cartoes.length) { recusar("sem cartões"); continue; }
    cartoes.forEach((c, i) => {
      const nome = objeto(c) && texto(c.id) ? c.id : "cartão " + (i + 1);
      const ruim = (motivo) => recusar(nome + ": " + motivo);
      if (!objeto(c)) { ruim("não é um cartão"); return; }
      if (typeof c.id !== "string" || !ID.test(c.id) || c.id.length > 120) ruim("id inválido (minúsculas, números e pelo menos um hífen)");
      else if (donos.has(c.id)) ruim("id repetido, já usado em " + donos.get(c.id));
      else donos.set(c.id, caminho);
      if (estranhos(c, CAMPOS_CARTAO).length) ruim("campo desconhecido: " + estranhos(c, CAMPOS_CARTAO).join(", "));
      for (const lado of ["frente", "verso"]) {
        if (!texto(c[lado])) ruim("sem " + lado);
        else if (HTML.test(c[lado])) ruim("HTML no texto (" + lado + ")");
      }
      if(c.resumo!==undefined && (typeof c.resumo!=="string" || c.resumo.split("#").length!==2 || !c.resumo.split("#").every(texto)))
        ruim("resumo deve indicar subtema#secao");
      const f = c.fonte;
      if (!objeto(f)) ruim("sem fonte");
      else {
        for (const campo of ["livro", "capitulo", "pagina"])
          if (!texto(typeof f[campo] === "number" ? String(f[campo]) : f[campo])) ruim("fonte sem " + { livro: "livro", capitulo: "capítulo", pagina: "página" }[campo]);
        if (estranhos(f, CAMPOS_FONTE).length) ruim("campo desconhecido na fonte: " + estranhos(f, CAMPOS_FONTE).join(", "));
      }
      if (c.resumo !== undefined && !secoes.has(texto(c.resumo).split("#").map(slug).join("#")))
        ruim("seção do resumo inexistente: " + c.resumo);
      if (c.questoes !== undefined && !Array.isArray(c.questoes)) ruim("questoes deve ser uma lista");
      else if (!c.questoes?.length) {
        if (!texto(c.resumo)) ruim("sem questão de origem ou seção de resumo");
      }
      else for (const q of c.questoes)
        if (typeof q !== "string" || !/-\d+$/.test(q) || !questoes.has(q.replace(/-(\d+)$/, ":$1"))) ruim("questão de origem não existe: " + q);
      const figuras = ["frente", "verso"].flatMap((lado) => [...texto(c[lado]).matchAll(FIGURA)].map((m) => ({ legenda: m[1], arquivo: m[2] })));
      if (c.figura !== undefined) {
        if (!objeto(c.figura)) ruim("figura fora do formato");
        else {
          figuras.push(c.figura);
          if (estranhos(c.figura, CAMPOS_FIGURA).length) ruim("campo desconhecido na figura: " + estranhos(c.figura, CAMPOS_FIGURA).join(", "));
          if (c.figura.lado !== undefined && !["frente", "verso"].includes(c.figura.lado)) ruim("o lado da figura é frente ou verso");
        }
      }
      for (const { legenda, arquivo } of figuras) {
        if (!texto(legenda).startsWith("Fonte:")) ruim("legenda da figura não começa por Fonte:");
        if (typeof arquivo !== "string" || !ARQUIVO.test(arquivo) || arquivo.includes("..") || !temFigura(arquivo)) ruim("figura inexistente: " + arquivo);
      }
    });
    baralhos.push({ area, subtema, caminho, cobrado: cobrados.get(area + "\n" + subtema) ?? 0, ids: cartoes.filter(objeto).map((c) => c.id) });
  }
  baralhos.sort((a, b) => (a.caminho < b.caminho ? -1 : 1));
  return { erros, indice: { versao: 1, baralhos } };
}

export const serializar = (dados) => JSON.stringify(dados, null, 1) + "\n";
