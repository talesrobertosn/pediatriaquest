import { fluids } from "./fluids";
import { medication } from "./medication";
import { neonatal } from "./neonatal";
import { physiology } from "./physiology";
import { renal } from "./renal";

export const calculators = [
  ...neonatal,
  ...fluids,
  ...medication,
  ...renal,
  ...physiology,
];
export const categories = [
  "Neonatal procedures",
  "Doses & infusions",
  "Fluids & glucose",
  "Growth & nutrition",
  "Kidney & electrolytes",
  "Respiratory & cardiac",
  "Hematology",
];
export const calculatorById = new Map(calculators.map((c) => [c.id, c]));
export const release = "1.0.0";

export type SpecialistResource = {
  title: string;
  description: string;
  url: string;
  keywords: string[];
};
export const specialistResources: SpecialistResource[] = [
  {
    title: "AAP 2022 bilirubin",
    description:
      "PediTools phototherapy, escalation and follow-up tool for infants born ≥35 weeks.",
    url: "https://peditools.org/bili2022/",
    keywords: ["jaundice", "phototherapy", "bilirubin", "neonatal"],
  },
  {
    title: "BiliTool",
    description:
      "Original bilirubin assessment using AAP 2022 guidance; confirm its inclusion criteria.",
    url: "https://bilitool.org/",
    keywords: ["jaundice", "bilirubin", "neonatal"],
  },
  {
    title: "Neonatal early-onset sepsis",
    description:
      "Kaiser Permanente's original model. Select the current model and follow its eligibility rules.",
    url: "https://neonatalsepsiscalculator.kaiserpermanente.org/",
    keywords: ["EOS", "sepsis", "Kaiser", "neonatal"],
  },
  {
    title: "Fenton, WHO & CDC growth charts",
    description:
      "PediTools' original growth library, including Fenton 2025 and syndrome-specific charts.",
    url: "https://peditools.org/",
    keywords: [
      "percentile",
      "z-score",
      "Fenton",
      "WHO",
      "CDC",
      "growth",
      "Down syndrome",
    ],
  },
  {
    title: "Newborn weight-loss nomograms",
    description:
      "NEWT's original tool; interpretation depends on age, delivery and feeding type.",
    url: "https://newbornweight.org/",
    keywords: ["NEWT", "weight", "loss", "neonatal"],
  },
  {
    title: "Neonatal medicines formulary",
    description:
      "Current ANMF monographs, including dopamine and noradrenaline. Select the current release.",
    url: "https://www.anmfonline.org/clinical-resources/",
    keywords: [
      "dose",
      "dopamine",
      "noradrenaline",
      "dobutamine",
      "adrenaline",
      "antibiotics",
      "neonatal",
    ],
  },
  {
    title: "Pediatric clinical guidelines",
    description:
      "RCH's original guideline directory, including DKA, emergencies and medication guidance.",
    url: "https://www.rch.org.au/clinicalguide/",
    keywords: [
      "DKA",
      "resuscitation",
      "asthma",
      "croup",
      "emergency",
      "pediatric",
    ],
  },
  {
    title: "NICU Tools",
    description:
      "Original neonatal calculations and specialist physiology tools.",
    url: "https://nicutools.org/",
    keywords: ["TPN", "nutrition", "neonatal", "NICU", "physiology"],
  },
  {
    title: "MDCalc score library",
    description:
      "Find original score pages and their study populations, including pediatric decision rules.",
    url: "https://www.mdcalc.com/",
    keywords: [
      "PECARN",
      "GCS",
      "Apgar",
      "PEWS",
      "PRAM",
      "Westley",
      "score",
      "appendicitis",
    ],
  },
];
