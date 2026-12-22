import { describe, expect, it } from "vitest";
import exemplos from "./exemplos-livros.json";
import { calcularDose, droga, escreverDose, escreverVolume, linhasPara } from "./doses.js";
import type { Uso } from "./doses.js";
import { anestesicosLocais, drogas } from "./drogas.js";
import { pontosFrequencia } from "./escoresLivros.js";
import { idadeCapurro } from "./escoresArtigos.js";
import { EM_CONFERENCIA, ferramentaPorId as publicada, ferramentas as publicadas, ferramentasComConferencia as ferramentas } from "./registro.js";
const ferramentaPorId = (id: string) => ferramentas.find((f) => f.id === id);
import { maximoAnestesico, mlPorHora } from "./sedacao.js";
import { atropina, CENARIOS } from "./sequencia.js";
import type { Resultado, Valores } from "./tipos.js";
import { calibres, diametro, diametroPrematuro, linhaUsp, profundidadeNeonatal } from "./tubo.js";
import { arredondar, arredondarParaBaixo, escreverFaixa } from "./validar.js";

const calc = (id: string, v: Valores): Resultado => ferramentaPorId(id)!.calcular(v);
const linha = (r: Resultado, rotulo: string) => {
  const l = r.linhas.find((x) => x.rotulo === rotulo);
  return l && `${l.valor} ${l.unidade ?? ""}`.trim();
};
const num = (t: string) => Number(t.replace(",", "."));

const nih = (v: Valores) => calc("asma-nih", { anos: 5, fr: 20, spo2: "p1", ausculta: "p1", retracao: "p1", dispneia: "p1", ...v });
const wood = (p: number[]) => calc("asma-wood", Object.fromEntries(["cianose", "ruido", "musculatura", "consciencia", "sibilo"].map((id, i) => [id, "p" + p[i]])));
const ITENS_PAS = ferramentaPorId("pas")!.entradas;
const pas = (...ids: string[]) => calc("pas", Object.fromEntries(ITENS_PAS.map((e) => [e.id, ids.includes(e.id)])));

