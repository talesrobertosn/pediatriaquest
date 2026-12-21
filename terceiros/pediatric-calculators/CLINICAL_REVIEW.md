# Clinical release gate

**Status: independent clinical sign-off pending for every calculator.** No clinician approval, regulatory determination or zero-error guarantee is implied by this file. Automated examples and AI cross-review are engineering checks only. Maintain the evaluation banner and `noindex` metadata until a reviewed clinical release decision is recorded.

## Required reviewers

- A neonatologist for airway/umbilical-line methods, neonatal renal applicability, age definitions and partial exchange.
- A pediatric clinician with relevant specialty experience for fluids, kidney equations, respiratory/cardiac measures, growth and hematology.
- A pediatric/neonatal pharmacist for dose/infusion conversion, concentration conventions, maxima, final-volume definitions, precision, local formulary fit and warning wording.
- An independent software reviewer for the exact approved commit, data flow, units, invalid-input handling, privacy and deployment.

One person may cover appropriate overlapping specialties, but do not treat the implementing AI as an independent clinical reviewer.

## What the approval PR must record

For each calculator in [coverage](COVERAGE.md), record: ID and formula version; exact source edition and section/table; inclusion/exclusion criteria; equation constants and all unit factors; hand-worked typical/boundary cases; rounding and output labels; warnings; local protocol variations; reviewer name/role; review date; and approved commit hash. A document being reachable or a PMID being real is not sufficient.

Check gram/kilogram entry, SI conversion, zero/negative/missing values, small infants, large adolescents, age seams and contradictory inputs. Measured weight, protocol dosing weight, birth weight, admission weight and historical measurements must retain their meanings. Input bounds are software-supported domains, not clinical treatment targets.

## Priority clinical checks

| Area                    | Review focus                                                                                                                                                                                                                                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Neonatal airway         | ANZCOR edition and eight gestation rows; actual measured vs dosing weight; ambiguous weight boundaries; gestation/weight mismatch; uncuffed sizing; lip landmark and confirmation workflow.                                                                                                                     |
| Umbilical lines         | UNC 2024 +5.5 UVC method, +9 high UAC method, birth-weight basis, 1500 g calibre boundary, adding the measured stump exactly once; local protocols may use different constants. Imaging and device confirmation are indispensable.                                                                              |
| Infusions               | Prescription-supplied dose, no automated titration or indication checking; microgram/mg and minute/hour conversion, active-drug mass and final volume, pump/device precision, exceptionally high outputs, independent medication double check. A dobutamine range warning is not a complete neonatal formulary. |
| Fluids and feeds        | Pediatric maintenance excludes newborns; distinguish daily Holliday–Segar and hourly 4–2–1 approximations and caps. Entered totals/percentages are prescribed, not selected by this website. Fluid balance uses admission weight.                                                                               |
| Kidney                  | Age/sex CKiD U25 coefficients and cutoffs; bedside Schwartz and term-neonatal populations; stable creatinine limitations; matching urine/serum units and units for FEurea.                                                                                                                                      |
| Growth                  | BMI is a number, not an adult category or pediatric percentile. Patel exponential velocity study population and fluid-shift limitations. Historical weight must not become a dosing weight.                                                                                                                     |
| Oxygenation and QTc     | FiO₂ percent vs fraction, arterial PaO₂, SpO₂ eligibility ceiling, steady-state measurement, PALICC population limitations; QTc units and correction-method behavior at high heart rates. No diagnosis or severity category is inferred.                                                                        |
| Hematology/electrolytes | Venous Hct/partial-exchange eligibility, target and blood-volume assumption; ANC differential convention; age-appropriate reticulocyte reference; Figge correction applicability and negative anion gaps.                                                                                                       |

## Before public clinical availability

- Approve the exact version, reconcile local protocols and determine any applicable institutional, legal/regulatory and licensing requirements with qualified advisers.
- Complete target-host HTTPS/header/cache tests and real-device/assistive-technology/print testing. Confirm results cannot silently survive a new patient or be confused with a prior prescription.
- Nominate clinical and software maintainers, source-review cadence and an urgent correction/withdrawal route. At minimum review sources before every release and explicitly assess changes in guidelines/formularies.
- Keep copy/print privacy notices and input provenance. Printed output has no patient identifier and must be matched to the correct patient before filing.

Do not mark these requirements complete without the underlying human review and evidence. The engineering release is intentionally available for that evaluation process.
