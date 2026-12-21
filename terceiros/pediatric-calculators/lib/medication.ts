import type { Calculator } from "./types";
import { height, number, row, select, weight } from "./fields";

const dose = number("dose", "Prescribed dose", "microgram/kg/min", 0.0001, 100);
const mass = number(
  "mass",
  "Total drug in the final syringe / bag",
  "mg",
  0.0001,
  10000,
  {
    units: [
      { label: "mg", factor: 1 },
      { label: "microgram", factor: 0.001 },
    ],
    help: "Total active drug amount, not the stock vial concentration. Confirm salt/base conventions on the product.",
  },
);
const finalVolume = number(
  "finalVolume",
  "Final total volume",
  "mL",
  0.1,
  5000,
  { help: "Drug plus diluent together, not the volume of diluent added." },
);
const pump = number("rate", "Pump rate", "mL/hour", 0.0001, 2000);
const liquid = number(
  "concentration",
  "Prepared liquid concentration",
  "mg/mL",
  0.0001,
  1000,
  {
    help: "For 125 mg in 5 mL, enter 25 mg/mL. Verify the dispensed strength.",
  },
);
const limit = number(
  "maximum",
  "Prescribed maximum per dose",
  "mg/dose",
  0.001,
  100000,
  {
    help: "Enter the maximum from the applicable prescription/protocol; it is never guessed.",
  },
);
const medicationCaution =
  "Arithmetic for an independently prescribed dose. Verify medicine, indication, route, dose units, maximum, concentration, renal/hepatic adjustments and pump precision with the local formulary and an independent check. Input ranges are not safe dosing ranges.";
const names = [
  "Dopamine",
  "Dobutamine",
  "Adrenaline (epinephrine)",
  "Noradrenaline (norepinephrine)",
];
const config = {
  category: "Doses & infusions",
  populations: ["Neonatal", "Pediatric"] as Calculator["populations"],
  version: "1.0.0",
  sources: ["arithmetic"],
  caution: medicationCaution,
};

