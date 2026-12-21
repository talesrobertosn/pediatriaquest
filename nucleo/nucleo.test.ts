import { describe, expect, it } from "vitest";
import { ferramentaPorId, ferramentas } from "./registro.js";
import type { Valores } from "./tipos.js";

const calc = (id: string, valores: Valores) => {
  const f = ferramentaPorId(id);
  if (!f) throw new Error("sem ferramenta " + id);
  return f.calcular(valores);
};
const linhas = (id: string, valores: Valores) => calc(id, valores).linhas.map((l) => `${l.valor} ${l.unidade ?? ""}`.trim());

describe("registro", () => {
  it("tem identificadores únicos e nasce com revisão pendente", () => {
    const ids = ferramentas.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of ferramentas) {
      expect(f.revisao).toBe("pendente");
      expect(f.origem.pasta.startsWith("terceiros/")).toBe(true);
    }
  });

  it("não tem emoji nem travessão nos textos", () => {
    const texto = JSON.stringify(ferramentas);
    expect(/[\u2013\u2014]/.test(texto)).toBe(false);
    expect(/\p{Extended_Pictographic}/u.test(texto)).toBe(false);
  });

  it("recusa campo em branco em todas as ferramentas", () => {
    for (const f of ferramentas) {
      const r = f.calcular({});
      expect(r.ok).toBe(false);
      expect(Object.keys(r.erros).length).toBeGreaterThan(0);
    }
  });
});

describe("escores", () => {
  const apgar = (t: string, v: [string, string, string, string, string]) =>
    calc("apgar", { assessment_time: t, heart_rate: v[0], respiratory_effort: v[1], muscle_tone: v[2], reflex_irritability: v[3], color: v[4] });

  it("Apgar: soma e faixa só no 5º minuto", () => {
    const dez = apgar("five_minutes", ["at_least_100", "good_cry", "active_motion", "vigorous_response", "completely_pink"]);
    expect(dez.linhas[0]).toEqual({ rotulo: "Total", valor: "10", unidade: "de 10" });
    expect(dez.interpretacao).toContain("tranquilizador");
    const zero = apgar("five_minutes", ["absent", "absent", "flaccid", "none", "blue_pale"]);
    expect(zero.linhas[0]?.valor).toBe("0");
    expect(zero.interpretacao).toContain("baixo");
    const cinco = apgar("five_minutes", ["below_100", "slow_irregular", "some_flexion", "grimace", "pink_body_blue_extremities"]);
    expect(cinco.linhas[0]?.valor).toBe("5");
    expect(cinco.interpretacao).toContain("moderadamente");
    const umMinuto = apgar("one_minute", ["below_100", "slow_irregular", "some_flexion", "grimace", "pink_body_blue_extremities"]);
    expect(umMinuto.linhas[0]?.valor).toBe("5");
    expect(umMinuto.interpretacao).toBeUndefined();
  });

  it("os pontos mostrados nas opções batem com a soma do motor", () => {
    for (const id of ["apgar", "silverman-andersen", "westley"]) {
      const f = ferramentaPorId(id)!;
      for (const extremo of ["min", "max"] as const) {
        const valores: Valores = {};
        let esperado = 0;
        for (const e of f.entradas) {
          const pontuadas = (e.opcoes ?? []).filter((o) => o.pontos !== undefined);
          if (!pontuadas.length) {
            valores[e.id] = id === "apgar" ? "five_minutes" : e.opcoes![0]!.id;
            continue;
          }
          const escolhida = pontuadas.reduce((a, b) => ((extremo === "max" ? b.pontos! > a.pontos! : b.pontos! < a.pontos!) ? b : a));
          valores[e.id] = escolhida.id;
          esperado += escolhida.pontos!;
        }
        expect(f.calcular(valores).linhas[0]?.valor).toBe(String(esperado));
      }
    }
  });

  it("Silverman-Andersen: 0 leve, 5 moderado, 10 grave", () => {
    const s = (n: number) =>
      calc("silverman-andersen", {
        thoracoabdominal_movement: "thoracoabdominal_movement_" + n,
        intercostal_retractions: "intercostal_retractions_" + n,
        xiphoid_retraction: "xiphoid_retraction_" + n,
        nasal_flaring: "nasal_flaring_" + n,
        expiratory_grunt: "expiratory_grunt_" + n
      });
    expect(s(0).interpretacao).toContain("leve");
    expect(s(1).linhas[0]?.valor).toBe("5");
    expect(s(1).interpretacao).toContain("moderado");
    expect(s(2).linhas[0]).toEqual({ rotulo: "Total", valor: "10", unidade: "de 10" });
    expect(s(2).interpretacao).toContain("grave");
  });

  it("Westley: limites das faixas", () => {
    const w = (v: Valores) => calc("westley", { level_of_consciousness: "normal", cyanosis: "absent", stridor: "absent", air_entry: "normal", retractions: "none", ...v });
    expect(w({ stridor: "at_rest" }).interpretacao).toContain("leve"); // 2
    expect(w({ stridor: "at_rest", air_entry: "decreased" }).interpretacao).toContain("moderado"); // 3
    expect(w({ stridor: "at_rest", air_entry: "markedly_decreased", retractions: "severe" }).interpretacao).toContain("moderado"); // 7
    expect(w({ cyanosis: "with_agitation", stridor: "at_rest", air_entry: "markedly_decreased" }).interpretacao).toContain("grave"); // 8
    const maximo = w({ level_of_consciousness: "disoriented", cyanosis: "at_rest", stridor: "at_rest", air_entry: "markedly_decreased", retractions: "severe" });
    expect(maximo.linhas[0]).toEqual({ rotulo: "Total", valor: "17", unidade: "de 17" });
    expect(maximo.interpretacao).toContain("iminente");
  });
});

