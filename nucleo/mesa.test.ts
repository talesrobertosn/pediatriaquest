import { it, expect } from "vitest";
import { calcularDose, permitida, type Remedio } from "./dosesPediatricas";
import {
  calcularItem,
  gasometria,
  calcularAnalise,
  fracaoUrinaria,
  publico,
  gaps,
  gapOsmolar,
  type Mesa,
  type Contexto,
} from "./eletrolitos";
import lista from "../public/calculadoras/doses.json";
import banco from "../public/calculadoras/eletrolitos.json";
import casos from "./casos-mesa.test.json";
const mesa = banco as Mesa;
const remedios = lista as Remedio[];
const arredonda = (x: unknown) =>
  JSON.parse(JSON.stringify(x, (_, v) => (typeof v === "number" ? +v.toFixed(4) : v)));
it.each(casos.doses)("$id · $indicacao · $pesoKg kg", (x) => {
  const r = remedios.find((r) => r.id === x.id)!,
    i = r.indicacoes.find((i) => i.nome === x.indicacao)!;
  const a = r.apresentacoes.findIndex((a) => a.descricao === x.apresentacao);
  const y = calcularDose(r, i, x.pesoKg, x.idadeMeses, true, x.tomadas, a < 0 ? undefined : a);
  expect(arredonda(y)).toMatchObject(
    arredonda({
      porTomada: x.porTomada,
      porDia: x.porDia,
      tomadas: x.tomadas,
      unidade: x.unidade,
      bateuTeto: x.bateuTeto,
      volumes: x.volumes,
    }),
  );
});
it("varre de 1 a 100 kg em décimos, por intervalo, faixa e apresentação", () => {
  expect(casos.doses.length).toBe(499);
  for (const r of remedios)
    for (const i of r.indicacoes) {
      for (const p of [NaN, -1, 0, Infinity, Number.MAX_VALUE])
        expect(calcularDose(r, i, p, 12, true)).toHaveProperty("erro");
      for (const regra of i.dose ? [i.dose] : i.faixasFixas)
        for (const t of regra.tomadas) {
          const m = Math.max(
            i.idadeMin ?? 0,
            "idadeMin" in regra ? (regra.idadeMin ?? 0) : 0,
            i.aceitaNeonato ? 0 : 1,
          );
          let anterior = 0;
          for (let j = 10; j <= 1000; j++) {
            const p = j / 10,
              y = calcularDose(r, i, p, m, true, t);
            if (y.erro) {
              if (Object.keys(y).length !== 1) throw Error(i.nome);
              continue;
            }
            if (!i.calcular || p > (i.pesoMax ?? Infinity) || !y.porTomada || y.porTomada[0] < anterior - 1e-9)
              throw Error(r.id + i.nome + p);
            anterior = y.porTomada[0];
            for (const v of y.porTomada)
              if (!(
                v > 0 &&
                v <= Math.min(i.tetoDose ?? Infinity, (i.tetoDosePorKg ?? Infinity) * p) + 1e-8 &&
                v * t <= Math.min(i.tetoDia ?? Infinity, (i.tetoDiaPorKg ?? Infinity) * p) + 1e-8
              ))
                throw Error(i.nome);
            for (let a = 0; a < r.apresentacoes.length; a++) {
              const z = calcularDose(r, i, p, m, true, t, a);
              if (!permitida(i, r.apresentacoes[a], a) && !z.erro) throw Error(r.id);
              z.volumes?.forEach((v, k) => {
                if ((v.mL != null && v.mL < 0.1) || v.entregue > Math.min(y.teto!, y.porTomada![k] * 1.05) + 1e-8)
                  throw Error(i.nome);
              });
            }
          }
        }
    }
}, 30000);
function base(id: string, peso: number): Contexto {
  const f = mesa.fichas.find((f) => f.id === id)!;
  return {
    peso,
    meses: f.publico === "rn" ? 0.2 : f.publico === "crianca" ? 60 : 360,
    confirmado: true,
    contra: false,
    contraCalcio: false,
    contraMg: false,
    materno: false,
    anuria: false,
    lactica: false,
    drc: false,
    viaoral: false,
    renal: false,
    ic: false,
    reidratado: false,
    ecg: false,
    digoxina: false,
    pretermo: false,
    produto: "kp2",
    gravidade: f.entradas.find((e) => e.id === "gravidade")?.opcoes?.at(-1) ?? "sintomático",
    caIonico: id.startsWith("hipocal") ? 0.8 : 1.25,
    caTotal: id.startsWith("hipercal") ? 14 : 7,
    albumina: 4,
    mg: id.startsWith("hiperm") ? 7 : 0.6,
    fosforo: id.startsWith("hiperf") ? 10 : 1,
    k: 4,
    ph: 6.95,
    hco3: 5,
    paco2: 23,
    arterial: true,
    suporte: true,
    cad: false,
    perda: false,
  };
}
it.each(casos.mesa)("mesa · $id · $entrada", (caso) => {
  const { id, entrada: x, saida: s } = caso as any;
  const f = mesa.fichas.find((f) => f.id === id)!;
  const conta = (nome: string, extra = {}) =>
    calcularItem(
      mesa,
      f,
      f.doses.find((i) => i.id === nome)!,
      { ...base(id, x.peso ?? 70), produto: f.doses.find((i) => i.id === nome)?.conta?.apresentacao, ...extra },
    );
  if (!s) {
    const y = { ...base(id, x.peso), ...x, gravidade: x.gravidade };
    for (const i of f.doses.filter((i) => !x.gravidade || i.id === "rn-ca-bolus"))
      expect(Object.keys(calcularItem(mesa, f, i, { ...y, produto: i.conta?.apresentacao }))).toEqual(["erro"]);
    if (x.ph || x.paco2) expect(gasometria(x, true).erro).toBeTruthy();
    return;
  }
  if ("phCalculado" in s) {
    const g = gasometria(x, true);
    if (s.bloqueado) return expect(Object.keys(g)).toEqual(["erro"]);
    expect(g.phCalculado).toBeCloseTo(s.phCalculado, 2);
    expect(g.primario).toBe(s.primario);
    if (s.misto) expect(g.misto).toBe(true);
    if (s.hco3Esperado) expect(arredonda(g.hco3Esperado)).toEqual(s.hco3Esperado);
    s.paco2Esperada?.forEach((v: number, n: number) =>
      expect(Math.abs(g.paco2Esperada![n] - v)).toBeLessThan(0.051),
    );
    const a = gaps(x.hco3, x.na, x.cl, x.albumina, x.k);
    for (const k of ["ag", "agComK", "agCorrigido", "deltaGapSoma", "deltaDelta"] as const)
      if (k in s) expect(a?.[k]).toBeCloseTo(s[k], 2);
    return;
  }
  if (x.osmMedida) return expect(gapOsmolar(x.osmMedida, x.na, x.glicose, x.ureia, x.etanol)).toEqual(s);
  if (s.caCorrigido) return expect(calcularAnalise(x).caCorrigido).toBeCloseTo(s.caCorrigido);
  if (s.produto) return expect(Math.abs(calcularAnalise(x).produto! - s.produto)).toBeLessThan(0.051);
  if (s.FECa) return expect(fracaoUrinaria(x.caU, x.caS, x.crU, x.crS, false)).toBeCloseTo(s.FECa);
  if (s.TRP) return expect(fracaoUrinaria(x.Pu, x.Ps, x.CrU, x.CrS, true)).toBeCloseTo(s.TRP, 1);
  if (
    id === "acidose-metabolica-adulto" ||
    id === "hipofosfatemia-adulto" ||
    id === "hipercalcemia-adulto" ||
    x.mLh ||
    x.g > 2
  ) {
    for (const i of f.doses.filter((i) => !i.calcular)) expect(Object.keys(conta(i.id))).toEqual(["erro"]);
    return;
  }
  if (x.hco3) {
    const y = conta("ped-bic-def", { hco3: x.hco3, paco2: 15, ph: 9 - Math.log10(360 / x.hco3) });
    return expect(y.dose).toEqual([s.mEq]);
  }
  if (x.mEq_kg) return expect(conta("ped-bic-emerg").dose).toContain(s.mEq);
  if (s.mg_dia) return expect(conta("ped-hp-al").dose).toEqual(s.mg_dia);
  if (s.mmol_dia_min) return expect(conta("ped-p-vo").dose).toEqual([s.mmol_dia_min, s.mmol_dia_max]);
  if (s.mmol_P) {
    const y = conta("ped-p-iv");
    if (x.mmol_kg > 0.16) return expect(Math.max(...y.dose!)).toBeLessThan(s.mmol_P);
    expect(y.dose).toContain(s.mmol_P);
    return expect(y.ml![y.dose!.indexOf(s.mmol_P)]).toBeCloseTo(s.mL);
  }
  if (s.mEq_dia) return expect(conta("ped-mg-mod").dose).toEqual([s.mEq_dia[0], 8]);
  if (s.UI_min) return expect(conta("ped-hca-calc").dose).toEqual([s.UI_min]);
  if (x.mL_kg && id.endsWith("crianca")) {
    expect(conta(id.startsWith("hiperc") ? "ped-hca-sf" : "ped-hmg-sf").dose).toContain(s.mL);
    if (s.furosemida_mg)
      expect(conta("ped-hca-furo", { reidratado: true }).dose).toEqual([Math.min(40, s.furosemida_mg)]);
    return;
  }
  if (s.mL_dia) {
    const y = conta(id.endsWith("rn") ? "rn-ca-manut" : "ped-ca-inf");
    expect(y.ml![0]).toBe(s.mL_dia);
    expect(y.ml![0] / 24).toBeCloseTo(s.mL_h);
    return expect(Math.round(y.calcio![0])).toBe(s.mg_Ca_dia);
  }
  const nomes: Record<string, string> = {
    "hipocalcemia-rn": "rn-ca-bolus",
    "hipocalcemia-crianca": "ped-ca-bolus",
    "hipocalcemia-adulto": "ad-ca-bolus",
    "hipomagnesemia-rn": "rn-mg",
    "hipomagnesemia-crianca": "ped-mg-ataque",
    "hipomagnesemia-adulto": "ad-mg-iv",
    "hipermagnesemia-rn": "rn-hmg-ca",
    "hipermagnesemia-crianca": "ped-hmg-ca",
    "hipermagnesemia-adulto": "ad-hmg-ca",
  };
  const y = conta(nomes[id]);
  expect(y.ml).toContain(s.mL ?? x.mL ?? s.mL_50);
  expect(y.sal).toContain(s.mg ?? s.mg_sal ?? x.g * 1000);
  if (s.minutos) expect(y.minutos).toBe(s.minutos);
  if (s.mEq) expect(y.meq!.at(-1)).toBeCloseTo(s.mEq, 1);
  if ("tetoAplicado" in s) expect(y.tetoAplicado).toBe(s.tetoAplicado);
});
it("limites de idade, recusas e tetos da mesa", () => {
  expect([28 / 30.4375, 29 / 30.4375, 216].map(publico)).toEqual(["rn", "crianca", "adulto"]);
  for (const f of mesa.fichas)
    for (const i of f.doses) {
      for (const p of [
        NaN,
        Infinity,
        0,
        -1,
        0.3,
        6.5,
        300,
        301,
        ...Array.from({ length: 150 }, (_, j) => j + 1),
      ]) {
        const x = { ...base(f.id, p), produto: i.conta?.apresentacao },
          y = calcularItem(mesa, f, i, x);
        if (!i.calcular || !f.calcular || p > (i.conta?.pesoMax ?? 300) || !(p > 0))
          expect(Object.keys(y)).toEqual(["erro"]);
        if (y.dose) expect(y.dose.every((v) => v > 0 && v <= (i.conta!.teto ?? Infinity))).toBe(true);
      }
      for (const extra of [
        { contra: true },
        { confirmado: false },
        { caIonico: 3.1 },
        { mg: Infinity },
        { ph: NaN },
      ])
        expect(Object.keys(calcularItem(mesa, f, i, { ...base(f.id, 3), ...extra }))).toEqual(["erro"]);
    }
});
it("cada conta ativa tem caminho válido e recusa frasco não confirmado", () => {
  for (const f of mesa.fichas)
    for (const i of f.doses) {
      const x = {
        ...base(f.id, f.publico === "rn" ? 3 : f.publico === "adulto" ? 70 : 20),
        produto: i.conta?.apresentacao,
        reidratado: i.id === "ped-hca-furo",
        cad: i.id === "ped-bic-cad",
      };
      if (x.cad) {
        x.ph = 6.85;
        x.paco2 = 29;
      }
      const y = calcularItem(mesa, f, i, x);
      if (!i.calcular) {
        expect(Object.keys(y)).toEqual(["erro"]);
        continue;
      }
      expect(y.erro, i.id).toBeUndefined();
      if (x.produto)
        expect(
          Object.keys(
            calcularItem(
              { ...mesa, apresentacoes: mesa.apresentacoes.map((a) => ({ ...a, confirmada: false })) },
              f,
              i,
              x,
            ),
          ),
        ).toEqual(["erro"]);
    }
});
it("travas específicas não devolvem parcelas, tempo nem volume", () => {
  const recusas: Record<string, Partial<Contexto>[]> = {
    "rn-ca-bolus": [{ gravidade: "assintomático" }, { digoxina: true }],
    "rn-mg": [{ materno: true }, { contraMg: true }],
    "ped-ca-inf": [{ peso: 51 }, { contraCalcio: true }],
    "ped-hca-sf": [{ ic: true }, { anuria: true }, { renal: undefined }],
    "ped-hca-furo": [{ reidratado: false }],
    "ped-p-iv": [{ k: 4.51 }, { k: undefined }, { renal: true }, { produto: "kp25" }, { caIonico: 0.8 }],
    "ped-hp-al": [{ drc: true }, { peso: 41 }],
    "ped-bic-def": [
      { arterial: false },
      { suporte: false },
      { caIonico: 0.9 },
      { k: 2.9 },
      { cad: true },
      { lactica: true },
    ],
    "ped-bic-cad": [{ cad: true }],
  };
  for (const f of mesa.fichas)
    for (const i of f.doses)
      for (const dados of recusas[i.id] ?? []) {
        const x = { ...base(f.id, f.publico === "rn" ? 3 : 20), produto: i.conta?.apresentacao, ...dados };
        expect(Object.keys(calcularItem(mesa, f, i, x)), i.id).toEqual(["erro"]);
      }
});
