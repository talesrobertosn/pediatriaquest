import type { Calculator } from "./types";
import {
  fio2,
  glucose,
  height,
  map,
  number,
  pao2,
  row,
  sodium,
  measuredWeight as weight,
} from "./fields";

const cfg = {
  category: "Respiratory & cardiac",
  populations: ["Neonatal", "Pediatric"] as Calculator["populations"],
  version: "1.0.0",
  sources: ["arithmetic"],
};
const spo2 = number("spo2", "Oxygen saturation (SpO₂)", "%", 50, 97, {
  help: "Saturation-based indices are not supported above 97%. Use a reliable steady-state reading.",
});
const respiratoryCaution =
  "Use simultaneous steady-state measurements and a reliable delivered FiO₂. These indices alone do not diagnose ARDS or decide escalation. PALICC-2 excludes perinatal lung disease from PARDS criteria.";
export const physiology: Calculator[] = [
  {
    ...cfg,
    id: "oxygenation-index",
    title: "Oxygenation index (OI)",
    description:
      "Combine inspired oxygen, mean airway pressure and arterial oxygen tension.",
    keywords: ["OI", "oxygen", "ventilation", "PICU", "NICU"],
    fields: [fio2, map, pao2],
    sources: ["palicc"],
    caution: respiratoryCaution,
    method:
      "OI = FiO₂ as percent × mean airway pressure cmH₂O / arterial PaO₂ mmHg. If FiO₂ is entered as a fraction, it is multiplied by 100 once.",
    calculate: (v) => ({
      results: [row("Oxygenation index", (v.fio2 * v.map) / v.pao2, "", 2)],
    }),
  },
  {
    ...cfg,
    id: "oxygen-saturation-index",
    title: "Oxygen saturation index (OSI)",
    description:
      "A saturation-based index when a suitable arterial oxygen measurement is unavailable.",
    keywords: ["OSI", "SpO2", "ventilation", "oxygen"],
    fields: [fio2, map, spo2],
    sources: ["palicc"],
    caution: `${respiratoryCaution} SpO₂ must be at most 97%; do not substitute saturation into the OI calculation.`,
    method:
      "OSI = FiO₂ as percent × mean airway pressure cmH₂O / SpO₂ as percent.",
    calculate: (v) => ({
      results: [
        row("Oxygen saturation index", (v.fio2 * v.map) / v.spo2, "", 2),
      ],
    }),
  },
  {
    ...cfg,
    id: "pf-ratio",
    title: "PaO₂ / FiO₂ ratio",
    description:
      "Arterial oxygen tension divided by the inspired oxygen fraction.",
    keywords: ["PF", "P/F", "PaO2", "oxygenation"],
    fields: [fio2, pao2],
    sources: ["palicc"],
    caution: respiratoryCaution,
    method: "P/F ratio = arterial PaO₂ mmHg / (FiO₂ percent / 100).",
    calculate: (v) => ({
      results: [row("P/F ratio", v.pao2 / (v.fio2 / 100), "mmHg", 1)],
    }),
  },
  {
    ...cfg,
    id: "sf-ratio",
    title: "SpO₂ / FiO₂ ratio",
    description:
      "Saturation-to-oxygen ratio with the saturation limit enforced.",
    keywords: ["SF", "S/F", "saturation", "oxygenation"],
    fields: [fio2, spo2],
    sources: ["palicc"],
    caution: respiratoryCaution,
    method:
      "S/F ratio = SpO₂ percent / (FiO₂ percent / 100). Valid input domain here: SpO₂ 50–97%.",
    calculate: (v) => ({
      results: [row("S/F ratio", v.spo2 / (v.fio2 / 100), "", 1)],
    }),
  },
  {
    ...cfg,
    id: "qtc",
    title: "Corrected QT interval",
    description:
      "See Bazett and Fridericia side by side from measured QT and heart rate.",
    keywords: ["ECG", "EKG", "QTc", "Bazett", "Fridericia"],
    fields: [
      number("qt", "Measured QT interval", "ms", 100, 800),
      number("heartRate", "Heart rate", "beats/min", 20, 300),
    ],
    sources: ["qtc"],
    caution:
      "Confirm the measured QT and rhythm manually. Fixed corrections can mislead at high or low heart rates; no diagnostic cutoff or normal/abnormal label is applied, particularly in neonates.",
    method:
      "RR seconds = 60 / heart rate. QTcB ms = QT ms / √RR seconds. QTcF ms = QT ms / cube-root(RR seconds).",
    calculate: (v) => ({
      results: [
        row("Bazett QTc", v.qt / Math.sqrt(60 / v.heartRate), "ms", 0),
        row("Fridericia QTc", v.qt / Math.cbrt(60 / v.heartRate), "ms", 0),
        row("RR interval", 60 / v.heartRate, "seconds", 3),
      ],
    }),
  },
  {
    ...cfg,
    id: "mean-arterial-pressure",
    title: "Estimated mean arterial pressure",
    description:
      "Estimate MAP and pulse pressure from systolic and diastolic blood pressure.",
    keywords: ["MAP", "blood pressure", "BP", "pulse pressure"],
    fields: [
      number("systolic", "Systolic pressure", "mmHg", 20, 260),
      number("diastolic", "Diastolic pressure", "mmHg", 5, 180),
    ],
    validate: (v) =>
      v.diastolic >= v.systolic
        ? {
            diastolic:
              "Diastolic pressure must be lower than systolic pressure.",
          }
        : {},
    caution:
      "The one-third pulse-pressure approximation may be inaccurate with tachycardia or abnormal waveforms. A monitor's time-integrated MAP can differ. This is not a pediatric blood-pressure percentile.",
    method:
      "Estimated MAP = diastolic + (systolic − diastolic) / 3. Pulse pressure = systolic − diastolic.",
    calculate: (v) => ({
      results: [
        row("Estimated MAP", (v.systolic + 2 * v.diastolic) / 3, "mmHg", 1),
        row("Pulse pressure", v.systolic - v.diastolic, "mmHg", 1),
      ],
    }),
  },
  {
    ...cfg,
    id: "minute-ventilation",
    title: "Tidal & minute ventilation",
    description:
      "Normalize measured tidal volume to weight and calculate minute ventilation.",
    keywords: ["tidal", "minute", "ventilation", "Vt", "respiratory"],
    fields: [
      weight,
      number("tidal", "Measured tidal volume", "mL", 0.1, 2000),
      number("rate", "Respiratory rate", "breaths/min", 1, 200),
    ],
    caution:
      "Arithmetic only, not a ventilator prescription. Measured expired volume, leaks, dead space, mode and patient effort affect interpretation.",
    method:
      "Vt mL/kg = measured tidal mL / kg. Minute ventilation L/min = tidal mL × breaths/min / 1000.",
    calculate: (v) => ({
      results: [
        row("Tidal volume per kg", v.tidal / v.weight, "mL/kg", 2),
        row("Minute ventilation", (v.tidal * v.rate) / 1000, "L/min", 3),
      ],
    }),
  },
  {
    ...cfg,
    id: "body-surface-area",
    title: "Body surface area",
    description: "Mosteller BSA from measured length/height and weight.",
    category: "Growth & nutrition",
    keywords: ["BSA", "Mosteller", "surface area"],
    fields: [weight, height],
    sources: ["mosteller"],
    caution:
      "BSA is an estimate. Use the equation specified by the relevant treatment protocol; this tool does not calculate a medicine dose.",
    method: "BSA m² = √(height cm × weight kg / 3600).",
    calculate: (v) => ({
      results: [
        row(
          "Body surface area",
          Math.sqrt((v.height * v.weight) / 3600),
          "m²",
          3,
        ),
      ],
    }),
  },
  {
    ...cfg,
    id: "bmi",
    title: "Body mass index",
    description:
      "Calculate BMI; open a pediatric growth reference for age- and sex-specific interpretation.",
    category: "Growth & nutrition",
    populations: ["Pediatric"],
    keywords: ["BMI", "growth", "weight", "height"],
    fields: [
      weight,
      { ...height, min: 50 },
      number("age", "Age", "years", 2, 20),
    ],
    caution:
      "For ages 2–20. Adult BMI categories do not apply. BMI percentile and z-score require an age/sex growth reference; use the linked CDC tool in Specialist resources.",
    method: "BMI kg/m² = weight kg / (height cm / 100)².",
    calculate: (v) => ({
      results: [
        row("Body mass index", v.weight / (v.height / 100) ** 2, "kg/m²", 2),
      ],
    }),
  },
  {
    ...cfg,
    id: "weight-change",
    title: "Weight change from baseline",
    description:
      "Weight gained or lost in grams and as a percentage of the starting weight.",
    category: "Growth & nutrition",
    keywords: ["newborn", "weight loss", "birth weight", "weight gain"],
    fields: [
      weight,
      {
        ...weight,
        key: "baseline",
        label: "Baseline / birth weight",
        help: "Use the measured weight at the start of the comparison interval.",
      },
    ],
    caution:
      "This is a change from the entered baseline, not a NEWT percentile or feeding assessment. Newborn weight-loss interpretation depends on age in hours, delivery, feeding and clinical findings.",
    method:
      "Change g = (current kg − baseline kg) × 1000. Change % = (current − baseline) / baseline × 100. A minus sign means loss.",
    calculate: (v) => ({
      results: [
        row("Weight change", (v.weight - v.baseline) * 1000, "g", 1),
        row(
          "Change from baseline",
          ((v.weight - v.baseline) / v.baseline) * 100,
          "%",
          2,
        ),
      ],
    }),
  },
  {
    ...cfg,
    id: "growth-velocity",
    title: "Weight growth velocity",
    description:
      "Exponential g/kg/day and absolute g/day between two measurements.",
    category: "Growth & nutrition",
    keywords: ["Patel", "growth", "velocity", "g/kg/day", "nutrition"],
    fields: [
      {
        ...weight,
        key: "initial",
        label: "Initial weight",
        help: "Measured weight at the start of the interval.",
      },
      {
        ...weight,
        key: "final",
        label: "Final weight",
        help: "Measured weight at the end of the interval.",
      },
      number("days", "Elapsed time between measurements", "days", 0.1, 365),
    ],
    sources: ["patel"],
    caution:
      "The exponential method was studied in VLBW premature infants. Early fluid shifts or short intervals can dominate weight change; no growth-adequacy category is generated.",
    method:
      "Exponential velocity g/kg/day = 1000 × ln(final kg / initial kg) / elapsed days. Absolute velocity g/day = (final kg − initial kg) × 1000 / elapsed days.",
    calculate: (v) => ({
      results: [
        row(
          "Exponential growth velocity",
          (1000 * Math.log(v.final / v.initial)) / v.days,
          "g/kg/day",
          2,
        ),
        row(
          "Absolute weight change per day",
          ((v.final - v.initial) * 1000) / v.days,
          "g/day",
          1,
        ),
      ],
    }),
  },
  {
    ...cfg,
    id: "absolute-cell-counts",
    title: "Absolute neutrophil & lymphocyte counts",
    description:
      "Convert a differential percentage to absolute counts, including bands in ANC.",
    category: "Hematology",
    keywords: ["ANC", "ALC", "CBC", "neutropenia", "lymphocyte"],
    fields: [
      number("wbc", "White cell count", "×10⁹/L", 0, 500),
      number("neutrophils", "Segmented neutrophils", "%", 0, 100),
      number("bands", "Bands", "%", 0, 100),
      number("lymphocytes", "Lymphocytes", "%", 0, 100),
    ],
    validate: (v) =>
      v.neutrophils + v.bands + v.lymphocytes > 100
        ? {
            neutrophils:
              "These differential percentages cannot sum to more than 100%.",
          }
        : {},
    caution:
      "Enter segmented neutrophils excluding bands. If the lab's reported neutrophil percentage already includes bands, enter bands as 0. Interpret with age-specific laboratory ranges.",
    method:
      "ANC ×10⁹/L = WBC × (segmented neutrophils % + bands %) / 100. ALC ×10⁹/L = WBC × lymphocytes % / 100. Multiply ×10⁹/L by 1000 for cells/µL.",
    calculate: (v) => ({
      results: [
        row(
          "Absolute neutrophil count",
          v.wbc * (v.neutrophils + v.bands) * 10,
          "cells/µL",
          0,
        ),
        row(
          "Absolute lymphocyte count",
          v.wbc * v.lymphocytes * 10,
          "cells/µL",
          0,
        ),
      ],
    }),
  },
  {
    ...cfg,
    id: "corrected-reticulocytes",
    title: "Corrected reticulocyte percentage",
    description:
      "Adjust the reticulocyte percentage for the measured hematocrit relative to a supplied reference.",
    category: "Hematology",
    keywords: ["reticulocyte", "anemia", "hematocrit"],
    fields: [
      number("retic", "Measured reticulocytes", "%", 0, 50),
      number("hct", "Patient hematocrit", "%", 5, 80),
      number(
        "referenceHct",
        "Age-appropriate reference hematocrit",
        "%",
        20,
        65,
      ),
    ],
    caution:
      "Supply the age-appropriate laboratory reference. This is corrected reticulocyte percentage, not the reticulocyte production index; no maturation factor is assumed.",
    method:
      "Corrected reticulocyte % = measured reticulocyte % × patient Hct / reference Hct.",
    calculate: (v) => ({
      results: [
        row(
          "Corrected reticulocyte percentage",
          (v.retic * v.hct) / v.referenceHct,
          "%",
          2,
        ),
      ],
    }),
  },
  {
    ...cfg,
    id: "effective-osmolality",
    title: "Calculated effective osmolarity",
    description:
      "Sodium and glucose contribution to effective osmolarity (tonicity), excluding urea.",
    category: "Kidney & electrolytes",
    keywords: ["tonicity", "osmolarity", "glucose", "sodium"],
    fields: [sodium, glucose],
    caution:
      "Calculated tonicity is not measured osmolality or an osmolar gap. This formula excludes urea and unmeasured osmoles; it does not define a treatment target or correction rate.",
    method:
      "Calculated effective osmolarity mOsm/L = 2 × sodium mmol/L + glucose mmol/L. Glucose mg/dL / 18 converts to mmol/L.",
    calculate: (v) => ({
      results: [
        row(
          "Calculated effective osmolarity",
          2 * v.sodium + v.glucose,
          "mOsm/L",
          1,
        ),
      ],
    }),
  },
];
