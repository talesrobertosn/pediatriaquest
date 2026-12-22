import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import assert from "node:assert/strict";

const ler = (nome) =>
  JSON.parse(readFileSync(homedir() + "/PedQuestoes/conteudo-ped/claude/calculadoras/" + nome + ".json", "utf8"));
const d = ler("doses-pediatricas-v2"),
  e = ler("eletrolitos-ca-mg-p-acidobase-tela");
const campos = (obj, lista) =>
  Object.fromEntries(
    lista
      .split(" ")
      .filter((k) => k in obj)
      .map((k) => [k, obj[k]]),
  );
const unico = (xs) =>
  assert(xs.length && xs.every((x) => x.id) && new Set(xs.map((x) => x.id)).size === xs.length);
const positivo = (x) => Number.isFinite(x) && x > 0;
function fontes(xs) {
  assert(xs.length && xs.every((x) => x.obra && (!x.livro || x.pagina)));
  return xs.map((x) => campos(x, "obra pagina ano"));
}
assert(d.versao === 2 && d.travas.length === 14 && e.segundaLeitura.regrasDaTela.length === 6);
unico(d.remedios);
unico(e.fichas);
unico(e.apresentacoes);
unico(e.divergencias);
const doses = d.remedios.map((r) => {
  const indicacoes = r.indicacoes.map((i) => {
    assert(
      typeof i.calcular === "boolean" &&
        (i.calcular || i.motivoNaoCalcular) &&
        typeof i.aceitaNeonato === "boolean",
    );
    assert(i.dose || i.faixasFixas.length);
    if (i.dose)
      assert(
        positivo(i.dose.min) &&
          i.dose.max >= i.dose.min &&
          ["mg/kg", "UI/kg", "g/kg", "mcg/kg", "mL/kg"].includes(i.dose.unidade),
      );
    for (const f of i.dose ? [i.dose] : i.faixasFixas) {
      assert(
        ["porTomada", "porDia"].includes(f.base) &&
          f.tomadas.length &&
          f.tomadas.every((t) => positivo(t) && Number.isInteger(t)),
      );
    }
    for (const k of ["tetoDose", "tetoDia", "tetoDiaPorKg", "tetoDosePorKg", "pesoMax"])
      assert(i[k] === null || positivo(i[k]));
    assert(!("apresentacoesPermitidas" in i) || i.apresentacoesPermitidas.every((n) => r.apresentacoes[n]));
    return {
      ...campos(
        i,
        "nome dose tetoDose tetoDia tetoDosePorKg tetoDiaPorKg doseMinimaAbsoluta idadeMin idadeMax pesoMin pesoMax faixasFixas via preparo doseUnica nota aceitaNeonato calcular motivoNaoCalcular motivoPesoMax apresentacoesPermitidas",
      ),
      fonte: fontes([i.fonte])[0],
    };
  });
  const apresentacoes = r.apresentacoes.map((a) => {
    assert(typeof a.confirmada === "boolean" && a.vias.length);
    for (const v of [a.mgPorMl, a.uiPorMl, a.gotasPorMl]) assert(v === null || positivo(v));
    return a.confirmada
      ? { ...campos(a, "descricao mgPorMl uiPorMl gotasPorMl vias nota confirmada"), fonte: fontes([a.fonte])[0] }
      : { confirmada: false };
  });
  return {
    ...campos(r, "id nome sinonimos classe alertas contraindicacoes divergencias"),
    indicacoes,
    apresentacoes,
  };
});
const lado = (x) => ({ diz: x.diz, fonte: fontes(x.fonte) });
const fichas = e.fichas.map((f) => {
  assert(
    typeof f.calcular === "boolean" && f.divergencias.every((id) => e.divergencias.some((x) => x.id === id)),
    f.id,
  );
  const doses = f.doses.map((i) => {
    assert(typeof i.calcular === "boolean" && i.publicoDose === f.publico);
    if (!i.calcular)
      return {
        id: i.id,
        calcular: false,
        nome: i.nome.split(/\d/)[0].trim(),
        motivoNaoCalcular: i.motivoNaoCalcular || "Aguardando a pediatra.",
      };
    const c = i.conta;
    assert(f.calcular && c && ["porKg", "fixa", "deficit"].includes(c.tipo));
    assert(
      c.tipo === "deficit"
        ? positivo(c.vd) && positivo(c.alvo)
        : positivo(c.min) && c.min <= c.padrao && c.padrao <= c.max,
    );
    for (const k of ["teto", "pesoMax", "minutos", "maxMgSalPorMin"]) assert(!(k in c) || positivo(c[k]));
    assert(!c.apresentacao || e.apresentacoes.some((a) => a.id === c.apresentacao));
    return {
      ...campos(i, "id nome indicacao via velocidade concentracao obs calcular semTetoNaFonte soFonteEstrangeira"),
      conta: campos(
        c,
        "tipo min max quantidade base pesoMax minutos maxMgSalPorMin apresentacao teto tetoUnidade tetoFonte acimaDoPeso alvo vd phAbaixoDe",
      ),
      fonte: fontes(i.fonte),
      fontesAoLado: i.fontesAoLado?.map(lado),
    };
  });
  return {
    ...campos(
      f,
      "id disturbio publico corteNaTela calcular faixas perguntas causas conduta monitorizacao chamarAjuda armadilhas travas divergencias passos",
    ),
    formulas: f.formulas.filter((x) => !/^AG urinário/.test(x)),
    entradas: [
      ...f.entradas.obrigatorias,
      ...f.entradas.opcionais.filter((x) => x.id === "gravidade" && f.calcular),
    ]
      .filter((x) => !["idade", "peso"].includes(x.id))
      .map((x) => campos(x, "id rotulo opcoes")),
    fonteFaixas: fontes(f.fonteFaixas),
    fonteCausas: fontes(f.fonteCausas),
    conductaFonte: fontes(f.conductaFonte),
    doses,
  };
});
const eletrolitos = {
  fichas,
  referencias: Object.fromEntries(
    Object.entries(e.referencias)
      .filter(([k]) => k !== "outros")
      .map(([k, xs]) => [k, xs.map((x) => ({ ...x, fonte: fontes(x.fonte) }))]),
  ),
  apresentacoes: e.apresentacoes
    .filter((a) => fichas.some((f) => f.doses.some((i) => i.conta?.apresentacao === a.id)))
    .map((a) => {
      assert(typeof a.confirmada === "boolean" && Object.values(a.porMl).every(positivo));
      return { ...campos(a, "id nome confirmada porMl obs"), fonte: fontes(a.fonte) };
    }),
  divergencias: e.divergencias
    .filter((d) => fichas.some((f) => f.divergencias.includes(d.id)))
    .map((x) => ({ ...campos(x, "id tema"), fontes: x.fontes.map(lado) })),
  incompatibilidades: e.incompatibilidades.slice(0, 3).map((x) => ({ texto: x.texto, fonte: fontes(x.fonte) })),
};
const casos = {
  doses: d.remedios.flatMap((r) =>
    r.exemplos.map((x) => ({
      id: r.id,
      ...campos(x, "indicacao pesoKg idadeMeses apresentacao bateuTeto porTomada porDia tomadas unidade"),
      volumes: x.volumes?.map((v) => campos(v, "gotas mL entregue")) ?? null,
    })),
  ),
  mesa: e.fichas.flatMap((f) => f.exemplos.map(({ entrada, saida }) => ({ id: f.id, entrada, saida }))),
};
assert(casos.doses.length === 499 && fichas.length === 33);
mkdirSync("public/calculadoras", { recursive: true });
for (const [nome, dados] of Object.entries({
  "public/calculadoras/doses": doses,
  "public/calculadoras/eletrolitos": eletrolitos,
  "nucleo/casos-mesa.test": casos,
})) {
  writeFileSync(nome + ".json", JSON.stringify(dados) + "\n");
  console.log(nome, JSON.stringify(dados).length);
}
