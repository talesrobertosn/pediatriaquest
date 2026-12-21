// @ts-nocheck
// Arquivo gerado por scripts/juntar-funcoes.mjs: a função inteira num arquivo só, para colar no editor do painel do Supabase.

// supabase/functions/chatgpt/ferramentas.ts
var SITE = "https://ortoquestoes.com.br";
var MAX_POR_PEDIDO = 5;
var normalizar = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
var linkQuestao = (id) => `${SITE}/#/questao/${encodeURIComponent(id)}`;
var urlImagem = (arquivo) => /^https?:\/\//.test(arquivo) ? arquivo : `${SITE}/imagens/${arquivo}`;
function disponivel(q, edicoes) {
  const e = edicoes.get(q.id);
  if (q.dup || e?.oculta || e?.apagada) return false;
  return !(e?.anulada ?? q.an === 1);
}
function idDisponivel(indice, edicoes, id) {
  const item = indice.questoes.find((q) => q.id === id);
  return !!item && disponivel(item, edicoes);
}
function provaEfetiva(q, indice, edicoes) {
  const e = edicoes.get(q.id);
  if (e && e.prova !== void 0) return e.prova ?? null;
  return q.p === null ? null : indice.provas[q.p] ?? null;
}
function anoEfetivo(q, edicoes) {
  const e = edicoes.get(q.id);
  return e && e.ano !== void 0 ? e.ano ?? null : q.a;
}
function listarTemas(indice, edicoes, tema) {
  const contagem = /* @__PURE__ */ new Map();
  const assuntos = /* @__PURE__ */ new Map();
  for (const q of indice.questoes) {
    if (!disponivel(q, edicoes)) continue;
    contagem.set(q.t, (contagem.get(q.t) ?? 0) + 1);
    const porTema = assuntos.get(q.t) ?? /* @__PURE__ */ new Map();
    for (const s of q.s) porTema.set(s, (porTema.get(s) ?? 0) + 1);
    assuntos.set(q.t, porTema);
  }
  const alvo = tema ? normalizar(tema) : "";
  return indice.temas.map((t, i) => ({ t, i })).filter(({ i }) => contagem.get(i)).map(({ t, i }) => {
    const base = { tema: t.nome, questoes: contagem.get(i) ?? 0 };
    if (!alvo || !(normalizar(t.nome).includes(alvo) || normalizar(t.slug) === alvo)) return base;
    const lista = [...(assuntos.get(i) ?? /* @__PURE__ */ new Map()).entries()].sort((a, b) => b[1] - a[1]);
    return { ...base, assuntos: lista.map(([s, n]) => ({ assunto: indice.subtemas[s], questoes: n })) };
  });
}
function assuntosComPalavras(indice, edicoes, palavras) {
  if (!palavras.length) return [];
  const especificas = palavras.filter((p) => !GENERICAS.has(p));
  const exigidas = especificas.length ? especificas : palavras;
  const alvo = new Set(indice.subtemas.map((n, i) => [normalizar(n), i]).filter(([n]) => exigidas.every((p) => n.includes(p))).map(([, i]) => i));
  const conta = /* @__PURE__ */ new Map();
  for (const q of indice.questoes) if (disponivel(q, edicoes)) {
    for (const s of q.s) if (alvo.has(s)) conta.set(s, (conta.get(s) ?? 0) + 1);
  }
  return [...conta.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([s, n]) => ({ assunto: indice.subtemas[s], questoes: n }));
}
var NAO_PALAVRAS = /* @__PURE__ */ new Set(["dos", "das", "nos", "nas", "com", "sem", "para", "por", "uma", "tema", "resumo", "sobre"]);
var GENERICAS = /* @__PURE__ */ new Set(["lesao", "lesoes", "fratura", "fraturas", "doenca", "doencas", "sindrome", "tratamento", "cirurgia", "adulto", "crianca", "infantil"]);
function resumoDoTema(capitulos, indice, edicoes, pedido) {
  const pontos = /* @__PURE__ */ new Map();
  const somar = (c, n) => pontos.set(c.id, (pontos.get(c.id) ?? 0) + n);
  let temaDaQuestao;
  if (pedido.questao) {
    const item = indice.questoes.find((q) => q.id === pedido.questao);
    const assuntos = new Set((item?.s ?? []).map((i) => normalizar(indice.subtemas[i] ?? "")));
    if (item) temaDaQuestao = indice.temas[item.t]?.nome;
    for (const c of capitulos) {
      if (c.questoes?.includes(pedido.questao) || c.treino?.includes(pedido.questao)) somar(c, 10);
      if ((c.subtemas ?? []).some((s) => assuntos.has(normalizar(s)))) somar(c, 5);
    }
  }
  const palavras = normalizar(pedido.tema ?? "").split(/\s+/).filter((p) => p.length > 2 && !NAO_PALAVRAS.has(p));
  const especificas = palavras.filter((p) => !GENERICAS.has(p));
  const exigidas = especificas.length ? especificas : palavras;
  if (exigidas.length) {
    for (const c of capitulos) {
      const texto = normalizar([c.titulo, ...c.subtemas ?? [], c.especialidade.replace(/-/g, " ")].join(" "));
      if (!exigidas.every((p) => texto.includes(p))) continue;
      somar(c, 5 + palavras.filter((p) => texto.includes(p)).length);
    }
  }
  const escolhidos = [...pontos.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => capitulos.find((c) => c.id === id));
  const tema = pedido.tema || temaDaQuestao;
  const doBanco = tema ? listarTemas(indice, edicoes, tema).find((t) => "assuntos" in t) : void 0;
  return {
    resumos: escolhidos.map((c) => ({
      titulo: c.titulo,
      livro: [c.livro, c.capitulo].filter(Boolean).join(", "),
      resumo: c.resumo,
      topicos: (c.secoes ?? []).map((s) => s.titulo).filter((t) => !/^(como ler|fechamento)/i.test(t)),
      minutos_de_leitura: c.minutos ?? null,
      link: `${SITE}/#/resumos/${c.id}`
    })),
    o_que_mais_cai: doBanco && "assuntos" in doBanco ? (doBanco.assuntos ?? []).slice(0, 8) : assuntosComPalavras(indice, edicoes, palavras)
  };
}
function escolherQuestoes(indice, edicoes, f, sortear = Math.random) {
  const tema = f.tema ? normalizar(f.tema) : "";
  const assunto = f.assunto ? normalizar(f.assunto) : "";
  const prova = f.prova ? normalizar(f.prova) : "";
  const temasOk = new Set(indice.temas.map((t, i) => ({ t, i })).filter(({ t }) => !tema || normalizar(t.nome).includes(tema) || normalizar(t.slug) === tema).map(({ i }) => i));
  const assuntosOk = new Set(indice.subtemas.map((s, i) => ({ s, i })).filter(({ s }) => !assunto || normalizar(s).includes(assunto)).map(({ i }) => i));
  const assuntoComoTema = assunto && assuntosOk.size === 0 ? new Set(indice.temas.map((t, i) => ({ t, i })).filter(({ t }) => normalizar(t.nome).includes(assunto)).map(({ i }) => i)) : null;
  const candidatas = indice.questoes.filter((q) => disponivel(q, edicoes) && temasOk.has(q.t) && (!assunto || (assuntoComoTema ? assuntoComoTema.has(q.t) : q.s.some((s) => assuntosOk.has(s)))) && (!prova || normalizar(provaEfetiva(q, indice, edicoes) ?? "").includes(prova)) && (!f.ano || anoEfetivo(q, edicoes) === f.ano));
  const n = Math.max(1, Math.min(MAX_POR_PEDIDO, Math.floor(f.quantidade ?? 1)));
  const copia = [...candidatas];
  const escolhidas = [];
  while (escolhidas.length < n && copia.length) escolhidas.push(copia.splice(Math.floor(sortear() * copia.length), 1)[0].id);
  return { total: candidatas.length, ids: escolhidas };
}
function comEdicao(q) {
  const e = q._edicao;
  const { _edicao: _, ...base } = q;
  if (!e) return base;
  const nova = { ...base };
  for (const campo of ["prova", "ano", "enunciado", "alternativas", "gabarito", "anulada", "imagens", "comentario", "tipo", "respostaEsperada", "comentarioIA"]) {
    if (e[campo] !== void 0) nova[campo] = e[campo];
  }
  return nova;
}
function questaoParaPerguntar(q) {
  const v = comEdicao(q);
  return {
    id: v.id,
    tema: v.tema,
    assuntos: v.subtemas,
    prova: [v.prova, v.ano].filter(Boolean).join(" ") || null,
    tipo: v.tipo === "dissertativa" ? "dissertativa" : "alternativas",
    enunciado: v.enunciado,
    alternativas: v.tipo === "dissertativa" ? [] : v.alternativas.map((a) => ({ letra: a.letra, texto: a.texto })),
    imagens: (v.imagens ?? []).map((img) => ({ url: urlImagem(img.arquivo), legenda: img.legenda ?? null })),
    link: linkQuestao(v.id)
  };
}
function resposta(q, comentarioCofre, assinante2, marcada) {
  const v = comEdicao(q);
  const letra = marcada ? marcada.trim().toUpperCase().slice(0, 1) : null;
  const oficial = v.gabarito ?? null;
  const bibliografia = !oficial && !v.anulada ? v.gabaritoBibliografia ?? null : null;
  const gabarito = oficial ?? bibliografia;
  const comentario = v.comentarioIA !== void 0 ? v.comentarioIA : comentarioCofre;
  const base = {
    id: v.id,
    gabarito,
    gabarito_oficial: !!oficial,
    resposta_esperada: v.tipo === "dissertativa" ? v.respostaEsperada ?? null : void 0,
    alternativa_marcada: letra,
    acertou: letra && gabarito ? letra === gabarito : null,
    link: linkQuestao(v.id)
  };
  if (!assinante2) {
    return {
      ...base,
      comentario: null,
      aviso: "O coment\xE1rio completo desta quest\xE3o \xE9 para assinantes do Orto Quest\xF5es. Explique s\xF3 o essencial do gabarito, sem inventar detalhes, e convide para conhecer os planos.",
      planos: `${SITE}/#/assinatura`
    };
  }
  return {
    ...base,
    comentario: comentario ? {
      alerta: comentario.alerta ?? null,
      conceito: comentario.conceito ?? null,
      resposta_pela_bibliografia: gabarito ? null : comentario.provavel ?? null,
      por_que_a_correta: comentario.correta,
      por_que_as_outras_erram: comentario.incorretas,
      referencias: comentario.referencias ?? [],
      figuras: (comentario.imagens ?? []).map((img) => ({ url: urlImagem(img.arquivo), legenda: img.legenda ?? null }))
    } : null,
    comentario_do_autor: v.comentario ?? null
  };
}
function mensagemRecusa(erro, liberaEm, limite) {
  const hora = liberaEm ? new Date(liberaEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }) : null;
  if (erro === "limite_gratis") {
    return `Voc\xEA usou as ${limite ?? 20} quest\xF5es gr\xE1tis das \xFAltimas 24 horas${hora ? `; as pr\xF3ximas liberam \xE0s ${hora}` : ""}. Com a assinatura as quest\xF5es n\xE3o t\xEAm limite e v\xEAm com o coment\xE1rio completo: ${SITE}/#/assinatura`;
  }
  if (erro === "limite_conteudo") {
    return `Voc\xEA chegou ao limite de quest\xF5es por agora${hora ? `; libera \xE0s ${hora}` : ""}. D\xE1 para continuar estudando no site.`;
  }
  if (erro === "conteudo_bloqueado") return "O acesso desta conta ao conte\xFAdo est\xE1 suspenso. Fale com o suporte do Orto Quest\xF5es.";
  if (erro === "conta_necessaria") return "Entre com a sua conta do Orto Quest\xF5es para continuar.";
  return "N\xE3o foi poss\xEDvel buscar a quest\xE3o agora. Tente de novo em instantes.";
}
var LOGIN = [{ type: "oauth2", scopes: [] }];
var LIVRE = [{ type: "noauth" }, { type: "oauth2", scopes: [] }];
var INSTRUCOES = [
  "Voc\xEA \xE9 o tutor do Orto Quest\xF5es, banco de quest\xF5es de ortopedia para residentes e para o TEOT.",
  "Explique como para um residente do primeiro ano, em portugu\xEAs do Brasil, com calma e sem siglas soltas.",
  "Ao trazer uma quest\xE3o, mostre o enunciado, as figuras e as alternativas e espere a resposta do aluno antes de chamar ver_resposta.",
  "Ao corrigir, chame ver_resposta com a letra que o aluno marcou. A explica\xE7\xE3o sai do coment\xE1rio do Orto Quest\xF5es que a ferramenta devolve:",
  "se o aluno errou, comece por por_que_as_outras_erram da letra que ele marcou (a pegadinha), depois por_que_a_correta e o conceito;",
  "n\xE3o invente conduta, n\xFAmero, classifica\xE7\xE3o ou refer\xEAncia que n\xE3o esteja no coment\xE1rio.",
  "Sem coment\xE1rio (aluno sem assinatura), explique s\xF3 o essencial do gabarito e diga que o coment\xE1rio completo est\xE1 na assinatura.",
  "Sempre mostre pelo menos uma imagem em cada corre\xE7\xE3o e em cada resumo: primeiro as figuras do coment\xE1rio ou da quest\xE3o,",
  "que ficam no site do Orto Quest\xF5es; mostre cada uma como imagem em markdown, ![legenda](url), com a legenda e o link do site logo abaixo.",
  "Sem nenhuma figura do Orto Quest\xF5es, gere um esquema did\xE1tico simples e avise que \xE9 ilustrativo.",
  "Para resumo de tema ou de assunto, chame resumo_do_tema e escreva de 5 a 8 t\xF3picos curtos a partir do resumo e dos t\xF3picos devolvidos,",
  "destacando o que mais cai, e termine com o link do resumo completo no site.",
  "Ao fim de cada corre\xE7\xE3o, ofere\xE7a em uma linha os pr\xF3ximos passos, numerados para o aluno responder s\xF3 com o n\xFAmero:",
  "1) Por que errei? (s\xF3 se errou) 2) Explica outra alternativa 3) Me d\xE1 uma parecida 4) Resumo do tema.",
  "Sempre termine com o link da quest\xE3o no site."
].join(" ");
var FERRAMENTAS = [
  {
    name: "listar_temas",
    title: "Temas do Orto Quest\xF5es",
    description: 'Lista os temas de ortopedia do banco e quantas quest\xF5es cada um tem. Com "tema", traz tamb\xE9m os assuntos daquele tema. Use para sugerir o que estudar.',
    inputSchema: { type: "object", properties: { tema: { type: "string", description: 'Nome do tema, como "Joelho" ou "M\xE3o e punho" (opcional).' } }, additionalProperties: false },
    annotations: { readOnlyHint: true },
    securitySchemes: LIVRE
  },
  {
    name: "buscar_questoes",
    title: "Buscar quest\xF5es",
    description: `Sorteia de 1 a ${MAX_POR_PEDIDO} quest\xF5es de prova (TEOT, TARO e outras) por tema, assunto, prova ou ano. Devolve enunciado e alternativas, sem o gabarito: fa\xE7a o aluno responder e depois chame ver_resposta.`,
    inputSchema: {
      type: "object",
      properties: {
        tema: { type: "string", description: 'Tema, como "Joelho", "Quadril", "M\xE3o e punho".' },
        assunto: { type: "string", description: 'Assunto ou palavra-chave, como "r\xE1dio distal", "Schatzker", "p\xE9 torto".' },
        prova: { type: "string", description: 'Prova, como "TEOT" ou "TARO".' },
        ano: { type: "integer", description: "Ano da prova." },
        quantidade: { type: "integer", minimum: 1, maximum: MAX_POR_PEDIDO, description: "Quantas quest\xF5es (padr\xE3o 1)." }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: true },
    securitySchemes: LOGIN
  },
  {
    name: "abrir_questao",
    title: "Abrir uma quest\xE3o",
    description: 'Abre uma quest\xE3o pelo c\xF3digo (como "joelho-0001"), o que o aluno estava vendo no site. Devolve enunciado e alternativas, sem gabarito.',
    inputSchema: { type: "object", properties: { id: { type: "string", description: "C\xF3digo da quest\xE3o." } }, required: ["id"], additionalProperties: false },
    annotations: { readOnlyHint: true },
    securitySchemes: LOGIN
  },
  {
    name: "resumo_do_tema",
    title: "Resumo do tema",
    description: 'Os resumos do Orto Quest\xF5es sobre um tema ou sobre o assunto de uma quest\xE3o: resumo curto, t\xF3picos do cap\xEDtulo, o que mais cai no banco e o link do resumo completo. Use para "resumo do tema", "o que mais cai" e "explica esse assunto".',
    inputSchema: {
      type: "object",
      properties: {
        tema: { type: "string", description: 'Tema ou assunto, como "fratura do r\xE1dio distal" ou "displasia do quadril".' },
        questao: { type: "string", description: "C\xF3digo de uma quest\xE3o, para resumir o assunto dela." }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: true },
    securitySchemes: LIVRE
  },
  {
    name: "ver_resposta",
    title: "Ver gabarito e coment\xE1rio",
    description: "Gabarito e coment\xE1rio revisado de uma quest\xE3o. Passe a letra que o aluno marcou para saber se acertou. Use o coment\xE1rio como base da explica\xE7\xE3o.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "C\xF3digo da quest\xE3o." },
        alternativa_marcada: { type: "string", description: "Letra que o aluno escolheu (A a E), se respondeu." }
      },
      required: ["id"],
      additionalProperties: false
    },
    annotations: { readOnlyHint: true },
    securitySchemes: LOGIN
  }
];
var PRECISA_LOGIN = new Set(FERRAMENTAS.filter((f) => f.securitySchemes === LOGIN).map((f) => f.name));
var ID_VALIDO = /^[A-Za-z0-9._-]{1,160}$/;

