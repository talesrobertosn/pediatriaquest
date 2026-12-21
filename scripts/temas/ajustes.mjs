// Aplica o mapa de correções (ajustes-temas.json) à classificação das questões.
// Só mexe em "tema" e "subtema". Aplicar duas vezes dá o mesmo resultado.

export const SEM_TEMA = "Sem classificação";
export const SEM_SUBTEMA = "Sem subtema";
const chave = (c) => c.tema + " > " + c.subtema;

/** Confere o próprio mapa: nenhuma regra pode apontar para um nome que outra regra renomeia. */
export function conferirMapa(ajustes) {
  const erros = [];
  const origens = new Set(ajustes.renomear.map((r) => chave(r.de)));
  if (origens.size !== ajustes.renomear.length) erros.push("Há duas regras para o mesmo nome de origem.");
  for (const r of ajustes.renomear)
    if (origens.has(chave(r.para))) erros.push("A regra aponta para um nome que também é renomeado: " + chave(r.para));
  for (const [id, c] of Object.entries(ajustes.porId)) {
    if (origens.has(chave(c))) erros.push(id + " usa um nome que as regras renomeiam: " + chave(c));
    if (c.como !== "lida") erros.push(id + " precisa de como: lida");
  }
  for (const s of ajustes.semClassificar)
    if (ajustes.porId[s.id]) erros.push(s.id + " está em porId e em semClassificar.");
  return erros;
}

/** Devolve uma cópia de `temas` com as regras e as correções por questão aplicadas. */
export function aplicar(temas, ajustes) {
  const regras = new Map(ajustes.renomear.map((r) => [chave(r.de), r.para]));
  // Por último, assuntos inteiros que mudam de grande área (ex.: a área "Ética e proteção da criança").
  const areas = new Map((ajustes.mudarDeArea ?? []).map((m) => [m.de + " > " + m.subtema, m.para]));
  const saida = {};
  for (const [id, atual] of Object.entries(temas)) {
    const lida = ajustes.porId[id];
    const para = lida ?? regras.get(chave(atual));
    const novo = para ? { ...atual, tema: para.tema, subtema: para.subtema } : atual;
    const area = areas.get(chave(novo));
    saida[id] = area ? { ...novo, tema: area } : novo;
  }
  return saida;
}

/** Conta as objetivas do TEP por área e por assunto (os ids vêm do catálogo e dos cadernos). */
export function contar(temas, idsDoTep) {
  const areas = new Map(), assuntos = new Map(), nomes = new Map();
  let sem = 0;
  for (const id of idsDoTep) {
    const c = temas[id];
    if (!c || c.tema === SEM_TEMA || !c.subtema || c.subtema === SEM_SUBTEMA) { sem++; continue; }
    areas.set(c.tema, (areas.get(c.tema) ?? 0) + 1);
    assuntos.set(chave(c), (assuntos.get(chave(c)) ?? 0) + 1);
    nomes.set(c.subtema, (nomes.get(c.subtema) ?? new Set()).add(c.tema));
  }
  const emDuasAreas = [...nomes].filter(([, a]) => a.size > 1).map(([n, a]) => n + " (" + [...a].join(", ") + ")");
  return { total: idsDoTep.length, sem, areas, assuntos, emDuasAreas };
}