describe("exemplos numéricos da especificação", () => {
  const vistos = new Set<string>();
  const doses = exemplos.filter((e) => e.calculadora.startsWith("dose: "));
  it.each(doses)("$calculadora, $entrada", ({ calculadora, entrada, resultado }) => {
    vistos.add(calculadora + entrada);
    const d = drogas.find((x) => x.nome === calculadora.slice(6))!;
    const peso = num(entrada.match(/^([\d,]+) kg/)![1]!);
    const uso: Uso = entrada.endsWith("intubação") ? "intubacao" : "sedacao";
    const via = entrada.replace(/^[\d,]+ kg, /, "").replace(/, (intubação|sedação, analgesia ou antídoto)$/, "");
    const l = linhasPara(d.id, uso, { peso, meses: 60 }).find((x) => x.via === via)!;
    const dose = calcularDose(l, peso);
    const [esperado, volume] = resultado.split("; com ");
    expect(escreverDose(dose) + (dose.comTeto ? " (com teto)" : "")).toBe(esperado);
    if (volume) {
      const [conc, ml] = volume.split("/mL, ");
      const a = d.apresentacoes.find((x) => `${x.concentracao} ${x.unidade}` === conc + "/mL")!;
      expect(escreverVolume(dose, a)).toBe(ml);
    }
  });

  it.each(exemplos.filter((e) => e.calculadora.startsWith("anestésico local")))("$calculadora, $entrada", ({ calculadora, entrada, resultado }) => {
    vistos.add(calculadora + entrada);
    const a = anestesicosLocais.find((x) => calculadora.endsWith(x.nome))!;
    const base: Valores = { peso: num(entrada), anestesico: a.id, vasoconstritor: entrada.includes("com adrenalina") ? "com" : "sem", recemNascido: false };
    base.peso = num(entrada.split(" ")[0]!);
    const partes = resultado.split("; ");
    expect(linha(calc("anestesico-local", base), "Dose máxima")).toBe(partes[0]!.replace("máximo ", ""));
    for (const p of partes.slice(1)) {
      const [ml, conc] = p.split(" a ") as [string, string];
      expect(linha(calc("anestesico-local", { ...base, ["concentracao-" + a.id]: conc }), "Volume máximo a " + conc)).toBe(ml);
    }
  });

  it.each(exemplos.filter((e) => e.calculadora.startsWith("infusão")))("$calculadora, $entrada", ({ calculadora, entrada, resultado }) => {
    vistos.add(calculadora + entrada);
    const r = calc("sedacao-analgesia", { peso: num(entrada.split(" ")[0]!), anos: 5, droga: "dexmedetomidina", solucao: "4" });
    expect(linha(r, "Infusão contínua")).toBe(resultado);
  });

  it.each(exemplos.filter((e) => e.calculadora.startsWith("tubo")))("$calculadora, $entrada", ({ calculadora, entrada, resultado }) => {
    vistos.add(calculadora + entrada);
    const n = parseInt(entrada);
    if (calculadora === "tubo no prematuro") {
      expect(resultado).toContain(`${String(diametroPrematuro(n)).replace(".", ",")} mm`);
      const r = calc("tubo-traqueal", { faixa: "recem-nascido", ig: n });
      expect(JSON.stringify(r.secoes)).toContain(resultado.split(" mm")[0] + " mm");
      return;
    }
    const tipo = calculadora === "tubo com cuff" ? "com" : "sem";
    const r = calc("tubo-traqueal", { faixa: "crianca", anos: n });
    const [, di, cm] = resultado.match(/^([\d,]+) mm; marca no lábio ([\d,]+) cm$/)!;
    expect(num(linha(r, `Tubo ${tipo} balonete`)!.split(" ")[0]!)).toBe(num(di!));
    expect(linha(r, `Marca no lábio, ${tipo} balonete`)).toBe(cm + " cm");
  });

  it("escores: NIH, Wood e PAS", () => {
    const a = nih({ anos: 5, fr: 33, spo2: "p2", ausculta: "p2", retracao: "p1", dispneia: "p2" });
    expect([linha(a, "Total"), a.interpretacao]).toEqual(["9 de 15", "Pelo escore: moderado."]);
    const b = nih({ anos: 8, fr: 36, spo2: "p3", ausculta: "p3", retracao: "p3", dispneia: "p2" });
    expect([linha(b, "Total"), b.interpretacao]).toEqual(["14 de 15", "Pelo escore: grave."]);
    expect(wood([1, 1, 1, 1, 2])).toMatchObject({ linhas: [{ valor: "6" }], interpretacao: "Insuficiência respiratória." });
    expect(wood([2, 2, 2, 1, 1])).toMatchObject({ linhas: [{ valor: "8" }], interpretacao: "Falência respiratória." });
    const c = pas("vomitos", "febre", "sensibilidade");
    expect(linha(c, "Total")).toBe("4 de 10");
    expect(c.interpretacao).toMatch(/Tratado 2025: necessária investigação.*SOPERJ 2023: risco moderado/);
    const d = pas("vomitos", "anorexia", "migracao", "sensibilidade", "percussao");
    expect(linha(d, "Total")).toBe("7 de 10");
    expect(d.interpretacao).toMatch(/Tratado 2025: necessária investigação.*SOPERJ 2023: risco alto/);
    for (const e of exemplos) if (/^(asma|pas)/.test(e.calculadora)) vistos.add(e.calculadora + e.entrada);
  });

  it("nenhum exemplo ficou sem teste", () => expect(vistos.size).toBe(exemplos.length));
});

describe("arredondamento", () => {
  it("2 casas a partir de 1, 3 casas abaixo de 1, sem resíduo binário", () => {
    expect(arredondar(1.2 * 12)).toBe(14.4);
    expect(arredondar(1.005)).toBe(1.01);
    expect(arredondar(0.0464)).toBe(0.046);
    expect(arredondar(0.0465)).toBe(0.047);
    expect(escreverFaixa(2, 2)).toBe("2");
  });
  it("dose máxima vai sempre para baixo", () => {
    expect(arredondarParaBaixo(1.119)).toBe(1.11);
    expect(arredondarParaBaixo(0.1 * 3 * 10)).toBe(3);
    expect(arredondarParaBaixo(0.9999)).toBe(0.999);
  });
});