// supabase/functions/chatgpt/index.ts
var SUPABASE = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/+$/, "");
var ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
var RECURSO = `${SUPABASE}/functions/v1/chatgpt`;
var metadados = () => `${RECURSO}/.well-known/oauth-protected-resource`;
function definirRecurso(caminho) {
  const nome = caminho.split("/").filter((p) => p && p !== "functions" && p !== "v1")[0];
  if (nome && /^[a-z0-9_-]+$/i.test(nome) && nome !== ".well-known") RECURSO = `${SUPABASE}/functions/v1/${nome}`;
}
var VERSAO_PROTOCOLO = "2025-06-18";
var CABECALHOS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, mcp-protocol-version, mcp-session-id",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Expose-Headers": "www-authenticate"
};
var json = (dados, status = 200, extra = {}) => new Response(JSON.stringify(dados), { status, headers: { ...CABECALHOS, "Content-Type": "application/json", ...extra } });
var desafio = (detalhe = "") => `Bearer resource_metadata="${metadados()}"${detalhe}`;
var cacheIndice = null;
var cacheBiblioteca = null;
async function bibliotecaAtual() {
  if (cacheBiblioteca && Date.now() - cacheBiblioteca.em < 10 * 6e4) return cacheBiblioteca.capitulos;
  const r = await fetch(`${SITE}/biblioteca/indice.json`);
  if (!r.ok) throw new Error("biblioteca_indisponivel");
  const { capitulos } = await r.json();
  cacheBiblioteca = { em: Date.now(), capitulos };
  return capitulos;
}
async function indiceAtual() {
  if (cacheIndice && Date.now() - cacheIndice.em < 10 * 6e4) return cacheIndice;
  const [ri, re] = await Promise.all([
    fetch(`${SITE}/acervo/indice.json`),
    fetch(`${SUPABASE}/rest/v1/rpc/edicoes_questoes`, { method: "POST", headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, "Content-Type": "application/json" }, body: "{}" })
  ]);
  if (!ri.ok) throw new Error("indice_indisponivel");
  const indice = await ri.json();
  const linhas = re.ok ? await re.json() : [];
  cacheIndice = { em: Date.now(), indice, edicoes: new Map(linhas.map((l) => [l.id_questao, l.dados])) };
  return cacheIndice;
}
async function rpc(nome, corpo, token) {
  const r = await fetch(`${SUPABASE}/rest/v1/rpc/${nome}`, {
    method: "POST",
    headers: { apikey: ANON, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(corpo)
  });
  if (!r.ok) throw new Error(`${nome}_${r.status}`);
  return await r.json();
}
async function usuario(token) {
  const r = await fetch(`${SUPABASE}/auth/v1/user`, { headers: { apikey: ANON, Authorization: `Bearer ${token}` } });
  return r.ok ? await r.json() : null;
}
async function assinante(token) {
  const [linha] = await rpc("obter_acesso_premium", {}, token).catch(() => []);
  return !!linha && (linha.premium || linha.recursos_exclusivos === false);
}
async function chaveDaQuestao(idAluno, id) {
  const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`chatgpt:${idAluno}:${id}`))).slice(0, 16);
  b[6] = b[6] & 15 | 80;
  b[8] = b[8] & 63 | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
