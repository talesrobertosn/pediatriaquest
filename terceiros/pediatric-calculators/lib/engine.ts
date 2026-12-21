import type { Calculator, Field, Values } from "./types";

/** Deliberately exclude exponent notation, separators and partially parsed values. */
export function parseDecimal(raw: string): number | null {
  const text = raw.trim();
  if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

export function convertDisplay(
  raw: string,
  fromFactor: number,
  toFactor: number,
): string {
  const value = parseDecimal(raw);
  if (value === null) return "";
  return Number(((value * fromFactor) / toFactor).toPrecision(12)).toString();
}

export function validateField(
  field: Field,
  value: number | undefined,
): string | null {
  if (value === undefined) return `Enter ${field.label.toLowerCase()}.`;
  if (!Number.isFinite(value)) return "Enter a finite number.";
  if (field.options && !field.options.some((option) => option.value === value))
    return "Choose an option from the list.";
  if (field.integer && !Number.isInteger(value)) return "Enter a whole number.";
  if (value < field.min || value > field.max)
    return `Supported range: ${field.min}–${field.max} ${field.unit}. Check the value and unit.`;
  return null;
}

export function evaluate(calculator: Calculator, values: Values) {
  const errors: Record<string, string> = {};
  for (const field of calculator.fields) {
    const error = validateField(field, values[field.key]);
    if (error) errors[field.key] = error;
  }
  if (Object.keys(errors).length) return { errors, output: null };
  for (const [key, error] of Object.entries(
    calculator.validate?.(values) ?? {},
  )) {
    if (error) errors[key] = error;
  }
  if (Object.keys(errors).length) return { errors, output: null };
  const output = calculator.calculate(values);
  if (
    output.results.some(
      (result) =>
        typeof result.value === "number" && !Number.isFinite(result.value),
    )
  ) {
    return {
      errors: {
        calculation:
          "The inputs cannot produce a finite result. Check all values.",
      },
      output: null,
    };
  }
  return { errors, output };
}

export function formatNumber(value: number, digits = 2): string {
  // Preserve small nonzero doses instead of displaying a misleading zero.
  if (value !== 0 && Math.abs(value) < 10 ** -digits) {
    return new Intl.NumberFormat("en", {
      maximumSignificantDigits: 4,
      useGrouping: false,
    }).format(value);
  }
  return new Intl.NumberFormat("en", { maximumFractionDigits: digits }).format(
    value,
  );
}
