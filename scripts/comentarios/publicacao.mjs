// Regras da publicação dos comentários (sem ler nem gravar arquivo: quem faz isso é o publicar.mjs).
// Origem: conteudo-ped/claude/comentarios/tep-<ano>.json, objeto por chave "<ano>-<numero>".
// Saída: public/provas/comentarios/<id da prova>.json, objeto por número da questão, só com o que o aluno vê.

/** Campos que vão para o site. `pendencias` e `paginasLidas` são internos e nunca saem daqui. */
export const CAMPOS_PUBLICOS = ["provavel", "discursiva", "respostaModelo", "itens", "alerta", "conceito", "correta", "incorretas", "referencias", "geradoEm", "conferido"];
export const CAMPOS_INTERNOS = ["pendencias", "paginasLidas"];
const CAMPOS_DA_REFERENCIA = ["livro", "edicao", "capitulo", "pagina", "url"]; // url: endereço oficial da norma lida fora dos livros

/** Figuras citadas no texto ("![Fonte: ...](figuras/...)"): o publicar.mjs confere se o arquivo existe em public/. */
const FIGURA = /!\[([^\]]*)\]\(([^)]+)\)/g;
export function figurasDoComentario(c) {
  const partes = [c.conceito, c.correta, c.respostaModelo, ...(Array.isArray(c.itens) ? c.itens.flatMap(i => [i?.pergunta, i?.resposta]) : []), ...Object.values(c.incorretas ?? {})].filter((t) => typeof t === "string");
  return partes.flatMap((t) => [...t.matchAll(FIGURA)].map((m) => ({ legenda: m[1].trim(), arquivo: m[2].trim() })));
}

const texto = (v) => (typeof v === "string" ? v.trim() : "");
export const letrasDaQuestao = (q) => (q.letras ?? "ABCDEFGHIJKLMNOPQRSTUVWXYZ").slice(0, q.alternativas?.length ?? q.letras?.length ?? 0);

function problema(id, q, c) {
  if (!texto(c.conceito)) return "falta conceito";
  if (id.startsWith("discursiva-")) {
    if (c.discursiva !== true || !texto(c.respostaModelo) || !Array.isArray(c.itens) || !c.itens.length ||
        c.itens.some(i => !texto(i?.pergunta) || !texto(i?.resposta))) return "discursiva sem modelo ou com itens incompletos";
    if ("provavel" in c || "incorretas" in c || "correta" in c) return "discursiva com campos de objetiva";
  } else {
    if ("discursiva" in c || "itens" in c || "respostaModelo" in c || !texto(c.correta)) return "formato de objetiva inválido";
    if ("provavel" in c && (q.gabarito || !/^tep-202[134]$/.test(id) || typeof c.provavel !== "string" ||
        !/^[A-Z]$/.test(c.provavel) || !letrasDaQuestao(q).includes(c.provavel))) return "resposta provável inválida ou com gabarito oficial";
  }
}

function limparReferencias(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.map((r) => {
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
 * Converte os comentários de uma prova.
 * @param {string} idProva id da prova no catálogo (ex.: "tep-2019")
 * @param {Record<string, any>} origem conteúdo de conteudo-ped/claude/comentarios/tep-<ano>.json
 * @param {Array<{numero:number, alternativas?:string[], letras?:string, gabarito?:string|null}>} questoes public/provas/<idProva>.json
 * @returns {{saida: Record<string, any>, erros: string[]}} comentário com erro não é publicado
 */
export function publicarProva(idProva, origem, questoes) {
  const ano = idProva.replace(/^(?:tep|discursiva)-/, "");
  const porNumero = new Map(questoes.map((q) => [q.numero, q]));
  const saida = {}, erros = [];
  const chaves = Object.keys(origem).sort((a, b) => Number(a.split("-").at(-1)) - Number(b.split("-").at(-1)));
  for (const chave of chaves) {
    const numero = Number(new RegExp("^" + ano + "-(\\d+)$").exec(chave)?.[1]);
    const c = origem[chave];
    const recusar = (motivo) => erros.push(idProva + " " + chave + ": " + motivo);
    if (!numero) { recusar("chave fora do formato " + ano + "-<numero>"); continue; }
    const q = porNumero.get(numero);
    if (!q) { recusar("a prova não tem a questão " + numero); continue; }
    if (!c || typeof c !== "object") { recusar("comentário vazio"); continue; }
    const motivo = problema(idProva, q, c);
    if (motivo) { recusar(motivo); continue; }
    const figuraRuim = figurasDoComentario(c).find((f) => !/^figuras\/[\w./-]+\.(jpe?g|png|webp)$/.test(f.arquivo) || !f.legenda.startsWith("Fonte:"));
    if (figuraRuim) { recusar("figura fora de figuras/ ou com legenda que não começa por Fonte: " + figuraRuim.arquivo); continue; }
    const letras = letrasDaQuestao(q);
    const incorretas = {};
    let letraRuim = "";
    for (const [letra, analise] of Object.entries(c.incorretas ?? {})) {
      if (!letras.includes(letra) || letra === (q.gabarito || c.provavel)) letraRuim ||= letra;
      else if (texto(analise)) incorretas[letra] = texto(analise);
    }
    if (letraRuim) { recusar("análise de alternativa que não existe ou que é o gabarito: " + letraRuim); continue; }
    const limpo = { conceito: texto(c.conceito), correta: texto(c.correta), incorretas, referencias: limparReferencias(c.referencias), conferido: c.conferido === true };
    if (c.provavel) limpo.provavel = c.provavel;
    if (c.discursiva) {
      delete limpo.correta;
      delete limpo.incorretas;
      limpo.discursiva = true;
      limpo.respostaModelo = texto(c.respostaModelo);
      limpo.itens = c.itens.map(i => ({ pergunta: texto(i.pergunta), resposta: texto(i.resposta) }));
    }
    if (texto(c.alerta)) limpo.alerta = texto(c.alerta);
    if (texto(c.geradoEm)) limpo.geradoEm = texto(c.geradoEm);
    // A ordem dos campos é fixa para o arquivo publicado não mudar à toa entre uma publicação e outra.
    saida[numero] = Object.fromEntries(CAMPOS_PUBLICOS.filter((k) => k in limpo).map((k) => [k, limpo[k]]));
  }
  return { saida, erros };
}

/** Problemas de um arquivo já publicado (usado pelo teste e pelo --conferir). */
export function conferirPublicado(idProva, publicado, questoes) {
  const porNumero = new Map(questoes.map((q) => [String(q.numero), q]));
  const erros = [];
  for (const [numero, c] of Object.entries(publicado)) {
    const q = porNumero.get(numero);
    if (!q) { erros.push(idProva + ":" + numero + " não existe na prova"); continue; }
    const estranhos = Object.keys(c).filter((k) => !CAMPOS_PUBLICOS.includes(k));
    if (estranhos.length) erros.push(idProva + ":" + numero + " tem campo que não é público: " + estranhos.join(", "));
    const motivo = problema(idProva, q, c);
    if (motivo) erros.push(idProva + ":" + numero + " " + motivo);
    if (typeof c.conferido !== "boolean") erros.push(idProva + ":" + numero + " sem o campo conferido");
    const letras = letrasDaQuestao(q);
    for (const letra of Object.keys(c.incorretas ?? {}))
      if (!letras.includes(letra) || letra === (q.gabarito || c.provavel)) erros.push(idProva + ":" + numero + " analisa a letra " + letra + ", que não é uma alternativa errada");
  }
  return erros;
}

export const serializar = (dados) => JSON.stringify(dados, null, 1) + "\n";