describe("tubo traqueal", () => {
  const rn = (v: Valores) => calc("tubo-traqueal", { faixa: "recem-nascido", ...v });
  const cr = (anos: number, meses?: number) => calc("tubo-traqueal", { faixa: "crianca", anos, ...(meses === undefined ? {} : { meses }) });

  it("com balonete vem primeiro", () => {
    expect(cr(4).linhas.map((l) => l.rotulo)).toEqual(["Tubo com balonete", "Marca no lábio, com balonete", "Tubo sem balonete", "Marca no lábio, sem balonete", "Lâmina"]);
  });
  it("tabela até 2 anos e fórmula acima", () => {
    expect(diametro(1)).toMatchObject({ com: 3, sem: 3.5 });
    expect(diametro(11)).toMatchObject({ com: 3, sem: 3.5 });
    expect(diametro(12)).toMatchObject({ com: 3.5, sem: 4 });
    expect(diametro(24)).toMatchObject({ com: 3.5, sem: 4, daFormula: false });
    expect(diametro(25)).toMatchObject({ com: 4, sem: 4.5, daFormula: true });
  });
  it("empate mostra os dois calibres vizinhos", () => {
    expect(calibres(4.75)).toEqual([4.5, 5]);
    expect(calibres(5.25)).toEqual([5, 5.5]);
    expect(calibres(5)).toEqual([5]);
    expect(linha(cr(5), "Tubo com balonete")).toBe("4,5 ou 5,0 mm");
    expect(linha(cr(5), "Marca no lábio, com balonete")).toBe("13,5 ou 15 cm");
  });
  it("lâmina pela idade e aviso acima de 10 anos", () => {
    expect([1, 5, 6, 11, 12, 47, 48, 95, 96, 131].map((m) => linhaUsp(m)!.lamina)).toEqual(
      ["1 reta", "1 reta", "1 reta ou curva", "1 reta ou curva", "1 curva", "1 curva", "2 curva", "2 curva", "2 a 3 curva", "2 a 3 curva"]);
    expect(linhaUsp(132)).toBeUndefined();
    expect(linha(cr(11), "Lâmina")).toBeUndefined();
    expect(cr(11).avisos.join()).toContain("até 10 anos");
  });
  it("recém-nascido: cada linha da tabela e as profundidades", () => {
    const tubo = (ig: number) => linha(rn({ ig }), "Tubo, diâmetro interno");
    expect([27, 28, 33, 34, 35, 38, 39].map(tubo)).toEqual(["2,5 mm", "3,0 mm", "3,0 mm", "3,0 ou 3,5 mm", "3,5 mm", "3,5 mm", "3,5 ou 4,0 mm"]);
    expect([23, 24, 25, 26, 27, 29, 30, 32, 33, 34, 35, 37, 38, 40, 41, 42].map(profundidadeNeonatal)).toEqual([5.5, 5.5, 6, 6, 6.5, 6.5, 7, 7, 7.5, 7.5, 8, 8, 8.5, 8.5, 9, 9]);
  });
  it("34 semanas: o peso desempata; peso e idade discordantes mostram as duas linhas", () => {
    expect(linha(rn({ ig: 34, pesoNascer: 1800 }), "Tubo, diâmetro interno")).toBe("3,0 mm");
    expect(linha(rn({ ig: 34, pesoNascer: 2200 }), "Tubo, diâmetro interno")).toBe("3,5 mm");
    const r = rn({ ig: 27, pesoNascer: 1200 });
    expect(linha(r, "Tubo, diâmetro interno")).toBe("2,5 ou 3,0 mm");
    expect(r.avisos[0]).toContain("linhas diferentes");
  });
  it("só com o peso não inventa a profundidade", () => {
    const r = rn({ pesoNascer: 900 });
    expect(linha(r, "Tubo, diâmetro interno")).toBe("2,5 mm");
    expect(linha(r, "Marca no lábio superior")).toBeUndefined();
  });
  it("entradas fora da faixa", () => {
    expect(rn({}).erros.geral).toBeTruthy();
    expect(rn({ ig: 22 }).erros.ig).toContain("23 a 42");
    expect(rn({ ig: 43 }).ok).toBe(false);
    expect(cr(0, 0).erros.meses).toContain("Recém-nascido");
    expect(cr(1).erros.meses).toBeTruthy();
    expect(cr(19).erros.anos).toBeTruthy();
    expect(cr(4.5).erros.anos).toContain("inteiro");
  });
  it("não usa a fórmula impressa sem parênteses", () => expect(JSON.stringify(cr(6))).not.toContain("16 +"));
});

