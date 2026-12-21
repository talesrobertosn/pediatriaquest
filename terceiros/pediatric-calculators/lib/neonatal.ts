import type { Calculator, Values } from "./types";
import { birthWeight, number, row, measuredWeight as weight } from "./fields";

export const airwayBands = [
  { min: 23, max: 25, low: 0.5, high: 0.6, depth: 5.5 },
  { min: 25, max: 27, low: 0.7, high: 0.8, depth: 6 },
  { min: 27, max: 30, low: 0.9, high: 1, depth: 6.5 },
  { min: 30, max: 33, low: 1.1, high: 1.4, depth: 7 },
  { min: 33, max: 35, low: 1.5, high: 1.8, depth: 7.5 },
  { min: 35, max: 38, low: 1.9, high: 2.4, depth: 8 },
  { min: 38, max: 41, low: 2.5, high: 3.1, depth: 8.5 },
  { min: 41, max: 44, low: 3.2, high: 4.2, depth: 9 },
];
const gestation = number(
  "gestation",
  "Corrected gestation",
  "completed weeks",
  23,
  43,
  {
    integer: true,
    help: "Gestation at birth plus postnatal age; enter completed weeks, not a decimal.",
  },
);
const stump = number("stump", "Measured cord-stump length", "cm", 0, 5, {
  help: "Enter 0 only when measuring from the abdominal wall. This length is added once.",
});
const neonatalWeight = { ...weight, max: 6 };

export function airway(v: Values) {
  const band = airwayBands.find(
    (b) => v.gestation >= b.min && v.gestation < b.max,
  )!;
  const diameter =
    v.weight < 1
      ? "2.5"
      : v.weight < 2
        ? "3.0"
        : v.weight <= 3
          ? "3.5"
          : "3.5–4.0";
  // Published ranges are accompanying guides, not continuous weight cutoffs.
  const outside = v.weight < band.low || v.weight > band.high;
  return {
    results: [
      row("Uncuffed ETT internal diameter — weight guide", diameter, "mm"),
      row(
        "Oral ETT mark at upper lip — gestation table",
        outside ? "Needs individual assessment" : band.depth,
        outside ? "" : "cm",
        1,
        `Table band: ${band.min}–${band.max - 1} weeks, accompanying weight ${band.low}–${band.high} kg; tabulated depth ${band.depth} cm.`,
      ),
    ],
    warnings: outside
      ? [
          "Weight and corrected gestation do not match the same ANZCOR table row. A numeric insertion recommendation is withheld; review the source table and assess individually.",
        ]
      : [],
  };
}

function lines(v: Values) {
  return {
    results: [
      row(
        "UVC / UAC calibre — UNC initial weight guide",
        v.birthWeight <= 1.5 ? 3.5 : 5,
        "Fr",
        1,
        "Individualize to the infant and catheter design. For ELBW infants who cannot accommodate 3.5 Fr, the source discusses a 2.5 Fr UAC.",
      ),
      row(
        "UVC estimate from abdominal wall",
        1.5 * v.birthWeight + 5.5,
        "cm",
        1,
      ),
      row(
        "UVC mark including measured stump",
        1.5 * v.birthWeight + 5.5 + v.stump,
        "cm",
        1,
      ),
      row(
        "High UAC estimate from abdominal wall",
        3 * v.birthWeight + 9,
        "cm",
        1,
      ),
      row(
        "High UAC mark including measured stump",
        3 * v.birthWeight + 9 + v.stump,
        "cm",
        1,
      ),
    ],
  };
}
const accessCaution =
  "Procedural estimates only. Confirm catheter tips with imaging before use; these are central UVC and high UAC estimates, not low emergency UVC placement. Catheter calibre depends on the device and local neonatal protocol.";
const airwayCaution =
  "For trained neonatal teams. Confirm tracheal placement with clinical response and exhaled CO₂; confirm depth with imaging. The table does not establish that intubation is indicated. No rule-of-six substitution for very small infants.";
const lineMethod =
  "UNC NCCC 2024 method: central UVC (cm) = 1.5 × birth weight (kg) + 5.5; high UAC (cm) = 3 × birth weight (kg) + 9. Add the measured cord-stump length once to obtain the mark at the cut end. Initial weight guide: ≤1500 g, 3.5 Fr; >1500 g, 5 Fr. Other protocols use different UVC constants (for example NHSGGC +5); do not mix methods. Later insertion and individual device choice require reassessment.";