export const medication: Calculator[] = [
  {
    ...config,
    id: "inotrope-infusion",
    title: "Inotrope infusion rate",
    description:
      "Dopamine, dobutamine, adrenaline or noradrenaline: prescribed dose to pump rate.",
    keywords: [
      "dopamine",
      "dobutamine",
      "epinephrine",
      "adrenaline",
      "norepinephrine",
      "noradrenaline",
      "vasopressor",
      "inotrope",
    ],
    fields: [
      weight,
      select(
        "drug",
        "Prescribed medicine",
        names.map((n, i) => [n, i]),
      ),
      dose,
      mass,
      finalVolume,
    ],
    sources: ["arithmetic", "dobutamine", "adrenaline"],
    method:
      "Concentration microgram/mL = total drug mg × 1000 / final mL. Pump mL/hour = prescribed microgram/kg/min × kg × 60 / concentration microgram/mL. Same unit arithmetic for each listed medicine; no drug selection, starting dose or titration recommendation.",
    calculate: (v) => {
      const c = (v.mass * 1000) / v.finalVolume;
      return {
        results: [
          row("Medicine", names[v.drug], ""),
          row("Final concentration", c, "microgram/mL", 3),
          row(
            "Calculated pump rate",
            (v.dose * v.weight * 60) / c,
            "mL/hour",
            3,
          ),
          row(
            "Infusion fluid contribution",
            (v.dose * 1440) / c,
            "mL/kg/day",
            2,
          ),
        ],
        warnings: [
          "This tool has not checked indication-specific dose limits or titration. An output is not confirmation that the dose or pump rate is safe. Independently verify the prescription for the selected medicine.",
          ...(v.drug === 1 && (v.dose < 5 || v.dose > 20)
            ? [
                "The entered dobutamine dose is outside the 5–20 microgram/kg/min range in the linked ANMF monograph. Recheck the prescription with the neonatal team.",
              ]
            : []),
        ],
      };
    },
  },
  {
    ...config,
    id: "infusion-dose-check",
    title: "Pump rate → delivered dose",
    description:
      "Independently check how much drug an existing infusion delivers per kilogram per minute.",
    keywords: ["infusion", "reverse", "dose", "microgram", "pump"],
    fields: [weight, pump, mass, finalVolume],
    method:
      "Delivered microgram/kg/min = pump mL/hour × total drug mg × 1000 / (final mL × weight kg × 60).",
    calculate: (v) => ({
      results: [
        row(
          "Delivered dose",
          (v.rate * v.mass * 1000) / v.finalVolume / v.weight / 60,
          "microgram/kg/min",
          3,
        ),
        row(
          "Final concentration",
          (v.mass * 1000) / v.finalVolume,
          "microgram/mL",
          3,
        ),
      ],
    }),
  },
  {
    ...config,
    id: "weight-based-dose",
    title: "Prescribed mg/kg dose → mL",
    description:
      "Convert a per-dose prescription into milligrams and liquid volume, checking an entered maximum.",
    keywords: ["medicine", "medication", "oral", "mg/kg/dose", "suspension"],
    fields: [
      weight,
      number("dose", "Prescribed per-dose amount", "mg/kg/dose", 0.0001, 1000),
      liquid,
      limit,
    ],
    method:
      "mg/dose = kg × mg/kg/dose. mL/dose = mg/dose / prepared mg/mL. When the calculated dose exceeds the entered maximum, no administration volume is returned.",
    calculate: (v) => {
      const mg = v.weight * v.dose;
      return mg > v.maximum
        ? {
            results: [row("Uncapped calculated amount", mg, "mg/dose", 3)],
            warnings: [
              "The calculated amount exceeds the entered per-dose maximum. Recheck the prescription; administration volume is withheld.",
            ],
          }
        : {
            results: [
              row("Amount per dose", mg, "mg/dose", 3),
              row("Liquid volume per dose", mg / v.concentration, "mL/dose", 3),
            ],
          };
    },
  },
  {
    ...config,
    id: "divided-daily-dose",
    title: "Daily dose → divided doses",
    description:
      "Keep mg/kg/day distinct from mg/kg/dose when dividing a daily prescription.",
    keywords: ["medicine", "daily", "mg/kg/day", "divided", "BID", "TID"],
    fields: [
      weight,
      number(
        "dailyDose",
        "Prescribed total daily dose",
        "mg/kg/day",
        0.0001,
        2000,
      ),
      select("doses", "Number of doses per 24 hours", [
        ["1", 1],
        ["2", 2],
        ["3", 3],
        ["4", 4],
        ["6", 6],
      ]),
      liquid,
      limit,
    ],
    method:
      "Daily mg = kg × mg/kg/day; mg/dose = daily mg / doses per day; mL/dose = mg/dose / prepared mg/mL. Volume withheld above the entered per-dose maximum.",
    calculate: (v) => {
      const daily = v.weight * v.dailyDose;
      const perDose = daily / v.doses;
      return perDose > v.maximum
        ? {
            results: [
              row("Uncapped calculated amount per dose", perDose, "mg/dose", 3),
            ],
            warnings: [
              "Exceeds the entered per-dose maximum. Recheck the daily prescription and number of doses; administration volume is withheld.",
            ],
          }
        : {
            results: [
              row("Total daily amount", daily, "mg/day", 3),
              row("Amount per dose", perDose, "mg/dose", 3),
              row("Volume per dose", perDose / v.concentration, "mL/dose", 3),
            ],
          };
    },
  },
  {
    ...config,
    id: "bsa-dose",
    title: "Prescribed mg/m² dose",
    description:
      "Calculate a surface-area-based amount using the Mosteller formula.",
    keywords: ["BSA", "mg/m2", "body surface area"],
    fields: [
      weight,
      height,
      number(
        "dose",
        "Prescribed dose per square meter",
        "mg/m²/dose",
        0.0001,
        10000,
      ),
    ],
    sources: ["mosteller", "arithmetic"],
    method:
      "Mosteller BSA m² = √(weight kg × height cm / 3600); mg/dose = BSA × prescribed mg/m²/dose. No maximum or protocol-specific adjustment is applied.",
    calculate: (v) => {
      const bsa = Math.sqrt((v.weight * v.height) / 3600);
      return {
        results: [
          row("Body surface area", bsa, "m²", 3),
          row("Uncapped dose amount", bsa * v.dose, "mg/dose", 3),
        ],
      };
    },
  },
  {
    ...config,
    id: "dilution",
    title: "Dilution arithmetic",
    description:
      "Calculate stock and diluent volumes for a specified final concentration.",
    keywords: ["C1V1", "stock", "dilution", "concentration"],
    fields: [
      number("stock", "Stock concentration", "mg/mL", 0.0001, 1000),
      number("target", "Required final concentration", "mg/mL", 0.0001, 1000),
      finalVolume,
    ],
    validate: (v) =>
      v.target > v.stock
        ? {
            target:
              "Final concentration cannot exceed stock concentration by dilution.",
          }
        : {},
    method:
      "Stock mL = required mg/mL × final mL / stock mg/mL. Diluent mL = final mL − stock mL. Assumes additive volumes; pharmacy must verify preparation and compatibility.",
    calculate: (v) => ({
      results: [
        row("Stock volume", (v.target * v.finalVolume) / v.stock, "mL", 3),
        row(
          "Diluent volume",
          v.finalVolume - (v.target * v.finalVolume) / v.stock,
          "mL",
          3,
        ),
        row("Final total volume", v.finalVolume, "mL", 3),
      ],
    }),
  },
  {
    ...config,
    id: "iv-drop-rate",
    title: "Gravity infusion drop rate",
    description:
      "Convert a prescribed infusion volume and duration using the actual set's drop factor.",
    keywords: ["drops", "gtt", "drip", "gravity"],
    fields: [
      number("volume", "Volume to infuse", "mL", 0.1, 10000),
      number("minutes", "Prescribed duration", "minutes", 1, 10080),
      number("factor", "Set drop factor", "drops/mL", 1, 100, {
        integer: true,
        help: "Read the tubing package; do not infer the drop factor.",
      }),
    ],
    method:
      "drops/min = volume mL × tubing drops/mL / duration min; mL/hour = volume / minutes × 60. Display nearest whole drop/min along with the exact arithmetic rate.",
    calculate: (v) => ({
      results: [
        row(
          "Calculated drop rate",
          (v.volume * v.factor) / v.minutes,
          "drops/min",
          2,
        ),
        row(
          "Nearest whole-drop rate",
          Math.round((v.volume * v.factor) / v.minutes),
          "drops/min",
          0,
        ),
        row("Equivalent pump rate", (v.volume / v.minutes) * 60, "mL/hour", 2),
      ],
      warnings: [
        "Gravity delivery may be inappropriate for small-volume neonatal or high-alert infusions; use the prescribed delivery device.",
      ],
    }),
  },
  {
    ...config,
    id: "prescribed-transfusion",
    title: "Prescribed transfusion volume & rate",
    description:
      "Convert an already chosen mL/kg blood-product prescription into volume and hourly rate.",
    category: "Hematology",
    keywords: ["PRBC", "red cells", "platelets", "FFP", "blood"],
    fields: [
      weight,
      number("volumeKg", "Prescribed product volume", "mL/kg", 0.1, 100),
      number("hours", "Prescribed infusion duration", "hours", 0.1, 24),
    ],
    caution:
      "Does not select a blood product, indication, transfusion threshold, target hemoglobin, dose or duration. Verify the blood bank prescription and local maximum administration time.",
    method:
      "Total mL = weight kg × prescribed mL/kg; mL/hour = total mL / prescribed hours.",
    calculate: (v) => ({
      results: [
        row("Total prescribed volume", v.weight * v.volumeKg, "mL", 1),
        row(
          "Calculated infusion rate",
          (v.weight * v.volumeKg) / v.hours,
          "mL/hour",
          2,
        ),
      ],
    }),
  },
];