describe("PECARN", () => {
  const base: Valores = {
    initial_gcs: 15,
    blunt_head_trauma: true,
    presentation_within_24h: true,
    trivial_mechanism_only: false,
    penetrating_trauma: false,
    known_brain_tumor: false,
    preexisting_neurologic_disorder_complicating_assessment: false,
    prior_neuroimaging_before_transfer: false,
    ventricular_shunt: false,
    bleeding_disorder: false,
    altered_mental_status_or_gcs_less_than_15: false,
    severe_mechanism: false
  };
  const menor: Valores = { ...base, age_months: 10, palpable_skull_fracture: false, non_frontal_scalp_hematoma: false, loss_of_consciousness_5_seconds_or_more: false, abnormal_behavior_per_parent: false };
  const maior: Valores = { ...base, age_months: 60, signs_of_basilar_skull_fracture: false, history_of_loss_of_consciousness: false, history_of_vomiting: false, severe_headache: false };

  it.each([
    ["age_months", 4.2], ["age_months", -1], ["age_months", 216], ["age_months", "15"],
    ["initial_gcs", 14.4], ["initial_gcs", 2], ["initial_gcs", 16], ["initial_gcs", Infinity]
  ] as const)("rejeita %s inválido com erro no próprio campo (%s)", (campo, valor) => {
    for (const [id, dados] of [["pecarn-menor-2", menor], ["pecarn-2-ou-mais", maior]] as const) {
      const r = calc(id, { ...dados, [campo]: valor });
      expect(r.ok).toBe(false);
      expect(r.erros[campo]).toBeTruthy();
      expect(r.interpretacao).toBeUndefined();
    }
  });

  it("preserva os extremos de idade cadastrados e delega a elegibilidade ao motor", () => {
    expect(calc("pecarn-menor-2", { ...menor, age_months: 0 }).ok).toBe(true);
    expect(calc("pecarn-2-ou-mais", { ...maior, age_months: 215 }).ok).toBe(true);
    expect(calc("pecarn-menor-2", { ...menor, initial_gcs: 3 }).erros.geral).toContain("Fora da população");
  });

  it("menor de 2 anos: nenhum, intermediário e maior risco", () => {
    expect(calc("pecarn-menor-2", menor).interpretacao).toContain("Nenhum preditor");
    const inter = calc("pecarn-menor-2", { ...menor, non_frontal_scalp_hematoma: true });
    expect(inter.interpretacao).toContain("intermediário");
    expect(inter.criterios).toEqual(["Hematoma de couro cabeludo não frontal"]);
    const alto = calc("pecarn-menor-2", { ...menor, palpable_skull_fracture: true, severe_mechanism: true });
    expect(alto.interpretacao).toContain("maior risco");
    expect(alto.criterios).toEqual(["Fratura de crânio palpável", "Mecanismo grave"]);
  });

  it("2 anos ou mais: nenhum, intermediário e maior risco", () => {
    expect(calc("pecarn-2-ou-mais", maior).interpretacao).toContain("Nenhum preditor");
    expect(calc("pecarn-2-ou-mais", { ...maior, history_of_vomiting: true }).interpretacao).toContain("intermediário");
    expect(calc("pecarn-2-ou-mais", { ...maior, signs_of_basilar_skull_fracture: true }).interpretacao).toContain("maior risco");
  });

  it("recusa quem está fora da população da regra", () => {
    expect(calc("pecarn-menor-2", { ...menor, age_months: 24 }).erros.geral).toContain("Fora da população");
    expect(calc("pecarn-2-ou-mais", { ...maior, age_months: 23 }).erros.geral).toContain("Fora da população");
    expect(calc("pecarn-menor-2", { ...menor, ventricular_shunt: true }).ok).toBe(false);
    expect(calc("pecarn-menor-2", { ...menor, initial_gcs: 13 }).ok).toBe(false);
    expect(calc("pecarn-2-ou-mais", { ...maior, presentation_within_24h: false }).ok).toBe(false);
  });
});