export const neonatal: Calculator[] = [
  {
    id: "newborn-worksheet",
    title: "Newborn bedside worksheet",
    description:
      "Airway and umbilical-line estimates together, with current and birth weight kept distinct.",
    category: "Neonatal procedures",
    populations: ["Neonatal"],
    keywords: ["ETT", "UVC", "UAC", "umbilical", "tube", "delivery", "NICU"],
    fields: [neonatalWeight, gestation, birthWeight, stump],
    version: "1.0.0",
    method: `ANZCOR weight-based ETT diameter and corrected-gestation depth table. ${lineMethod}`,
    sources: ["anzcor", "umbilical"],
    caution: `${airwayCaution} ${accessCaution}`,
    calculate: (v) => {
      const a = airway(v);
      return {
        results: [...a.results, ...lines(v).results],
        warnings: a.warnings,
      };
    },
  },
  {
    id: "neonatal-airway",
    title: "Neonatal ETT size & depth",
    description:
      "Uncuffed tube internal diameter and an oral depth estimate matched to gestation.",
    category: "Neonatal procedures",
    populations: ["Neonatal"],
    keywords: ["intubation", "ET tube", "endotracheal", "airway"],
    fields: [neonatalWeight, gestation],
    version: "1.0.0",
    method:
      "ANZCOR Guideline 13.5: ETT diameter from weight bands; oral depth at upper lip from eight corrected-gestation bands (23–43 completed weeks). A mismatched accompanying weight range withholds a numeric depth recommendation. Exactly 1 kg enters the 3.0 mm band; exactly 2 kg enters the 3.5 mm band.",
    sources: ["anzcor"],
    caution: airwayCaution,
    calculate: airway,
  },
  {
    id: "umbilical-lines",
    title: "UVC & UAC insertion length",
    description:
      "Central venous and high arterial catheter estimates, including measured stump length.",
    category: "Neonatal procedures",
    populations: ["Neonatal"],
    keywords: ["umbilical", "catheter", "line", "Shukla", "UVC", "UAC"],
    fields: [birthWeight, stump],
    version: "1.0.0",
    method: lineMethod,
    sources: ["umbilical"],
    caution: accessCaution,
    calculate: lines,
  },
  {
    id: "corrected-age",
    title: "Postmenstrual & corrected age",
    description:
      "Combine gestational age at birth and elapsed days; see weeks and days without decimal-week ambiguity.",
    category: "Growth & nutrition",
    populations: ["Neonatal", "Pediatric"],
    keywords: ["prematurity", "PMA", "adjusted", "postnatal", "gestation"],
    fields: [
      number("weeks", "Gestation at birth", "weeks", 22, 42, { integer: true }),
      number("days", "Additional gestational days", "days", 0, 6, {
        integer: true,
      }),
      number("elapsed", "Chronological age since birth", "days", 0, 1095, {
        integer: true,
      }),
    ],
    version: "1.0.0",
    sources: ["arithmetic"],
    caution:
      "Corrected age subtracts only the interval before 40 weeks. It may be negative before the due date. Which age to use for growth or development depends on the relevant chart and clinical context.",
    method:
      "Postmenstrual days = 7 × birth weeks + birth days + chronological days. Corrected days = chronological days − max(0, 280 − gestational days at birth). Negative ages are labeled as time before the due date.",
    calculate: (v) => {
      const pma = 7 * v.weeks + v.days + v.elapsed;
      const corrected = v.elapsed - Math.max(0, 280 - 7 * v.weeks - v.days);
      return {
        results: [
          row(
            "Postmenstrual age",
            `${Math.floor(pma / 7)} weeks ${pma % 7} days`,
            "",
          ),
          row(
            corrected < 0 ? "Before term-equivalent due date" : "Corrected age",
            `${Math.floor(Math.abs(corrected) / 7)} weeks ${Math.abs(corrected) % 7} days`,
            "",
          ),
          row("Chronological age", v.elapsed, "days", 0),
        ],
      };
    },
  },
  {
    id: "partial-exchange",
    title: "Partial exchange volume",
    description:
      "Polycythemia exchange-volume arithmetic using venous hematocrit and the UCSF method.",
    category: "Hematology",
    populations: ["Neonatal"],
    keywords: ["PET", "hematocrit", "polycythaemia", "transfusion"],
    fields: [
      neonatalWeight,
      number("birthWeeks", "Gestation at birth", "weeks", 34, 42, {
        integer: true,
      }),
      number("hct", "Initial venous hematocrit", "%", 50.01, 85),
    ],
    version: "1.0.0",
    sources: ["pet"],
    caution:
      "Volume only, not an indication to exchange. A neonatologist must decide whether PET is appropriate. Use a venous Hct. UCSF uses a target of 50% and estimated blood volume of 90 mL/kg for infants born at least 34 weeks.",
    method:
      "Volume (mL) = (initial venous Hct − 50) / initial venous Hct × current weight (kg) × 90 mL/kg.",
    calculate: (v) => {
      const perKg = ((v.hct - 50) / v.hct) * 90;
      return {
        results: [
          row("Calculated exchange volume", perKg * v.weight, "mL", 1),
          row("Volume per kg", perKg, "mL/kg", 1),
        ],
        warnings:
          perKg < 20 || perKg > 40
            ? [
                "Outside the 20–40 mL/kg range described for term infants in the UCSF guideline. Recheck inputs and the clinical plan.",
              ]
            : [],
      };
    },
  },
];