describe("sequência rápida", () => {
  const base: Valores = { peso: 12, anos: 3, cenario: "normal", alergiaPropofol: false, porfiria: false, sepse: false, bloqueador: "rocuronio" };
  const semContra: Valores = { queimadura: false, trauma: false, hiperpotassemia: false, outraContraSucc: false };
  const succ = (v: Valores = {}) => calc("sequencia-rapida", { ...base, bloqueador: "succinilcolina", ...semContra, ...v });

  it("onze etapas, na ordem", () => {
    const titulos = calc("sequencia-rapida", base).secoes!.map((s) => s.titulo);
    expect(titulos.slice(0, 11).map((t) => parseInt(t))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });
  it("mostra só os sedativos do cenário e o bloqueador escolhido", () => {
    for (const [id, c] of Object.entries(CENARIOS)) {
      const r = calc("sequencia-rapida", { ...base, cenario: id });
      expect(r.linhas.map((l) => l.rotulo)).toEqual([...c.drogas, "rocuronio"].map((d) => droga(d).nome));
    }
  });
  it("mL só aparece depois da escolha da ampola", () => {
    const sem = calc("sequencia-rapida", base);
    expect(JSON.stringify(sem.secoes)).not.toContain('"volume"');
    const com = calc("sequencia-rapida", { ...base, "ampola-midazolam": "a1" });
    expect(linha(com, "Midazolam")).toBe("1,2 a 4,8 mg (1,2 a 4,8 mL)");
    expect(linha(calc("sequencia-rapida", { ...base, "ampola-midazolam": "a0" }), "Midazolam")).toBe("1,2 a 4,8 mg (0,24 a 0,96 mL)");
  });
  it("atropina: as duas regras abaixo de 5 kg, uma só a partir de 5 kg", () => {
    expect(atropina(3)).toMatchObject({ comMinimo: 0.1, divergem: true });
    expect(atropina(3).semMinimo).toBeCloseTo(0.06);
    expect(atropina(4.9).divergem).toBe(true);
    expect(atropina(5).divergem).toBe(false);
    const item = (peso: number) => calc("sequencia-rapida", { ...base, peso }).secoes![4]!.itens![0]!;
    expect(item(3).valor).toBe("0,06 mg (sem mínimo) ou 0,1 mg (com mínimo)");
    expect(item(3).fonte).toMatch(/110.*51.*1176/);
    expect(item(5).valor).toBe("0,1 mg");
    expect(item(50).valor).toBe("1 mg");
    expect(item(51).notas.join()).toContain("Máximo de 1 mg");
  });
  it("succinilcolina: faixa muda aos 10 kg e o alerta aparece sempre", () => {
    expect(linha(succ({ peso: 9.9 }), "Succinilcolina")).toBe("9,9 a 19,8 mg");
    expect(linha(succ({ peso: 10 }), "Succinilcolina")).toBe("10 a 15 mg");
    expect(succ().alertas!.join()).toContain("queimadura");
    expect(JSON.stringify(succ().secoes)).toContain("48 a 72 horas");
  });
  it.each(["queimadura", "trauma", "hiperpotassemia", "outraContraSucc"])("succinilcolina não é calculada com %s", (campo) => {
    const r = succ({ [campo]: true });
    expect(r.ok).toBe(true);
    expect(linha(r, "Succinilcolina")).toBeUndefined();
    const item = r.secoes![7]!.itens![0]!;
    expect(item.valor).toBeUndefined();
    expect(JSON.stringify(item)).not.toMatch(/mg/);
  });
  it("succinilcolina não é calculada nos cenários de trauma craniano e cobra as quatro respostas", () => {
    for (const cenario of ["tce", "leve-com-tce"]) expect(linha(succ({ cenario }), "Succinilcolina")).toBeUndefined();
    const r = calc("sequencia-rapida", { ...base, bloqueador: "succinilcolina" });
    expect(Object.keys(r.erros).sort()).toEqual(["hiperpotassemia", "outraContraSucc", "queimadura", "trauma"]);
  });
  it("cetamina: mostra a divergência sem bloquear e bloqueia antes de 3 meses", () => {
    const r = calc("sequencia-rapida", { ...base, cenario: "asma" });
    expect(linha(r, "Cetamina (quetamina)")).toBe("12 a 48 mg");
    expect(JSON.stringify(r.secoes)).toContain("os livros discordam");
    const novo = { ...base, cenario: "asma", peso: 5, anos: 0 };
    expect(linha(calc("sequencia-rapida", { ...novo, meses: 2 }), "Cetamina (quetamina)")).toBeUndefined();
    expect(linha(calc("sequencia-rapida", { ...novo, meses: 3 }), "Cetamina (quetamina)")).toBe("5 a 20 mg");
  });
  it("contraindicações de etomidato, propofol e tiopental tiram a dose", () => {
    expect(linha(calc("sequencia-rapida", { ...base, cenario: "grave", sepse: true }), "Etomidato")).toBeUndefined();
    expect(linha(calc("sequencia-rapida", { ...base, alergiaPropofol: true }), "Propofol")).toBeUndefined();
    expect(linha(calc("sequencia-rapida", { ...base, porfiria: true }), "Tiopental")).toBeUndefined();
  });
  it("etomidato para em 20 mg, com a origem do teto", () => {
    const r = calc("sequencia-rapida", { ...base, cenario: "tce", peso: 80 });
    expect(linha(r, "Etomidato")).toBe("16 a 20 mg");
    expect(JSON.stringify(r.secoes)).toContain("p. 1563");
  });
  it("midazolam na hipotensão grave traz o alerta junto do resultado", () => {
    expect(calc("sequencia-rapida", { ...base, cenario: "grave" }).alertas!.join()).toContain("dose baixa");
    expect(calc("sequencia-rapida", base).alertas).toEqual([]);
  });
  it("cateter nasal muda com a idade", () => {
    const fluxo = (v: Valores) => calc("sequencia-rapida", { ...base, ...v }).secoes![3]!.texto;
    expect(fluxo({ anos: 0, meses: 11 })).toContain("5 L/min");
    expect(fluxo({ anos: 1 })).toContain("10 L/min");
    expect(fluxo({ anos: 7 })).toContain("10 L/min");
    expect(fluxo({ anos: 8 })).toContain("15 L/min");
  });
  it("peso fora da faixa e o início suspeito do tiopental", () => {
    expect(calc("sequencia-rapida", { ...base, peso: 0.9 }).erros.peso).toContain("1 a 100 kg");
    expect(calc("sequencia-rapida", { ...base, peso: 101 }).ok).toBe(false);
    const t = JSON.stringify(calc("sequencia-rapida", base).secoes);
    expect(t).not.toContain("2 a 5 s");
    expect(t).toContain("menos de 30 s");
  });
});

describe("sedação e analgesia", () => {
  const s = (id: string, peso: number, v: Valores = {}) => calc("sedacao-analgesia", { peso, anos: 5, droga: id, ...v });

  it("morfina: idade de 6 meses e dose fixa a partir de 50 kg", () => {
    expect(linha(s("morfina", 6, { anos: 0, meses: 5 }), "Morfina, IV")).toBe("0,15 a 0,18 mg");
    expect(linha(s("morfina", 6, { anos: 0, meses: 6 }), "Morfina, IV ou IM")).toBe("0,3 a 1,2 mg");
    expect(linha(s("morfina", 49.9), "Morfina, IV ou IM")).toBe("2,5 a 9,98 mg");
    expect(linha(s("morfina", 50), "Morfina, IV")).toBe("5 a 10 mg");
  });
  it("fentanil: por peso até 50 kg, fixa acima", () => {
    expect(linha(s("fentanil", 50), "Fentanil, IV ou IM")).toBe("50 a 100 mcg");
    expect(linha(s("fentanil", 51), "Fentanil, IV")).toBe("25 a 50 mcg");
  });
  it("naloxona: 20 kg dá 2 mg pelos dois caminhos", () => {
    expect(s("naloxona", 20).linhas[0]!.valor).toBe("2 mg");
    expect(s("naloxona", 21).linhas[0]!.valor).toBe("2 mg");
  });
  it("tramadol: teto só na via oral, alerta abaixo de 12 anos e bloqueio em convulsivos", () => {
    const r = s("tramadol", 60, { anos: 11, convulsivo: false });
    expect(r.linhas.map((l) => l.valor)).toEqual(["60 a 100 mg", "60 a 120 mg"]);
    expect(r.alertas!.join()).toContain("12 anos");
    expect(s("tramadol", 60, { anos: 12, convulsivo: false }).alertas!.join()).not.toContain("Menores de 12");
    expect(s("tramadol", 20, { convulsivo: true }).linhas).toEqual([]);
  });
  it("bloqueios por idade e contraindicação", () => {
    expect(s("cetamina", 5, { anos: 0, meses: 2 }).linhas).toEqual([]);
    expect(s("cetorolaco", 6, { anos: 0, meses: 5 }).linhas).toEqual([]);
    expect(s("cetorolaco", 8, { anos: 0, meses: 6 }).linhas[0]!.valor).toBe("4 a 8 mg");
    expect(s("propofol", 20, { alergiaPropofol: true }).linhas).toEqual([]);
    expect(s("etomidato", 20, { sepse: true }).linhas).toEqual([]);
    expect(s("flumazenil", 20, { malEpileptico: true }).linhas).toEqual([]);
  });
  it("volume só na via injetável", () => {
    const r = s("midazolam", 12, { "ampola-midazolam": "a0" });
    expect(linha(r, "Midazolam, IV")).toBe("0,6 a 1,2 mg (0,12 a 0,24 mL)");
    for (const via of ["VO", "nasal", "retal"]) expect(linha(r, "Midazolam, " + via)).not.toContain("mL");
  });
  it("infusão: por hora e por minuto; vazão só com a solução informada", () => {
    expect(mlPorHora(0.5, 10, 4)).toBe(1.25);
    expect(mlPorHora(1, 10, 4, true)).toBe(150);
    expect(linha(s("dexmedetomidina", 10), "Infusão contínua")).toBeUndefined();
  });
  it("não mistura mg e mcg no volume", () => {
    const dose = calcularDose(linhasPara("fentanil", "sedacao", { peso: 10, meses: 60 })[0]!, 10);
    expect(() => escreverVolume(dose, droga("midazolam").apresentacoes[0]!)).toThrow();
  });
  it("todas as drogas da lista calculam com fonte e página", () => {
    for (const o of ferramentaPorId("sedacao-analgesia")!.entradas.find((e) => e.id === "droga")!.opcoes!) {
      const r = s(o.id, 20, { alergiaPropofol: false, sepse: false, convulsivo: false, malEpileptico: false });
      expect(r.linhas.length).toBeGreaterThan(0);
      for (const i of r.secoes![0]!.itens!) expect(i.fonte).toMatch(/p\. \d/);
      expect(JSON.stringify(r)).not.toMatch(/[\u2013\u2014]|NaN|undefined|Infinity/);
    }
  });
});

describe("dados das drogas", () => {
  it("faixas coerentes e todas com página", () => {
    for (const d of drogas) for (const l of [...d.intubacao, ...d.sedacao, ...d.infusao]) {
      expect(l.fonte.pagina).toBeGreaterThan(0);
      const [a, b] = l.fixa ?? [l.min!, l.max!];
      expect(a).toBeGreaterThan(0);
      expect(b).toBeGreaterThanOrEqual(a);
    }
  });
  it("as suspeitas de erro não entraram", () => {
    expect(droga("midazolam").infusao.some((l) => l.max === 2)).toBe(false);
    expect(droga("cetorolaco").sedacao.some((l) => l.fonte.livro === "sbp2")).toBe(false);
    expect(droga("tiopental").intubacao[0]!.inicio).toBeUndefined();
    expect(droga("propofol").infusao).toEqual([]);
  });
});

describe("anestésico local", () => {
  it("bupivacaína cai pela metade no recém-nascido", () => {
    expect(maximoAnestesico("bupivacaina", 3, false, true)).toBe(3);
    expect(linha(calc("anestesico-local", { peso: 3, anestesico: "bupivacaina", vasoconstritor: "sem", recemNascido: true }), "Dose máxima")).toBe("3 mg");
    expect(calc("anestesico-local", { peso: 3, anestesico: "bupivacaina", vasoconstritor: "sem" }).erros.recemNascido).toBeTruthy();
  });
  it("o volume nunca passa do máximo e ignora concentração de outra droga", () => {
    const r = calc("anestesico-local", { peso: 7.77, anestesico: "lidocaina", vasoconstritor: "com", "concentracao-lidocaina": "2%" });
    expect(linha(r, "Volume máximo a 2%")).toBe("2,71 mL");
    expect(calc("anestesico-local", { peso: 10, anestesico: "ropivacaina", vasoconstritor: "sem", "concentracao-lidocaina": "1%" }).linhas).toHaveLength(1);
  });
});

describe("escores: bordas", () => {
  it("PAS: extremos, limites e divergência em 3 e 7", () => {
    expect(pas().interpretacao).toMatch(/negativo.*risco baixo/);
    expect(linha(pas(...ITENS_PAS.map((e) => e.id)), "Total")).toBe("10 de 10");
    expect(pas("vomitos", "anorexia").alertas).toBeUndefined();
    const tres = pas("vomitos", "sensibilidade");
    expect(tres.interpretacao).toMatch(/negativo.*risco moderado/);
    expect(tres.alertas).toHaveLength(1);
    expect(pas("vomitos", "anorexia", "sensibilidade", "percussao").alertas).toBeUndefined();
    expect(pas("vomitos", "anorexia", "febre", "migracao", "sensibilidade", "percussao").interpretacao).toMatch(/sugestivo.*risco alto/);
  });
  it("NIH: cortes da frequência em cada idade", () => {
    const t = (anos: number, frs: number[]) => frs.map((fr) => pontosFrequencia(anos, fr));
    expect(t(2, [34, 35, 39, 40])).toEqual([1, 2, 2, 3]);
    expect(t(3, [34, 35])).toEqual([1, 2]);
    expect(t(4, [30, 31, 35, 36])).toEqual([1, 2, 2, 3]);
    expect(t(12, [26, 27, 30, 31])).toEqual([1, 2, 2, 3]);
    expect(t(13, [23, 24, 27, 28])).toEqual([1, 2, 2, 3]);
  });
  it("NIH: faixas, o 11 como limite e o pico de fluxo no lugar do escore", () => {
    const p = (...x: number[]) => nih({ fr: [20, 33, 40][x[0]! - 1]!, spo2: "p" + x[1], ausculta: "p" + x[2], retracao: "p" + x[3], dispneia: "p" + x[4] });
    expect(p(1, 1, 1, 1, 1).interpretacao).toContain("leve");
    expect(p(2, 2, 1, 1, 1).interpretacao).toContain("leve");
    expect(p(2, 2, 2, 1, 1).interpretacao).toContain("moderado");
    expect(p(2, 2, 2, 2, 2).interpretacao).toBe("Pelo escore: moderado.");
    const onze = p(3, 2, 2, 2, 2);
    expect(onze.interpretacao).toContain("limite");
    expect(onze.alertas).toHaveLength(1);
    expect(p(3, 3, 2, 2, 2).interpretacao).toBe("Pelo escore: grave.");
    expect(nih({ picoFluxo: 71 }).interpretacao).toContain("escore: leve. Pelo");
    expect(nih({ picoFluxo: 70 }).interpretacao).toContain("escore: moderado. Pelo");
    expect(nih({ picoFluxo: 50 }).interpretacao).toContain("escore: moderado. Pelo");
    expect(nih({ picoFluxo: 49 }).interpretacao).toContain("escore: grave. Pelo");
    expect(nih({ anos: 1 }).ok).toBe(false);
  });
  it("Wood: 5 não tem nome no livro, 7 e 10", () => {
    expect(wood([1, 1, 1, 1, 1]).interpretacao).toContain("não nomeia");
    expect(wood([2, 2, 1, 1, 1]).interpretacao).toContain("Insuficiência");
    expect(wood([2, 2, 2, 2, 2])).toMatchObject({ linhas: [{ valor: "10" }], interpretacao: "Falência respiratória." });
  });
});

describe("escores com fonte de fora dos livros", () => {
  const ITENS = ["orelha", "glandula", "areola", "pele", "pregas"];
  const capurro = (...p: number[]) => calc("capurro-somatico", Object.fromEntries(ITENS.map((id, i) => [id, "p" + p[i]])));
  const alv = (...ids: string[]) => calc("alvarado", Object.fromEntries(ferramentaPorId("alvarado")!.entradas.map((e) => [e.id, ids.includes(e.id)])));
  const pram = (p: number[], anos = 5) => calc("pram", { anos, ...Object.fromEntries(["supraesternal", "escalenos", "entradaDeAr", "sibilos", "saturacao"].map((id, i) => [id, "p" + p[i]])) });
  const leituras = (r: Resultado) => r.linhas.map((l) => l.valor);

  it("Capurro somático: os dois exemplos da ficha", () => {
    expect(leituras(capurro(8, 10, 10, 10, 5))).toEqual(["35 semanas e 2 dias", "247", "43"]);
    expect(leituras(capurro(24, 10, 15, 15, 20))).toEqual(["41 semanas e 1 dia", "288", "84"]);
  });
  it("Capurro somático: extremos e os dias em que o AIDPI diverge", () => {
    expect(leituras(capurro(0, 0, 0, 0, 0))[0]).toBe("29 semanas e 1 dia");
    expect(leituras(capurro(24, 15, 15, 20, 20))).toEqual(["42 semanas e 4 dias", "298", "94"]);
    expect(idadeCapurro(53)).toEqual({ dias: 257, semanas: 36, resto: 5 });
    expect(idadeCapurro(54)).toEqual({ dias: 258, semanas: 36, resto: 6 });
    expect(idadeCapurro(55)).toEqual({ dias: 259, semanas: 37, resto: 0 });
    const r = capurro(8, 10, 10, 10, 15); // 53
    expect(r.alertas!.join()).toContain("36 semanas e 5 dias");
    expect(calc("capurro-somatico", { orelha: "p5" }).erros.orelha).toBeTruthy();
  });
  it("Alvarado: os dois exemplos da ficha", () => {
    const a = alv("anorexia", "nauseas", "defesa", "temperatura");
    expect([a.linhas[0]!.valor, a.interpretacao]).toEqual(["5", "Compatível com apendicite: observar e reavaliar."]);
    const b = alv("migracao", "anorexia", "defesa", "descompressao", "leucocitose", "desvio");
    expect([b.linhas[0]!.valor, b.interpretacao]).toEqual(["8", "Apendicite provável."]);
  });
  it("Alvarado: limites, sem conduta de alta, e PAS antes na lista", () => {
    expect(alv("defesa", "leucocitose").interpretacao).toContain("não dá nome");
    expect(alv("defesa", "leucocitose", "migracao", "anorexia").interpretacao).toContain("Compatível");
    expect(alv("defesa", "leucocitose", "migracao", "anorexia", "nauseas").interpretacao).toBe("Apendicite provável.");
    const todos = ferramentaPorId("alvarado")!.entradas.map((e) => e.id);
    expect(alv(...todos.filter((id) => id !== "desvio"))).toMatchObject({ linhas: [{ valor: "9" }], interpretacao: "Apendicite muito provável." });
    expect(alv(...todos).linhas[0]!.valor).toBe("10");
    expect(JSON.stringify(alv())).not.toMatch(/\balta\b/);
    const ids = ferramentas.map((f) => f.id);
    expect(ids.indexOf("pas")).toBeLessThan(ids.indexOf("alvarado"));
  });
  it("PRAM: os dois exemplos da ficha", () => {
    expect(leituras(pram([0, 2, 1, 1, 1]))).toEqual(["5", "moderada", "moderada"]);
    expect(leituras(pram([2, 2, 2, 2, 1]))).toEqual(["9", "grave", "grave"]);
  });
  it("PRAM: as duas leituras em cada limite, e a idade validada", () => {
    expect(leituras(pram([0, 0, 0, 0, 0]))).toEqual(["0", "sem nome", "leve"]);
    expect(leituras(pram([0, 0, 1, 1, 1]))).toEqual(["3", "leve", "leve"]);
    expect(leituras(pram([0, 2, 1, 1, 0]))).toEqual(["4", "moderada", "leve"]);
    expect(pram([0, 2, 1, 1, 0]).alertas).toHaveLength(1);
    const oito = pram([2, 2, 2, 2, 0]);
    expect(leituras(oito)).toEqual(["8", "sem faixa", "moderada"]);
    expect(oito.alertas!.join()).toContain("grave");
    expect(leituras(pram([2, 2, 3, 3, 2]))).toEqual(["12", "grave", "grave"]);
    expect(pram([0, 0, 0, 0, 0], 1).erros.anos).toContain("2 a 17");
    expect(pram([0, 0, 0, 0, 0], 18).ok).toBe(false);
  });
  it("só as três avisam que a tabela não está nos livros", () => {
    expect(ferramentas.filter((f) => f.fonteExterna).map((f) => f.id)).toEqual(["capurro-somatico", "alvarado", "pram"]);
  });
});

describe("calculadoras em conferência", () => {
  it("não aparecem no site nem abrem por endereço direto", () => {
    for (const id of EM_CONFERENCIA) {
      expect(ferramentaPorId(id)).toBeDefined();
      expect(publicada(id)).toBeUndefined();
      expect(publicadas.map((f) => f.id)).not.toContain(id);
    }
  });
});
