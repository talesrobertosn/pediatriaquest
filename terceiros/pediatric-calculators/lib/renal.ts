import type { Calculator, Values } from "./types";
import { age, creatinine, height, number, row, sex, sodium } from "./fields";

export function u25Creatinine(v: Values) {
  const base = v.sex === 1 ? 39 : 36.1;
  const k =
    v.age >= 18
      ? v.sex === 1
        ? 50.8
        : 41.4
      : base *
        (v.age < 12 ? 1.008 : v.sex === 1 ? 1.045 : 1.023) ** (v.age - 12);
  return (k * v.height) / 100 / v.creatinine;
}
export function u25Cystatin(v: Values) {
  let k: number;
  if (v.age >= 18) k = v.sex === 1 ? 77.1 : 68.3;
  else if (v.sex === 1) k = 87.2 * (v.age <= 15 ? 1.011 : 0.96) ** (v.age - 15);
  else k = 79.9 * (v.age < 12 ? 1.004 : 0.974) ** (v.age - 12);
  return k / v.cystatin;
}
const cfg = {
  category: "Kidney & electrolytes",
  version: "1.0.0",
  populations: ["Pediatric"] as Calculator["populations"],
  sources: ["niddk"],
};
const warning =
  "An indexed GFR estimate, not measured clearance or a drug-dosing recommendation. Standardized assays and stable kidney function are needed. Do not use during rapidly changing creatinine or to diagnose AKI by itself.";

