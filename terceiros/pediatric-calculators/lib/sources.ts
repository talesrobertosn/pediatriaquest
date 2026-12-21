import type { Source } from "./types";
const checked = "2026-09-09";
export const sources: Record<string, Source> = {
  arithmetic: {
    title: "Dimensional analysis (explicit derivation)",
    kind: "definition",
    checked,
    locator:
      "Equation shown with this calculator. Unit cancellation and arithmetic only; no treatment recommendation or claimed clinical validation.",
  },
  anzcor: {
    title:
      "ANZCOR Guideline 13.5 — Tracheal Intubation and Ventilation of the Newborn",
    url: "https://www.anzcor.org/home/neonatal-resuscitation/guideline-13-5-tracheal-intubation-and-ventilation-of-the-newborn",
    kind: "guideline",
    checked,
    locator:
      "Sections 1.2 and 1.5; approved April 2021. Weight-based internal diameter; eight corrected-gestation depth bands. Confirm position clinically and with imaging as indicated.",
  },
  umbilical: {
    title: "UNC Newborn Critical Care Center — Umbilical Lines (2024)",
    url: "https://www.mombaby.org/wp-content/uploads/2023/03/Umbilical-Line-Guidelines-2024.pdf",
    kind: "guideline",
    checked,
    locator:
      "Pages 1–3, II.A/J/K: ≤1500 g, 3.5 Fr; >1500 g, 5 Fr; UVC = 1.5 × birth kg + 5.5; high UAC = 3 × birth kg + 9. Account for the stump. Calibre is individualized, including small UAC options for ELBW infants.",
  },
  fluids: {
    title: "Royal Children's Hospital Melbourne — Intravenous fluids",
    url: "https://www.rch.org.au/clinicalguide/guideline_index/Intravenous_fluids/",
    kind: "guideline",
    checked,
    locator:
      "Calculating fluid rate, full maintenance table. Excludes neonates and premature infants. The daily and hourly methods are distinct approximations.",
  },
  niddk: {
    title: "NIDDK — eGFR Equations for Children, Adolescents, and Young Adults",
    url: "https://www.niddk.nih.gov/research-funding/research-programs/kidney-clinical-research-epidemiology/laboratory/glomerular-filtration-rate-equations/children-adolescents-young-adults",
    kind: "guideline",
    checked,
    locator:
      "CKiD U25 Tables 1 and 2; neonatal 0.31 equation; 2009 bedside 0.413 equation. Standardized assays required; equations estimate indexed GFR.",
  },
  patel: {
    title:
      "Patel et al. — Calculating postnatal growth velocity in VLBW premature infants (2009)",
    url: "https://pubmed.ncbi.nlm.nih.gov/19461590/",
    kind: "research",
    checked,
    locator:
      "Exponential model: 1000 × ln(final weight / initial weight) / elapsed days. PMID 19461590.",
  },
  mosteller: {
    title: "Mosteller — Simplified calculation of body-surface area (1987)",
    url: "https://pubmed.ncbi.nlm.nih.gov/3657876/",
    kind: "research",
    checked,
    locator:
      "BSA in m² = square root of (height cm × weight kg / 3600). PMID 3657876.",
  },
  palicc: {
    title: "PALICC-2 — Executive summary of pediatric ARDS guidelines (2023)",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9848214/",
    kind: "guideline",
    checked,
    locator:
      "Table 1: OI, OSI, P/F and S/F definitions. Saturation indices require SpO₂ ≤97%. Numeric indices here do not establish PARDS diagnosis or severity.",
  },
  pet: {
    title:
      "UCSF NCNC — Consensus Guidelines for Partial Exchange Transfusion for Polycythemia (2023)",
    url: "https://medconnection.ucsfbenioffchildrens.org/polycythemia-guidelines",
    kind: "guideline",
    checked,
    locator:
      "Part III: exchange volume = (initial − desired venous Hct) / initial Hct × kg × 90. Applies to infants born ≥34 weeks; neonatologist decides indication. Desired Hct 50%.",
  },
  qtc: {
    title: "Andršová et al. — Errors of Fixed QT Heart Rate Corrections (2019)",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6591442/",
    kind: "research",
    checked,
    locator:
      "Methods: Bazett and Fridericia equations, with QT and RR in seconds. Research describes limitations of fixed corrections; no pediatric diagnostic threshold is inferred.",
  },
  figge: {
    title: "Figge et al. — Anion gap and hypoalbuminemia (1998)",
    url: "https://pubmed.ncbi.nlm.nih.gov/9824071/",
    kind: "research",
    checked,
    locator:
      "Albumin correction 2.5 per g/dL below reference albumin. Original ICU study, not a pediatric validation; reference albumin must be entered.",
  },
  dobutamine: {
    title: "ANMF — DOBUTamine neonatal monograph",
    url: "https://www.anmfonline.org/wp-content/uploads/2023/12/DOBUTamine_ANMFv4.0_20240229.pdf",
    kind: "guideline",
    checked,
    locator:
      "Page 1: continuous infusion 5–20 microgram/kg/min. Not an appropriate first agent with low systemic vascular resistance. Rate arithmetic requires an independently prescribed dose and final concentration.",
  },
  adrenaline: {
    title: "ANMF — Adrenaline IV infusion, standard concentration (2025)",
    url: "https://www.anmfonline.org/wp-content/uploads/2025/05/Adrenaline-epineprhine-infusion-Standard-concentration_ANMFv1.0_20250526-2.pdf",
    kind: "guideline",
    checked,
    locator:
      "IV infusion monograph, not the IV bolus/resuscitation protocol. Consult the original for drug-specific dosing, concentration, access and monitoring.",
  },
};
