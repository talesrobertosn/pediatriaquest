import type { Values } from "./types";

// Hand-worked dimensional/reference examples, not expectations computed by the implementation.
export const examples: Record<
  string,
  { input: Values; expected: Record<string, number | string> }
> = {
  "newborn-worksheet": {
    input: { weight: 1.2, gestation: 30, birthWeight: 1.2, stump: 1 },
    expected: {
      "Uncuffed ETT internal diameter — weight guide": "3.0",
      "Oral ETT mark at upper lip — gestation table": 7,
      "UVC mark including measured stump": 8.3,
      "High UAC mark including measured stump": 13.6,
    },
  },
  "neonatal-airway": {
    input: { weight: 0.75, gestation: 26 },
    expected: { "Oral ETT mark at upper lip — gestation table": 6 },
  },
  "umbilical-lines": {
    input: { birthWeight: 1.5, stump: 1 },
    expected: {
      "UVC / UAC calibre — UNC initial weight guide": 3.5,
      "UVC estimate from abdominal wall": 7.75,
      "High UAC mark including measured stump": 14.5,
    },
  },
  "corrected-age": {
    input: { weeks: 28, days: 3, elapsed: 100 },
    expected: {
      "Postmenstrual age": "42 weeks 5 days",
      "Corrected age": "2 weeks 5 days",
    },
  },
  "partial-exchange": {
    input: { weight: 3, birthWeeks: 38, hct: 75 },
    expected: { "Calculated exchange volume": 90, "Volume per kg": 30 },
  },
  "maintenance-fluids": {
    input: { weight: 25, ageDays: 2000, percent: 100 },
    expected: {
      "Daily method — adjusted": 1600,
      "Daily method divided by 24": 66.66666666666667,
      "4–2–1 method — adjusted": 65,
    },
  },
  "daily-fluid-target": {
    input: { weight: 1.2, target: 120 },
    expected: { "Daily volume": 144, "Hourly rate": 6 },
  },
  "remaining-iv-fluids": {
    input: { weight: 2, target: 120, feeds: 100, other: 20 },
    expected: {
      "Remaining daily IV allowance": 120,
      "Equivalent hourly allowance": 5,
    },
  },
  "glucose-infusion-rate": {
    input: { weight: 1, concentration: 10, rate: 3.6 },
    expected: { "Glucose infusion rate": 6, "Glucose delivered": 8.64 },
  },
  "target-gir": {
    input: { weight: 1, concentration: 10, gir: 6 },
    expected: { "Required pump rate": 3.6, "Equivalent fluid volume": 86.4 },
  },
  "combined-gir": {
    input: {
      weight: 1,
      concentration: 10,
      rate: 3.6,
      concentration2: 5,
      rate2: 1.2,
    },
    expected: { "Total IV glucose infusion rate": 7 },
  },
  "urine-output": {
    input: { weight: 2, volume: 12, hours: 6 },
    expected: { "Urine output": 1 },
  },
  "fluid-balance": {
    input: { admissionWeight: 10, intake: 2000, output: 1500 },
    expected: { "Net fluid balance": 500, "Fluid accumulation": 5 },
  },
  "weight-based-deficit": {
    input: { weight: 9.5, previous: 10 },
    expected: { "Measured weight loss": 5, "Assumed fluid deficit": 500 },
  },
  "feed-volumes": {
    input: { weight: 2, target: 120, feeds: 8 },
    expected: { "Volume per feed": 30, "Total enteral volume": 240 },
  },
  "milk-energy": {
    input: { weight: 2, volume: 300, density: 80 },
    expected: { "Energy intake": 120, "Daily calories": 240 },
  },
  "inotrope-infusion": {
    input: { weight: 2, drug: 1, dose: 5, mass: 30, finalVolume: 50 },
    expected: {
      "Final concentration": 600,
      "Calculated pump rate": 1,
      "Infusion fluid contribution": 12,
    },
  },
  "infusion-dose-check": {
    input: { weight: 2, rate: 1, mass: 30, finalVolume: 50 },
    expected: { "Delivered dose": 5 },
  },
  "weight-based-dose": {
    input: { weight: 10, dose: 15, concentration: 25, maximum: 500 },
    expected: { "Amount per dose": 150, "Liquid volume per dose": 6 },
  },
  "divided-daily-dose": {
    input: {
      weight: 10,
      dailyDose: 30,
      doses: 3,
      concentration: 20,
      maximum: 500,
    },
    expected: {
      "Total daily amount": 300,
      "Amount per dose": 100,
      "Volume per dose": 5,
    },
  },
  "bsa-dose": {
    input: { weight: 36, height: 100, dose: 25 },
    expected: { "Body surface area": 1, "Uncapped dose amount": 25 },
  },
  dilution: {
    input: { stock: 10, target: 2, finalVolume: 50 },
    expected: { "Stock volume": 10, "Diluent volume": 40 },
  },
  "iv-drop-rate": {
    input: { volume: 100, minutes: 60, factor: 20 },
    expected: {
      "Calculated drop rate": 33.33333333333333,
      "Nearest whole-drop rate": 33,
      "Equivalent pump rate": 100,
    },
  },
  "prescribed-transfusion": {
    input: { weight: 3, volumeKg: 15, hours: 3 },
    expected: { "Total prescribed volume": 45, "Calculated infusion rate": 15 },
  },
  "bedside-schwartz": {
    input: { age: 10, height: 100, creatinine: 0.5 },
    expected: { "Estimated GFR": 82.6 },
  },
  "ckid-u25": {
    input: { age: 12, sex: 1, height: 100, creatinine: 0.5 },
    expected: { "Creatinine-based eGFR": 78 },
  },
  "ckid-u25-combined": {
    input: { age: 18, sex: 0, height: 150, creatinine: 1, cystatin: 1 },
    expected: {
      "Creatinine estimate": 62.1,
      "Cystatin C estimate": 68.3,
      "Combined eGFR": 65.2,
    },
  },
  "neonatal-egfr": {
    input: { birthWeeks: 38, ageDays: 7, height: 50, creatinine: 0.5 },
    expected: { "Estimated neonatal GFR": 31 },
  },
  fena: {
    input: { sodium: 140, creatinine: 1, urineSodium: 70, urineCreatinine: 50 },
    expected: { "Fractional sodium excretion": 1 },
  },
  feurea: {
    input: {
      serumUrea: 5,
      urineUrea: 100,
      creatinine: 1,
      urineCreatinine: 100,
    },
    expected: { "Fractional urea excretion": 20 },
  },
  "anion-gap": {
    input: {
      sodium: 140,
      chloride: 105,
      bicarbonate: 20,
      albumin: 2,
      referenceAlbumin: 4,
    },
    expected: {
      "Anion gap — without potassium": 15,
      "Albumin-adjusted gap": 20,
    },
  },
  "oxygenation-index": {
    input: { fio2: 50, map: 12, pao2: 60 },
    expected: { "Oxygenation index": 10 },
  },
  "oxygen-saturation-index": {
    input: { fio2: 50, map: 12, spo2: 90 },
    expected: { "Oxygen saturation index": 6.666666666666667 },
  },
  "pf-ratio": { input: { fio2: 50, pao2: 60 }, expected: { "P/F ratio": 120 } },
  "sf-ratio": { input: { fio2: 50, spo2: 90 }, expected: { "S/F ratio": 180 } },
  qtc: {
    input: { qt: 400, heartRate: 60 },
    expected: { "Bazett QTc": 400, "Fridericia QTc": 400, "RR interval": 1 },
  },
  "mean-arterial-pressure": {
    input: { systolic: 90, diastolic: 60 },
    expected: { "Estimated MAP": 70, "Pulse pressure": 30 },
  },
  "minute-ventilation": {
    input: { weight: 10, tidal: 60, rate: 20 },
    expected: { "Tidal volume per kg": 6, "Minute ventilation": 1.2 },
  },
  "body-surface-area": {
    input: { weight: 36, height: 100 },
    expected: { "Body surface area": 1 },
  },
  bmi: {
    input: { weight: 20, height: 100, age: 6 },
    expected: { "Body mass index": 20 },
  },
  "weight-change": {
    input: { weight: 2.7, baseline: 3 },
    expected: { "Weight change": -300, "Change from baseline": -10 },
  },
  "growth-velocity": {
    input: { initial: 1, final: 2, days: 10 },
    expected: {
      "Exponential growth velocity": 69.31471805599453,
      "Absolute weight change per day": 100,
    },
  },
  "absolute-cell-counts": {
    input: { wbc: 5, neutrophils: 30, bands: 2, lymphocytes: 50 },
    expected: {
      "Absolute neutrophil count": 1600,
      "Absolute lymphocyte count": 2500,
    },
  },
  "corrected-reticulocytes": {
    input: { retic: 4, hct: 20, referenceHct: 40 },
    expected: { "Corrected reticulocyte percentage": 2 },
  },
  "effective-osmolality": {
    input: { sodium: 140, glucose: 10 },
    expected: { "Calculated effective osmolarity": 290 },
  },
};