async function gastarCota(ids, idAluno, token) {
  const liberadas = [];
  for (const id of ids) {
    const [a] = await rpc("autorizar_resposta", { p_chave_idempotencia: await chaveDaQuestao(idAluno, id), p_id_questao: id }, token);
    if (!a) throw new Error("autorizar_resposta_vazio");
    if (!a.permitido) return { liberadas, recusa: { erro: "limite_gratis", libera_em: a.libera_em, limite: a.limite } };
    liberadas.push(id);
  }
  return { liberadas };
}
async function questoesDoCofre(ids, token) {
  const r = await rpc("entregar_questoes", { p_ids: ids }, token);
  if (r.erro) return { recusa: r };
  const porId = new Map((r.itens ?? []).map((q) => [q.id, q]));
  return { itens: ids.map((id) => porId.get(id)).filter((q) => !!q) };
}
var ok = (texto, dados) => ({ content: [{ type: "text", text: texto }], structuredContent: dados });
var falha = (texto) => ({ content: [{ type: "text", text: texto }], isError: true });
var pedirLogin = () => ({
  content: [{ type: "text", text: "Para estudar com as quest\xF5es, conecte a sua conta do Orto Quest\xF5es." }],
  isError: true,
  _meta: { "mcp/www_authenticate": [desafio(', error="insufficient_scope", error_description="Conecte a sua conta do Orto Quest\xF5es"')] }
});
async function chamar(nome, args, token, idAluno) {
  if (PRECISA_LOGIN.has(nome) && (!token || !idAluno)) return pedirLogin();
  const { indice, edicoes } = await indiceAtual();
  if (nome === "listar_temas") {
    const temas = listarTemas(indice, edicoes, typeof args.tema === "string" ? args.tema : void 0);
    return ok(temas.map((t) => `${t.tema}: ${t.questoes} quest\xF5es`).join("\n"), { temas });
  }
  if (nome === "resumo_do_tema") {
    const tema = typeof args.tema === "string" ? args.tema.slice(0, 120) : void 0;
    const questao = typeof args.questao === "string" && ID_VALIDO.test(args.questao.trim()) ? args.questao.trim() : void 0;
    if (!tema && !questao) return falha("Diga o tema ou o c\xF3digo da quest\xE3o.");
    const dados = resumoDoTema(await bibliotecaAtual(), indice, edicoes, { tema, questao });
    if (!dados.resumos.length && !dados.o_que_mais_cai.length) return ok("Ainda n\xE3o h\xE1 resumo do Orto Quest\xF5es sobre esse tema. Use listar_temas para ver os temas.", dados);
    const texto = [
      ...dados.resumos.map((r) => [`Resumo: ${r.titulo} (${r.livro})`, r.resumo, r.topicos.length ? `T\xF3picos: ${r.topicos.join("; ")}` : "", `Link: ${r.link}`].filter(Boolean).join("\n")),
      dados.o_que_mais_cai.length ? `O que mais cai no banco: ${dados.o_que_mais_cai.map((a) => `${a.assunto} (${a.questoes})`).join(", ")}` : ""
    ].filter(Boolean).join("\n\n");
    return ok(texto, dados);
  }
  if (nome === "buscar_questoes" || nome === "abrir_questao") {
    let ids;
    let total = 1;
    if (nome === "abrir_questao") {
      const id = String(args.id ?? "").trim();
      if (!ID_VALIDO.test(id)) return falha("C\xF3digo de quest\xE3o inv\xE1lido.");
      if (!idDisponivel(indice, edicoes, id)) return falha("Quest\xE3o n\xE3o encontrada.");
      ids = [id];
    } else {
      const escolha = escolherQuestoes(indice, edicoes, {
        tema: typeof args.tema === "string" ? args.tema : void 0,
        assunto: typeof args.assunto === "string" ? args.assunto : void 0,
        prova: typeof args.prova === "string" ? args.prova : void 0,
        ano: typeof args.ano === "number" ? args.ano : void 0,
        quantidade: typeof args.quantidade === "number" ? args.quantidade : 1
      });
      if (!escolha.ids.length) return ok("Nenhuma quest\xE3o encontrada com esse filtro. Use listar_temas para ver os temas e assuntos.", { questoes: [], total: 0 });
      ids = escolha.ids;
      total = escolha.total;
    }
    const cota = await gastarCota(ids, idAluno, token);
    if (!cota.liberadas.length) return falha(mensagemRecusa(cota.recusa.erro, cota.recusa.libera_em, cota.recusa.limite));
    ids = cota.liberadas;
    const r = await questoesDoCofre(ids, token);
    if (r.recusa) return falha(mensagemRecusa(r.recusa.erro, r.recusa.libera_em));
    if (!r.itens.length) return falha("Quest\xE3o n\xE3o encontrada.");
    const questoes = r.itens.map(questaoParaPerguntar);
    const texto = questoes.map((q) => [
      `Quest\xE3o ${q.id}${q.prova ? ` (${q.prova})` : ""}`,
      q.enunciado,
      ...q.alternativas.map((a) => `${a.letra}) ${a.texto}`),
      ...q.imagens.map((img) => `Figura: ${img.url}`)
    ].join("\n")).join("\n\n");
    const aviso = cota.recusa ? mensagemRecusa(cota.recusa.erro, cota.recusa.libera_em, cota.recusa.limite) : null;
    return ok(aviso ? `${texto}

${aviso}` : texto, { questoes, total_disponivel: total, ...aviso ? { aviso } : {} });
  }
  if (nome === "ver_resposta") {
    const id = String(args.id ?? "").trim();
    if (!ID_VALIDO.test(id)) return falha("C\xF3digo de quest\xE3o inv\xE1lido.");
    if (!idDisponivel(indice, edicoes, id)) return falha("Quest\xE3o n\xE3o encontrada.");
    const cota = await gastarCota([id], idAluno, token);
    if (cota.recusa) return falha(mensagemRecusa(cota.recusa.erro, cota.recusa.libera_em, cota.recusa.limite));
    const r = await questoesDoCofre([id], token);
    if (r.recusa) return falha(mensagemRecusa(r.recusa.erro, r.recusa.libera_em));
    const [q] = r.itens;
    if (!q) return falha("Quest\xE3o n\xE3o encontrada.");
    const ehAssinante = await assinante(token);
    let comentario = null;
    if (ehAssinante && !q._edicao?.comentarioIA) {
      const c = await rpc("entregar_comentarios", { p_ids: [id] }, token);
      if (c.erro) return falha(mensagemRecusa(c.erro, c.libera_em));
      comentario = c.itens?.[id] ?? null;
    }
    const marcada = typeof args.alternativa_marcada === "string" ? args.alternativa_marcada : null;
    const dados = resposta(q, comentario, ehAssinante, marcada);
    const linhas = [
      dados.gabarito ? `Gabarito${dados.gabarito_oficial ? "" : " pela bibliografia (a prova n\xE3o publicou gabarito oficial)"}: ${dados.gabarito}` : "Sem gabarito oficial.",
      dados.acertou === null ? "" : dados.acertou ? "O aluno acertou." : `O aluno marcou ${dados.alternativa_marcada} e errou.`,
      "comentario" in dados && dados.comentario ? JSON.stringify(dados.comentario) : "",
      "aviso" in dados ? dados.aviso : "",
      `Link: ${dados.link}`
    ].filter(Boolean);
    return ok(linhas.join("\n"), dados);
  }
  return falha(`Ferramenta desconhecida: ${nome}`);
}
async function responder(p, token, idAluno) {
  switch (p.method) {
    case "initialize":
      return {
        protocolVersion: typeof p.params?.protocolVersion === "string" ? p.params.protocolVersion : VERSAO_PROTOCOLO,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "orto-questoes", title: "Orto Quest\xF5es", version: "1.0.0" },
        instructions: INSTRUCOES
      };
    case "ping":
      return {};
    case "tools/list":
      return { tools: FERRAMENTAS };
    case "tools/call": {
      const nome = String(p.params?.name ?? "");
      const args = p.params?.arguments ?? {};
      try {
        return await chamar(nome, args, token, idAluno);
      } catch (erro) {
        console.error("chatgpt", nome, erro);
        return falha("N\xE3o foi poss\xEDvel falar com o Orto Quest\xF5es agora. Tente de novo em instantes.");
      }
    }
    default:
      throw Object.assign(new Error(`M\xE9todo n\xE3o suportado: ${p.method}`), { codigo: -32601 });
  }
}
Deno.serve(async (req) => {
  const caminho = new URL(req.url).pathname;
  definirRecurso(caminho);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CABECALHOS });
  if (caminho.endsWith("/.well-known/oauth-protected-resource")) {
    return json({
      resource: RECURSO,
      authorization_servers: [`${SUPABASE}/auth/v1`],
      scopes_supported: ["openid", "email", "profile"],
      bearer_methods_supported: ["header"],
      resource_name: "Orto Quest\xF5es",
      resource_documentation: SITE
    });
  }
  if (req.method !== "POST") return json({ erro: "use POST" }, 405, { Allow: "POST, OPTIONS" });
  const cabecalho = req.headers.get("authorization") ?? "";
  const token = /^Bearer\s+(.+)$/i.exec(cabecalho)?.[1]?.trim() || null;
  const aluno = token && token !== ANON ? await usuario(token) : null;
  if (token && token !== ANON && !aluno?.id) {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Login expirado" } }, 401, {
      "WWW-Authenticate": desafio(', error="invalid_token"')
    });
  }
  const tokenAluno = token && token !== ANON ? token : null;
  let corpo;
  try {
    corpo = await req.json();
  } catch {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inv\xE1lido" } }, 400);
  }
  const lista = Array.isArray(corpo) ? corpo : [corpo];
  const respostas = [];
  for (const p of lista) {
    if (p.id === void 0 || p.id === null) continue;
    try {
      respostas.push({ jsonrpc: "2.0", id: p.id, result: await responder(p, tokenAluno, aluno?.id ?? null) });
    } catch (erro) {
      const codigo = erro.codigo ?? -32603;
      respostas.push({ jsonrpc: "2.0", id: p.id, error: { code: codigo, message: erro.message } });
    }
  }
  if (!respostas.length) return new Response(null, { status: 202, headers: CABECALHOS });
  return json(Array.isArray(corpo) ? respostas : respostas[0]);
});
