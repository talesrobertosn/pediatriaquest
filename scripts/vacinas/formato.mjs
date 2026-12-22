const texto = x => typeof x === "string" && !!x.trim();
const objeto = x => !!x && typeof x === "object" && !Array.isArray(x);
const lista = x => Array.isArray(x) && x.length > 0;

export function validar(c) {
  function exigir(ok, campo) {
    if (!ok) throw new Error("Campo inválido ou ausente em " + campo);
  }
  exigir(objeto(c) && /^\d{4}-\d\d-\d\d$/.test(c.atualizadoEm) &&
    !isNaN(Date.parse(c.atualizadoEm)) && new Date(c.atualizadoEm).toISOString().startsWith(c.atualizadoEm), "atualizadoEm");
  exigir(c.aviso === undefined || texto(c.aviso), "aviso");
  exigir(lista(c.idades) && c.idades.every(texto) && new Set(c.idades).size === c.idades.length, "idades");
  for (const chave of ["fontes", "vacinas"]) {
    exigir(lista(c[chave]), chave);
    const ids = new Set();
    for (const item of c[chave]) {
      exigir(texto(item?.id) && !ids.has(item.id) && texto(item.nome), chave + " (id único e nome)");
      ids.add(item.id);
    }
  }
  for (const f of c.fontes) {
    exigir(f.url === undefined || (texto(f.url) && /^https?:\/\//i.test(f.url) && URL.canParse(f.url)), f.id + ".url");
    exigir(f.pagina === undefined || texto(f.pagina), f.id + ".pagina");
  }
  function mapa(m, campo) {
    exigir(objeto(m), campo);
    for (const [id, valor] of Object.entries(m)) {
      exigir(c.fontes.some(f => f.id === id) && (valor === null || texto(valor)), campo + "." + id);
    }
  }
  for (const v of c.vacinas) {
    exigir(texto(v.protege) && lista(v.doses), v.id + " (proteção e doses)");
    for (const k of ["tipo","via","resumo","resumoLigado"]) {
      exigir(v[k] === undefined || texto(v[k]), v.id + "." + k);
    }
    for (const k of ["contraindicacoes","eventosAdversos","situacoesEspeciais"]) {
      if (v[k] !== undefined && !texto(v[k])) mapa(v[k], v.id + "." + k);
    }
    exigir(v.naProva === undefined || (Array.isArray(v.naProva) &&
      v.naProva.every(q => texto(q) && /^tep-\d{4}:\d+$/.test(q))), v.id + ".naProva");
    v.doses.forEach((d, i) => {
      const campo = v.id + ".doses[" + i + "]";
      exigir(c.idades.includes(d?.idade) && texto(d.rotulo) && typeof d.diverge === "boolean", campo);
      exigir(d.nota === undefined || typeof d.nota === "string", campo + ".nota");
      mapa(d.porFonte, campo + ".porFonte");
      exigir(Object.values(d.porFonte).some(texto), campo + ".porFonte");
      if (d.paginas !== undefined) mapa(d.paginas, campo + ".paginas");
    });
  }
  return c;
}
