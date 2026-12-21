import type { Field, Result } from "./types";
export const number = (
  key: string,
  label: string,
  unit: string,
  min: number,
  max: number,
  extra: Partial<Field> = {},
): Field => ({ key, label, unit, min, max, ...extra });
export const select = (
  key: string,
  label: string,
  options: [string, number][],
): Field => ({
  key,
  label,
  unit: "",
  min: Math.min(...options.map((x) => x[1])),
  max: Math.max(...options.map((x) => x[1])),
  options: options.map(([label, value]) => ({ label, value })),
});
export const weight = number(
  "weight",
  "Current dosing weight",
  "kg",
  0.2,
  200,
  {
    units: [
      { label: "kg", factor: 1 },
      { label: "g", factor: 0.001 },
    ],
    weightKind: "dosing",
    help: "Use the dosing weight explicitly specified by the prescription/protocol. This is stored separately from measured weight.",
  },
);
export const measuredWeight: Field = {
  ...weight,
  label: "Current measured weight",
  weightKind: "measured",
  help: "Use the actual measured weight. This is stored separately from protocol dosing weight.",
};
export const birthWeight = {
  ...weight,
  key: "birthWeight",
  label: "Birth weight",
  max: 6,
  help: "Use weight at birth for umbilical-line estimates.",
};
export const height = number("height", "Length / height", "cm", 20, 220);
export const age = number("age", "Age", "years", 1, 25);
export const sex = select("sex", "Sex used by the published equation", [
  ["Female", 0],
  ["Male", 1],
]);
export const creatinine = number(
  "creatinine",
  "Serum creatinine",
  "mg/dL",
  0.05,
  30,
  {
    units: [
      { label: "mg/dL", factor: 1 },
      { label: "µmol/L", factor: 1 / 88.4 },
    ],
  },
);
export const sodium = number("sodium", "Serum sodium", "mmol/L", 80, 220);
export const glucose = number("glucose", "Blood glucose", "mmol/L", 0.1, 150, {
  units: [
    { label: "mmol/L", factor: 1 },
    { label: "mg/dL", factor: 1 / 18 },
  ],
});
export const fio2 = number("fio2", "Inspired oxygen (FiO₂)", "%", 21, 100, {
  units: [
    { label: "%", factor: 1 },
    { label: "fraction", factor: 100 },
  ],
  help: "Enter measured delivered FiO₂; do not estimate it from nasal-cannula flow.",
});
export const pao2 = number("pao2", "Arterial PaO₂", "mmHg", 1, 760, {
  units: [
    { label: "mmHg", factor: 1 },
    { label: "kPa", factor: 7.50062 },
  ],
});
export const map = number("map", "Mean airway pressure", "cmH₂O", 1, 60);
export const row = (
  label: string,
  value: Result["value"],
  unit: string,
  digits = 2,
  note?: string,
): Result => ({ label, value, unit, digits, note });
