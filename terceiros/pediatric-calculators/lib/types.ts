export type Population = "Neonatal" | "Pediatric";
export type Values = Record<string, number>;
export type Unit = { label: string; factor: number };
export type Field = {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  integer?: boolean;
  weightKind?: "dosing" | "measured";
  help?: string;
  units?: Unit[];
  options?: { label: string; value: number }[];
};
export type Result = {
  label: string;
  value: number | string;
  unit: string;
  digits?: number;
  note?: string;
};
export type Calculation = { results: Result[]; warnings?: string[] };
export type Calculator = {
  id: string;
  title: string;
  description: string;
  category: string;
  populations: Population[];
  keywords: string[];
  fields: Field[];
  method: string;
  sources: string[];
  caution: string;
  version: string;
  validate?: (v: Values) => Record<string, string | undefined>;
  calculate: (v: Values) => Calculation;
};
export type Source = {
  title: string;
  url?: string;
  checked: string;
  locator: string;
  kind: "guideline" | "research" | "definition";
};