describe("contas", () => {
  it("hidratação de manutenção: casos conferidos à mão", () => {
    // 8 kg: 800 mL/dia; 4 x 8 = 32 mL/h
    expect(linhas("hidratacao-manutencao", { weight: 8, ageDays: 300, percent: 100 })).toEqual(["800 mL/dia", "33,33 mL/h", "32 mL/h"]);
    // 10 kg: 1.000 mL/dia; 40 mL/h
    expect(linhas("hidratacao-manutencao", { weight: 10, ageDays: 400, percent: 100 })).toEqual(["1.000 mL/dia", "41,67 mL/h", "40 mL/h"]);
    // 15 kg: 1.000 + 250 = 1.250 mL/dia; 40 + 10 = 50 mL/h
    expect(linhas("hidratacao-manutencao", { weight: 15, ageDays: 1200, percent: 100 })).toEqual(["1.250 mL/dia", "52,08 mL/h", "50 mL/h"]);
    // 25 kg: 1.000 + 500 + 100 = 1.600 mL/dia; 40 + 20 + 5 = 65 mL/h
    expect(linhas("hidratacao-manutencao", { weight: 25, ageDays: 2500, percent: 100 })).toEqual(["1.600 mL/dia", "66,67 mL/h", "65 mL/h"]);
    // 80 kg: tetos de 2.400 mL/dia e 100 mL/h
    expect(linhas("hidratacao-manutencao", { weight: 80, ageDays: 5500, percent: 100 })).toEqual(["2.400 mL/dia", "100 mL/h", "100 mL/h"]);
    // 20 kg a 50%: metade de 1.500 e de 60
    expect(linhas("hidratacao-manutencao", { weight: 20, ageDays: 2000, percent: 50 })).toEqual(["750 mL/dia", "31,25 mL/h", "30 mL/h"]);
  });

  it("hidratação de manutenção: recusa recém-nascido e peso fora da faixa", () => {
    expect(calc("hidratacao-manutencao", { weight: 3.2, ageDays: 10, percent: 100 }).erros.ageDays).toContain("Fora da faixa");
    expect(calc("hidratacao-manutencao", { weight: 2, ageDays: 60, percent: 100 }).erros.weight).toContain("Fora da faixa");
    expect(calc("hidratacao-manutencao", { weight: 10, ageDays: 60.5, percent: 100 }).erros.ageDays).toContain("inteiro");
  });

  it("taxa de infusão de glicose: 10% a 10 mL/h em 3 kg", () => {
    // 10 x 10 / (6 x 3) = 5,556 mg/kg/min; 10 g/dL x 10 mL/h x 24 h = 24 g/dia
    expect(linhas("taxa-infusao-glicose", { weight: 3, concentration: 10, rate: 10 })).toEqual(["5,556 mg/kg/min", "24 g/dia"]);
    // 12,5% a 6 mL/h em 1,5 kg: 75 / 9 = 8,333
    expect(linhas("taxa-infusao-glicose", { weight: 1.5, concentration: 12.5, rate: 6 })[0]).toBe("8,333 mg/kg/min");
  });

  it("superfície corporal e IMC", () => {
    // raiz(100 x 16 / 3.600) = 0,667
    expect(linhas("superficie-corporal", { weight: 16, height: 100 })).toEqual(["0,667 m²"]);
    // 20 / 1,1² = 16,53
    expect(linhas("imc", { weight: 20, height: 110, age: 6 })).toEqual(["16,53 kg/m²"]);
    expect(calc("imc", { weight: 20, height: 110, age: 1 }).erros.age).toContain("Fora da faixa");
  });

  it("recusa texto onde se espera número", () => {
    expect(calc("imc", { weight: "20", height: 110, age: 6 }).erros.weight).toContain("número");
  });
});
