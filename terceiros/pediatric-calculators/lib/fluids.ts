import type { Calculator } from "./types";
import { measuredWeight, number, row, select, weight } from "./fields";

const both = ["Neonatal", "Pediatric"] as const;
const target = number("target", "Prescribed daily volume", "mL/kg/day", 1, 300);
const concentration = number(
  "concentration",
  "Dextrose concentration",
  "%",
  0.1,
  50,
  { help: "D10 means 10 g per 100 mL. Enter 10, not 0.10." },
);
const rate = number("rate", "Infusion rate", "mL/hour", 0.001, 2000);
const duration = number("hours", "Measurement interval", "hours", 0.1, 168);
function arithmetic(
  c: Omit<Calculator, "version" | "sources" | "populations">,
): Calculator {
  return {
    ...c,
    version: "1.0.0",
    sources: ["arithmetic"],
    populations: [...both],
  };
}

export const fluids: Calculator[] = [
  {
    id: "maintenance-fluids",
    title: "Pediatric maintenance fluids",
    description:
      "Compare the daily 100–50–20 and hourly 4–2–1 methods, with a prescribed percentage.",
    category: "Fluids & glucose",
    populations: ["Pediatric"],
    keywords: ["Holliday", "Segar", "maintenance", "IV"],
    fields: [
      { ...weight, min: 3 },
      number("ageDays", "Postnatal age", "days", 29, 9125, {
        integer: true,
        help: "Excluded: neonates and premature infants. Use a prescribed neonatal target instead.",
      }),
      number("percent", "Prescribed fraction of full maintenance", "%", 1, 100),
    ],
    version: "1.0.0",
    sources: ["fluids"],
    caution:
      "For children beyond the neonatal period; not for premature infants, neonatal care, DKA, burns or resuscitation. These starting estimates require adjustment for illness, fluid status and electrolytes. The two methods are not exactly equivalent.",
    method:
      "Daily mL = 100 × first 10 kg + 50 × next 10 kg + 20 × kg above 20 (cap 2400 mL/day). Hourly mL = 4 × first 10 kg + 2 × next 10 kg + 1 × kg above 20 (cap 100 mL/hour). Apply the entered percentage to each method independently.",
    calculate: (v) => {
      const w = v.weight;
      const factor = v.percent / 100;
      const daily = Math.min(
        2400,
        Math.min(w, 10) * 100 +
          Math.min(Math.max(w - 10, 0), 10) * 50 +
          Math.max(w - 20, 0) * 20,
      );
      const hourly = Math.min(
        100,
        Math.min(w, 10) * 4 +
          Math.min(Math.max(w - 10, 0), 10) * 2 +
          Math.max(w - 20, 0),
      );
      return {
        results: [
          row("Daily method — adjusted", daily * factor, "mL/day", 1),
          row("Daily method divided by 24", (daily * factor) / 24, "mL/hour"),
          row("4–2–1 method — adjusted", hourly * factor, "mL/hour"),
        ],
      };
    },
  },
  arithmetic({
    id: "daily-fluid-target",
    title: "Daily fluid target → hourly rate",
    description:
      "Turn an already prescribed mL/kg/day target into daily and hourly totals.",
    category: "Fluids & glucose",
    keywords: ["neonatal", "TFI", "total fluid", "NICU", "maintenance"],
    fields: [weight, target],
    caution:
      "Enter the clinician's prescribed target. Day of life, gestation, insensible losses, renal function and all other fluid sources affect the prescription.",
    method:
      "Daily mL = weight kg × prescribed mL/kg/day; hourly mL = daily mL / 24.",
    calculate: (v) => ({
      results: [
        row("Daily volume", v.weight * v.target, "mL/day", 1),
        row("Hourly rate", (v.weight * v.target) / 24, "mL/hour"),
      ],
    }),
  }),
  arithmetic({
    id: "remaining-iv-fluids",
    title: "Remaining IV fluid allowance",
    description:
      "Subtract milk, drug carriers and other measured volumes from the prescribed total.",
    category: "Fluids & glucose",
    keywords: ["neonatal", "IV", "feeds", "TFI", "balance"],
    fields: [
      weight,
      target,
      number("feeds", "Total enteral volume", "mL/day", 0, 10000),
      number("other", "All other fluid sources", "mL/day", 0, 10000),
    ],
    caution:
      "Include drug carriers, flushes, blood products and all other sources as directed locally. A negative allowance is shown as excess; it never becomes a negative infusion rate.",
    method:
      "IV allowance = weight × target − enteral mL/day − other mL/day. If negative, report excess above target and withhold an IV rate.",
    calculate: (v) => {
      const remaining = v.weight * v.target - v.feeds - v.other;
      return remaining < 0
        ? {
            results: [
              row("Already above daily target", -remaining, "mL/day", 1),
            ],
            warnings: [
              "Existing sources exceed the total target. Reconcile the fluid prescription; no IV rate is calculated.",
            ],
          }
        : {
            results: [
              row("Remaining daily IV allowance", remaining, "mL/day", 1),
              row("Equivalent hourly allowance", remaining / 24, "mL/hour"),
            ],
          };
    },
  }),
  arithmetic({
    id: "glucose-infusion-rate",
    title: "Glucose infusion rate (GIR)",
    description:
      "Calculate glucose delivery from dextrose strength, pump rate and weight.",
    category: "Fluids & glucose",
    keywords: ["GIR", "dextrose", "hypoglycemia", "TPN", "D10"],
    fields: [weight, concentration, rate],
    caution:
      "This covers one IV glucose source. Include every concurrent glucose infusion when assessing total GIR. It does not select a target or determine suitable vascular access.",
    method:
      "GIR (mg/kg/min) = dextrose % × 10 mg/mL × rate mL/hour / (weight kg × 60).",
    calculate: (v) => ({
      results: [
        row(
          "Glucose infusion rate",
          (v.concentration * v.rate) / (6 * v.weight),
          "mg/kg/min",
          3,
        ),
        row(
          "Glucose delivered",
          (v.concentration * 10 * v.rate * 24) / 1000,
          "g/day",
        ),
      ],
    }),
  }),
  arithmetic({
    id: "target-gir",
    title: "Target GIR → pump rate",
    description:
      "Convert a prescribed glucose-delivery target to an infusion rate.",
    category: "Fluids & glucose",
    keywords: ["GIR", "dextrose", "glucose", "hypoglycemia"],
    fields: [
      weight,
      concentration,
      number("gir", "Prescribed GIR", "mg/kg/min", 0.1, 30),
    ],
    caution:
      "Requires a prescribed target and compatible infusion concentration/access. Check the resulting total fluid volume and subtract other IV glucose sources from the intended target.",
    method:
      "Rate mL/hour = target GIR × weight kg × 6 / dextrose %. Equivalent mL/kg/day = rate × 24 / weight.",
    calculate: (v) => ({
      results: [
        row(
          "Required pump rate",
          (v.gir * v.weight * 6) / v.concentration,
          "mL/hour",
          3,
        ),
        row(
          "Equivalent fluid volume",
          (v.gir * 144) / v.concentration,
          "mL/kg/day",
          1,
        ),
      ],
    }),
  }),
  arithmetic({
    id: "combined-gir",
    title: "Combined GIR from two infusions",
    description:
      "Add glucose delivery from two simultaneous dextrose-containing infusions.",
    category: "Fluids & glucose",
    keywords: ["GIR", "TPN", "carrier", "glucose", "two"],
    fields: [
      weight,
      concentration,
      rate,
      number("concentration2", "Second dextrose concentration", "%", 0, 50),
      number("rate2", "Second infusion rate", "mL/hour", 0, 2000),
    ],
    caution:
      "Includes exactly the two entered IV sources. Check for further glucose-containing carriers. Enter zero explicitly for an absent second source.",
    method:
      "Total GIR = (D1% × rate1 + D2% × rate2) / (6 × weight kg). Rates in mL/hour.",
    calculate: (v) => ({
      results: [
        row(
          "Total IV glucose infusion rate",
          (v.concentration * v.rate + v.concentration2 * v.rate2) /
            (6 * v.weight),
          "mg/kg/min",
          3,
        ),
        row(
          "Combined daily fluid",
          ((v.rate + v.rate2) * 24) / v.weight,
          "mL/kg/day",
          1,
        ),
      ],
    }),
  }),
  arithmetic({
    id: "urine-output",
    title: "Urine output",
    description: "Express a measured urine volume per kilogram and per hour.",
    category: "Fluids & glucose",
    keywords: ["UOP", "renal", "oliguria", "urine"],
    fields: [
      measuredWeight,
      number("volume", "Urine collected", "mL", 0, 20000),
      duration,
    ],
    caution:
      "Use the actual collection interval and account for collection errors. This number alone cannot diagnose kidney injury; age, gestation and clinical context matter.",
    method: "Urine output mL/kg/hour = collected mL / (weight kg × hours).",
    calculate: (v) => ({
      results: [
        row("Urine output", v.volume / v.weight / v.hours, "mL/kg/hour", 3),
      ],
    }),
  }),
  arithmetic({
    id: "fluid-balance",
    title: "Fluid balance & accumulation",
    description:
      "Net measured fluid balance and its percentage of admission weight.",
    category: "Fluids & glucose",
    keywords: ["overload", "input", "output", "balance", "PICU"],
    fields: [
      {
        ...measuredWeight,
        key: "admissionWeight",
        label: "Admission weight",
        help: "Use the recorded admission weight for this balance interval.",
      },
      number("intake", "Cumulative intake", "mL", 0, 100000),
      number("output", "Cumulative output", "mL", 0, 100000),
    ],
    caution:
      "Use intake and output from the same interval. This is a balance estimate, not measured body-water change; unmeasured and insensible losses affect interpretation.",
    method:
      "Net mL = intake − output. Accumulation % = net mL / (admission weight kg × 1000) × 100.",
    calculate: (v) => ({
      results: [
        row("Net fluid balance", v.intake - v.output, "mL", 1),
        row(
          "Fluid accumulation",
          (v.intake - v.output) / (v.admissionWeight * 10),
          "%",
        ),
      ],
    }),
  }),
  arithmetic({
    id: "weight-based-deficit",
    title: "Measured weight loss & fluid deficit",
    description: "Compare a reliable pre-illness weight with today's weight.",
    category: "Fluids & glucose",
    keywords: ["dehydration", "deficit", "weight loss"],
    fields: [
      measuredWeight,
      {
        ...measuredWeight,
        key: "previous",
        label: "Reliable pre-illness weight",
        help: "Use a reliable measurement from before this illness.",
      },
    ],
    validate: (v) =>
      v.previous < v.weight
        ? {
            previous:
              "Pre-illness weight is below current weight. Use Weight change for weight gain.",
          }
        : {},
    caution:
      "The volume assumes each kg lost represents one liter of fluid. It is not a replacement prescription; weight changes from growth, nutrition or edema can invalidate that assumption.",
    method:
      "Loss % = (previous kg − current kg) / previous kg × 100. Assumed fluid deficit mL = (previous kg − current kg) × 1000.",
    calculate: (v) => ({
      results: [
        row(
          "Measured weight loss",
          ((v.previous - v.weight) / v.previous) * 100,
          "%",
        ),
        row("Assumed fluid deficit", (v.previous - v.weight) * 1000, "mL", 1),
      ],
    }),
  }),
  arithmetic({
    id: "feed-volumes",
    title: "Milk volume per feed",
    description: "Split a prescribed enteral target across the day's feeds.",
    category: "Growth & nutrition",
    keywords: ["feeding", "milk", "enteral", "neonatal", "nutrition"],
    fields: [
      weight,
      target,
      select("feeds", "Number of feeds per day", [
        ["4 (every 6 hours)", 4],
        ["6 (every 4 hours)", 6],
        ["8 (every 3 hours)", 8],
        ["12 (every 2 hours)", 12],
        ["24 (hourly)", 24],
      ]),
    ],
    caution:
      "The target and feeding interval must be prescribed for this infant. Does not establish feeding readiness, tolerance or a safe advancement schedule.",
    method: "mL/feed = weight kg × target mL/kg/day / feeds per day.",
    calculate: (v) => ({
      results: [
        row("Volume per feed", (v.weight * v.target) / v.feeds, "mL/feed", 1),
        row("Total enteral volume", v.weight * v.target, "mL/day", 1),
      ],
    }),
  }),
  arithmetic({
    id: "milk-energy",
    title: "Enteral energy intake",
    description:
      "Calculate daily calories from the actual milk volume and labeled energy density.",
    category: "Growth & nutrition",
    keywords: ["milk", "calories", "nutrition", "kcal"],
    fields: [
      weight,
      number("volume", "Milk volume in 24 hours", "mL/day", 1, 10000),
      number("density", "Energy density", "kcal/100 mL", 1, 200, {
        units: [
          { label: "kcal/100 mL", factor: 1 },
          { label: "kcal/US fl oz", factor: 100 / 29.5735295625 },
        ],
      }),
    ],
    caution:
      "Use the product's labeled prepared energy density. The tool does not suggest fortifier recipes, dilution or nutritional targets.",
    method:
      "kcal/day = mL/day × kcal/100 mL / 100; kcal/kg/day = kcal/day / weight kg. One US fluid ounce = 29.5735295625 mL.",
    calculate: (v) => ({
      results: [
        row(
          "Energy intake",
          (v.volume * v.density) / 100 / v.weight,
          "kcal/kg/day",
          1,
        ),
        row("Daily calories", (v.volume * v.density) / 100, "kcal/day", 1),
      ],
    }),
  }),
];