export const renal: Calculator[] = [
  {
    ...cfg,
    id: "bedside-schwartz",
    title: "Bedside Schwartz eGFR",
    description:
      "The 2009 creatinine and height equation, with SI creatinine conversion.",
    keywords: ["Schwartz", "kidney", "GFR", "creatinine"],
    fields: [{ ...age, max: 18 }, height, creatinine],
    caution: `${warning} Derived primarily from children with CKD; not a neonatal equation.`,
    method:
      "eGFR mL/min/1.73 m² = 0.413 × height cm / standardized serum creatinine mg/dL. Creatinine µmol/L ÷ 88.4 = mg/dL.",
    calculate: (v) => ({
      results: [
        row(
          "Estimated GFR",
          (0.413 * v.height) / v.creatinine,
          "mL/min/1.73 m²",
          1,
        ),
      ],
    }),
  },
  {
    ...cfg,
    id: "ckid-u25",
    title: "CKiD U25 eGFR — creatinine",
    description: "Age- and sex-specific equation for ages 1–25 years.",
    keywords: ["U25", "GFR", "kidney", "Schwartz", "creatinine"],
    fields: [age, sex, height, creatinine],
    caution: `${warning} For ages 1–25, particularly mild-to-moderate CKD; consider the combined estimate when cystatin C is available.`,
    method:
      "eGFR = κ × height m / creatinine mg/dL. κ at ages 1–<12: female 36.1 × 1.008^(age−12), male 39 × 1.008^(age−12). Ages 12–<18: female 36.1 × 1.023^(age−12), male 39 × 1.045^(age−12). Ages 18–25: female 41.4, male 50.8.",
    calculate: (v) => ({
      results: [
        row("Creatinine-based eGFR", u25Creatinine(v), "mL/min/1.73 m²", 1),
      ],
    }),
  },
  {
    ...cfg,
    id: "ckid-u25-combined",
    title: "CKiD U25 — combined markers",
    description:
      "Show creatinine, cystatin C and their averaged eGFR together.",
    keywords: ["U25", "cystatin", "CKD", "kidney"],
    fields: [
      age,
      sex,
      height,
      creatinine,
      number("cystatin", "Standardized cystatin C", "mg/L", 0.1, 20),
    ],
    caution: `${warning} The cystatin-only equation can underestimate GFR in healthy young people; this is not a screening diagnosis.`,
    method:
      "Combined eGFR = (U25 creatinine + U25 cystatin C)/2. Cystatin eGFR = κ/cystatin mg/L. Female κ: 79.9 × 1.004^(age−12) below 12, 79.9 × 0.974^(age−12) at 12–<18, 68.3 at 18–25. Male κ: 87.2 × 1.011^(age−15) through 15, 87.2 × 0.960^(age−15) above 15–<18, 77.1 at 18–25. Creatinine coefficients are in the adjacent U25 calculator and NIDDK Table 1.",
    calculate: (v) => {
      const cr = u25Creatinine(v),
        cys = u25Cystatin(v);
      return {
        results: [
          row("Combined eGFR", (cr + cys) / 2, "mL/min/1.73 m²", 1),
          row("Creatinine estimate", cr, "mL/min/1.73 m²", 1),
          row("Cystatin C estimate", cys, "mL/min/1.73 m²", 1),
        ],
      };
    },
  },
  {
    ...cfg,
    id: "neonatal-egfr",
    title: "Term neonatal eGFR",
    description:
      "NIDDK's 0.31 height/creatinine equation for term-born infants up to four weeks old.",
    populations: ["Neonatal"],
    keywords: ["GFR", "neonatal", "creatinine", "term"],
    fields: [
      number("birthWeeks", "Gestation at birth", "weeks", 37, 42, {
        integer: true,
      }),
      number("ageDays", "Postnatal age", "days", 0, 28, { integer: true }),
      { ...height, max: 65 },
      creatinine,
    ],
    caution: `${warning} For term-born infants only, through 28 days. Not validated here for preterm infants. Early creatinine is influenced by maternal creatinine.`,
    method:
      "eGFR = 0.31 × length cm / serum creatinine mg/dL, indexed to 1.73 m². NIDDK neonatal equation; enzymatic IDMS-standardized creatinine.",
    calculate: (v) => ({
      results: [
        row(
          "Estimated neonatal GFR",
          (0.31 * v.height) / v.creatinine,
          "mL/min/1.73 m²",
          1,
        ),
      ],
    }),
  },
  {
    ...cfg,
    id: "fena",
    title: "Fractional excretion of sodium",
    description:
      "Calculate FENa from paired urine and serum sodium and creatinine.",
    populations: ["Neonatal", "Pediatric"],
    keywords: ["FENa", "sodium", "renal", "AKI"],
    fields: [
      sodium,
      creatinine,
      number("urineSodium", "Urine sodium", "mmol/L", 0, 500),
      {
        ...creatinine,
        key: "urineCreatinine",
        label: "Urine creatinine",
        min: 0.1,
        max: 1000,
      },
    ],
    sources: ["arithmetic"],
    caution:
      "A clearance ratio, not a diagnosis of pre-renal or intrinsic injury. Diuretics, sepsis, CKD and neonatal renal immaturity affect interpretation. Use paired samples and compatible units.",
    method:
      "FENa % = urine Na × serum creatinine / (serum Na × urine creatinine) × 100. Both creatinine values are converted to mg/dL; both sodium values in mmol/L.",
    calculate: (v) => ({
      results: [
        row(
          "Fractional sodium excretion",
          ((v.urineSodium * v.creatinine) / (v.sodium * v.urineCreatinine)) *
            100,
          "%",
          3,
        ),
      ],
    }),
  },
  {
    ...cfg,
    id: "feurea",
    title: "Fractional excretion of urea",
    description:
      "Use matched serum and urine urea measurements to calculate FEurea.",
    populations: ["Neonatal", "Pediatric"],
    keywords: ["FEurea", "urea", "renal", "AKI"],
    fields: [
      number("serumUrea", "Serum urea (not BUN)", "mmol/L", 0.1, 150),
      number(
        "urineUrea",
        "Urine urea (not urine urea nitrogen)",
        "mmol/L",
        0,
        3000,
      ),
      creatinine,
      {
        ...creatinine,
        key: "urineCreatinine",
        label: "Urine creatinine",
        min: 0.1,
        max: 1000,
      },
    ],
    sources: ["arithmetic"],
    caution:
      "Use matching urea analytes and units. Does not classify the cause of kidney injury; clinical context and renal maturity matter.",
    method:
      "FEurea % = urine urea × serum creatinine / (serum urea × urine creatinine) × 100.",
    calculate: (v) => ({
      results: [
        row(
          "Fractional urea excretion",
          ((v.urineUrea * v.creatinine) / v.serumUrea / v.urineCreatinine) *
            100,
          "%",
          3,
        ),
      ],
    }),
  },
  {
    ...cfg,
    id: "anion-gap",
    title: "Anion gap & albumin adjustment",
    description:
      "Potassium-excluded anion gap and a separately labeled albumin adjustment.",
    populations: ["Neonatal", "Pediatric"],
    keywords: ["acidosis", "anion", "albumin", "metabolic"],
    fields: [
      sodium,
      number("chloride", "Serum chloride", "mmol/L", 40, 180),
      number("bicarbonate", "Serum bicarbonate", "mmol/L", 1, 60),
      number("albumin", "Measured albumin", "g/dL", 0.1, 7, {
        units: [
          { label: "g/dL", factor: 1 },
          { label: "g/L", factor: 0.1 },
        ],
      }),
      number("referenceAlbumin", "Laboratory reference albumin", "g/dL", 1, 6),
    ],
    sources: ["figge"],
    caution:
      "Interpret using the laboratory's own reference interval. The albumin adjustment comes from an adult ICU study and is not presented as pediatric validation. No acidosis diagnosis is generated.",
    method:
      "AG = Na − (Cl + HCO₃), excluding potassium. Albumin-adjusted AG = AG + 2.5 × (reference albumin − measured albumin), albumin in g/dL.",
    calculate: (v) => {
      const ag = v.sodium - v.chloride - v.bicarbonate;
      return {
        results: [
          row("Anion gap — without potassium", ag, "mmol/L", 1),
          row(
            "Albumin-adjusted gap",
            ag + 2.5 * (v.referenceAlbumin - v.albumin),
            "mmol/L",
            1,
          ),
        ],
      };
    },
  },
];
