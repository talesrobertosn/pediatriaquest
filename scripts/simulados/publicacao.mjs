import { publicarProva } from "../comentarios/publicacao.mjs";

const texto = v => typeof v === "string" && v.trim().length > 0;
function* trechos(frase) {
  const palavras = frase.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  for (let i = 7; i <= palavras.length; i++) yield palavras.slice(i - 7, i).join(" ");
}

// Indexa cada campo separadamente, sem criar sequências entre alternativas.
export function indexarOficiais(provas) {
  const ids = new Set(), frases = new Set();
  for (const {id, tipo, questoes} of provas) {
    if (tipo === "simulado") continue;
    for (const q of questoes) {
      ids.add(id + ":" + q.numero);
      for (const campo of [q.enunciado, ...(q.alternativas ?? [])])
        if (texto(campo)) for (const trecho of trechos(campo)) frases.add(trecho);
    }
  }
  return {ids, frases};
}

function problema(q, oficiais) {
  if (!Number.isSafeInteger(q?.numero) || q.numero < 1) return "número inválido";
  if (!texto(q.enunciado)) return "falta enunciado";
  if (!Array.isArray(q.alternativas) || q.alternativas.length !== 4 || !q.alternativas.every(texto))
    return "esperadas quatro alternativas";
  const unicas=new Set(q.alternativas.map(a=>a.normalize("NFC").trim().replace(/\s+/g," ").toLowerCase()));
  if(unicas.size!==4)return "alternativa repetida";
  if (!["A","B","C","D"].includes(q.gabarito)) return "gabarito fora de A a D";
  if (!Array.isArray(q.baseadaEm) || !q.baseadaEm.length || !q.baseadaEm.every(id => /^tep-\d{4}:\d+$/.test(id) && oficiais.ids.has(id)))
    return "baseadaEm ausente ou fora do acervo oficial";
  if (!texto(q.comentario?.conceito) || !/^### Por que esta questão foi criada[ \t]*$/m.test(q.comentario.conceito))
    return "falta seção de origem";
  const motivo=q.comentario.conceito.split(/^### Por que esta questão foi criada[ \t]*$/m)[1].split(/^#{1,6}\s/m)[0];
  if(!texto(motivo))return "justificativa vazia";
  const refs=q.comentario.referencias;
  if(!Array.isArray(refs)||!refs.some(r=>texto(r?.livro)&&texto(r.capitulo)&&(texto(r.pagina)||Number.isSafeInteger(r.pagina)&&r.pagina>0)))
    return "falta referência com livro, capítulo e página";
  for (const campo of [q.enunciado, ...q.alternativas])
    for (const trecho of trechos(campo)) if (oficiais.frases.has(trecho)) return "sete palavras seguidas de prova oficial";
}

export function publicarCaderno(id, dados, oficiais) {
  const erros = [], questoes = [], comentarios = {}, temas = {};
  if (!/^ped-simulado-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || dados?.id !== id ||
      ![dados.nome,dados.tema,dados.subtema].every(texto) || !Array.isArray(dados.questoes) || !dados.questoes.length)
    return {erros:[id + ": caderno inválido"]};

  let ano = 0;
  for (const q of dados.questoes) {
    const recusar = motivo => erros.push(id + ":" + (q?.numero ?? "?") + ": " + motivo);
    const motivo = problema(q, oficiais);
    if (motivo) { recusar(motivo); continue; }
    const {numero,enunciado,alternativas,gabarito,baseadaEm} = q;
    if (comentarios[numero]) { recusar("número repetido"); continue; }
    const item = {numero,enunciado,alternativas,gabarito,baseadaEm};
    const {saida, erros: falhas} = publicarProva(id, {[id+"-"+numero]:q.comentario}, [item]);
    if (falhas.length) { erros.push(...falhas); continue; }
    const c = saida[numero];
    if (!c.referencias.length) { recusar("falta referência"); continue; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.geradoEm) || !Number.isFinite(Date.parse(c.geradoEm))) {
      recusar("geradoEm inválido"); continue;
    }
    ano = Math.max(ano, Number(c.geradoEm.slice(0,4)));
    comentarios[numero] = c;
    questoes.push(item);
    temas[id+":"+numero] = {area:"Pediatria",tema:dados.tema,subtema:dados.subtema};
  }
  const total = questoes.length;
  if (!total) return {erros};
  questoes.sort((a,b)=>a.numero-b.numero);
  const prova = {id,nome:dados.nome,ano,tipo:"simulado",total,corrigidas:total,fonte:""};
  return {prova,questoes,comentarios,temas,erros};
}
