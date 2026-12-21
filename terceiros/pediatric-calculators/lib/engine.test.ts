import assert from "node:assert/strict";
import test from "node:test";
import { calculatorById, calculators, categories } from "./catalog";
import {
  convertDisplay,
  evaluate,
  formatNumber,
  parseDecimal,
  validateField,
} from "./engine";
import { airwayBands } from "./neonatal";
import { sources } from "./sources";
import type { Values } from "./types";

import { examples } from "./examples.fixture";

function result(id: string, values: Values) {
  return evaluate(calculatorById.get(id)!, values);
}
function close(actual: number, expected: number) {
  assert.ok(
    Math.abs(actual - expected) < 1e-9 * Math.max(1, Math.abs(expected)),
    `${actual} != ${expected}`,
  );
}

test("catalogue, source registry and reference examples cover every shipped calculator", () => {
  assert.equal(calculators.length, 45);
  assert.equal(calculatorById.size, calculators.length);
  assert.deepEqual(
    Object.keys(examples).sort(),
    calculators.map((c) => c.id).sort(),
  );
  for (const calculator of calculators) {
    assert.ok(calculator.method && calculator.caution && calculator.version);
    assert.ok(categories.includes(calculator.category));
    assert.ok(calculator.populations.length > 0);
    assert.equal(
      new Set(calculator.fields.map((f) => f.key)).size,
      calculator.fields.length,
    );
    for (const key of calculator.sources) {
      assert.ok(sources[key], `${calculator.id}: ${key}`);
      assert.match(sources[key].checked, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(Number.isFinite(Date.parse(sources[key].checked)));
      if (sources[key].url) assert.ok(sources[key].url?.startsWith("https://"));
    }
  }
});
for (const calculator of calculators) {
  test(`${calculator.id}: independently specified example`, () => {
    const { input, expected } = examples[calculator.id];
    const { output, errors } = result(calculator.id, input);
    assert.deepEqual(errors, {});
    assert.ok(output);
    for (const [label, value] of Object.entries(expected)) {
      const actual: number | string | undefined = output.results.find(
        (r) => r.label === label,
      )?.value;
      if (typeof value === "number") {
        assert.equal(typeof actual, "number");
        close(actual as number, value);
      } else assert.equal(actual, value);
    }
  });
  test(`${calculator.id}: every field rejects missing, non-finite and outside-domain inputs`, () => {
    assert.equal(result(calculator.id, {}).output, null);
    for (const field of calculator.fields) {
      const good = examples[calculator.id].input;
      for (const invalid of [
        NaN,
        Infinity,
        -Infinity,
        field.min - 1,
        field.max + 1,
      ]) {
        const checked = result(calculator.id, {
          ...good,
          [field.key]: invalid,
        });
        assert.equal(checked.output, null, `${field.key} accepted ${invalid}`);
        assert.ok(checked.errors[field.key]);
      }
      assert.equal(validateField(field, field.min), null);
      assert.equal(validateField(field, field.max), null);
      if (field.integer) assert.ok(validateField(field, field.min + 0.5));
    }
  });
}
test("strict input parsing never treats missing text, a partial number or scientific notation as a clinical value", () => {
  for (const input of [
    "",
    " ",
    "-",
    ".",
    "NaN",
    "Infinity",
    "1e3",
    "1,500",
    "1,5",
    "12kg",
    "0x10",
    "3/4",
  ])
    assert.equal(parseDecimal(input), null, input);
  assert.equal(parseDecimal(".75"), 0.75);
  assert.equal(parseDecimal(" 1.2 "), 1.2);
  assert.equal(parseDecimal("0"), 0);
});
test("grams/kilograms, creatinine and FiO2 conversions preserve quantity", () => {
  assert.equal(convertDisplay("750", 0.001, 1), "0.75");
  assert.equal(convertDisplay("0.75", 1, 0.001), "750");
  close(Number(convertDisplay("88.4", 1 / 88.4, 1)), 1);
  assert.equal(convertDisplay("0.5", 100, 1), "50");
  for (const w of [0.25, 0.75, 1.5, 3.333, 80.123, 200])
    close(
      Number(convertDisplay(convertDisplay(String(w), 1, 0.001), 0.001, 1)),
      w,
    );
});
test("small positive values never round to a displayed zero", () => {
  assert.equal(formatNumber(0.00001234, 3), "0.00001234");
  assert.equal(formatNumber(0, 3), "0");
});
test("every airway band boundary and out-of-table gestation", () => {
  for (const band of airwayBands)
    for (const gestation of [band.min, band.max - 1]) {
      const output = result("neonatal-airway", {
        weight: (band.low + band.high) / 2,
        gestation,
      }).output!;
      assert.equal(output.results[1].value, band.depth);
    }
  for (const gestation of [22, 44, 25.5])
    assert.equal(
      result("neonatal-airway", { weight: 1, gestation }).output,
      null,
    );
  const mismatch = result("neonatal-airway", {
    weight: 4,
    gestation: 24,
  }).output!;
  assert.equal(mismatch.results[1].value, "Needs individual assessment");
  assert.equal(mismatch.warnings?.length, 1);
});
test("tube diameter and catheter calibre cutoff equality are intentional", () => {
  for (const [weight, expected] of [
    [0.999, "2.5"],
    [1, "3.0"],
    [1.999, "3.0"],
    [2, "3.5"],
    [3, "3.5"],
    [3.001, "3.5–4.0"],
  ] as const)
    assert.equal(
      result("neonatal-airway", { weight, gestation: 30 }).output?.results[0]
        .value,
      expected,
    );
  for (const [birthWeight, expected] of [
    [1.499, 3.5],
    [1.5, 3.5],
    [1.501, 5],
  ])
    assert.equal(
      result("umbilical-lines", { birthWeight, stump: 0 }).output?.results[0]
        .value,
      expected,
    );
});
test("age definitions and neonatal renal eligibility", () => {
  assert.equal(
    result("corrected-age", { weeks: 28, days: 0, elapsed: 0 }).output
      ?.results[1].value,
    "12 weeks 0 days",
  );
  assert.equal(
    result("corrected-age", { weeks: 41, days: 0, elapsed: 7 }).output
      ?.results[1].value,
    "1 weeks 0 days",
  );
  assert.equal(
    result("neonatal-egfr", {
      ...examples["neonatal-egfr"].input,
      birthWeeks: 36,
    }).output,
    null,
  );
  assert.ok(
    result("neonatal-egfr", { ...examples["neonatal-egfr"].input, ageDays: 28 })
      .output,
  );
  assert.equal(
    result("neonatal-egfr", { ...examples["neonatal-egfr"].input, ageDays: 29 })
      .output,
    null,
  );
});
test("pediatric maintenance cutoffs, distinct approximations and caps", () => {
  for (const [weight, daily, hourly] of [
    [10, 1000, 40],
    [20, 1500, 60],
    [60, 2300, 100],
    [65, 2400, 100],
    [100, 2400, 100],
  ]) {
    const output = result("maintenance-fluids", {
      weight,
      ageDays: 365,
      percent: 100,
    }).output!;
    close(output.results[0].value as number, daily);
    close(output.results[2].value as number, hourly);
  }
  assert.equal(
    result("maintenance-fluids", { weight: 4, ageDays: 28, percent: 100 })
      .output,
    null,
  );
});
test("U25 age and sex coefficients at published boundaries", () => {
  for (const [age, sex, expected] of [
    [12, 0, 36.1],
    [12, 1, 39],
    [18, 0, 41.4],
    [18, 1, 50.8],
    [25, 0, 41.4],
  ])
    close(
      result("ckid-u25", { age, sex, height: 100, creatinine: 1 }).output!
        .results[0].value as number,
      expected,
    );
  close(
    result("ckid-u25-combined", {
      age: 15,
      sex: 1,
      height: 100,
      creatinine: 1,
      cystatin: 1,
    }).output!.results[2].value as number,
    87.2,
  );
  close(
    result("ckid-u25-combined", {
      age: 16,
      sex: 1,
      height: 100,
      creatinine: 1,
      cystatin: 1,
    }).output!.results[2].value as number,
    83.712,
  );
  close(
    result("ckid-u25-combined", {
      age: 12,
      sex: 0,
      height: 100,
      creatinine: 1,
      cystatin: 1,
    }).output!.results[2].value as number,
    79.9,
  );
});
test("medication maxima, impossible combinations, zero outputs and no negative IV rate", () => {
  for (const id of ["weight-based-dose", "divided-daily-dose"]) {
    const output = result(id, { ...examples[id].input, maximum: 1 }).output!;
    assert.ok(output.warnings?.length);
    assert.ok(output.results.every((r) => r.unit !== "mL/dose"));
  }
  assert.equal(
    result("dilution", { stock: 1, target: 2, finalVolume: 50 }).output,
    null,
  );
  assert.equal(
    result("mean-arterial-pressure", { systolic: 60, diastolic: 90 }).output,
    null,
  );
  assert.equal(
    result("absolute-cell-counts", {
      wbc: 5,
      neutrophils: 90,
      bands: 20,
      lymphocytes: 0,
    }).output,
    null,
  );
  assert.equal(
    result("oxygen-saturation-index", { fio2: 50, map: 12, spo2: 98 }).output,
    null,
  );
  assert.equal(
    result("urine-output", { weight: 3, volume: 0, hours: 6 }).output
      ?.results[0].value,
    0,
  );
  const excess = result("remaining-iv-fluids", {
    weight: 1,
    target: 100,
    feeds: 120,
    other: 10,
  }).output!;
  assert.equal(excess.results[0].value, 30);
  assert.ok(excess.results.every((r) => r.unit !== "mL/hour"));
});
