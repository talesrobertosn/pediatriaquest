/** LMS parameters for a single age/measurement point */
export interface LMSDataPoint {
  /** Age value (in the unit specified by the curve metadata) */
  age: number;
  /** Lambda: Box-Cox transformation power */
  l: number;
  /** Mu: median value */
  m: number;
  /** Sigma: coefficient of variation */
  s: number;
}

/** A complete growth curve dataset */
export interface GrowthCurve {
  metadata: {
    reference: string;
    measurement: string;
    sex: 'male' | 'female';
    ageRange: { from: number; to: number; unit: string };
    measurementUnit: string;
    source: { name: string; year: number; title: string; url: string };
  };
  data: LMSDataPoint[];
}

/** Result of a growth calculation */
export interface GrowthResult {
  /** Z-score (standard deviations from median) */
  zScore: number;
  /** Percentile (0-100) */
  percentile: number;
  /** The median value for this age/sex */
  median: number;
}

/** Target height result */
export interface TargetHeightResult {
  /** Target height in cm */
  targetHeight: number;
  /** Lower bound of expected range */
  lowerBound: number;
  /** Upper bound of expected range */
  upperBound: number;
}

/** Growth velocity result */
export interface GrowthVelocityResult {
  /** Velocity in measurement units per time unit */
  velocity: number;
  /** Time unit (e.g., "months", "years") */
  timeUnit: string;
  /** Measurement unit (e.g., "kg", "cm") */
  measurementUnit: string;
}

/** Age with optional preterm correction */
export interface CorrectedAge {
  /** Chronological age in months */
  chronologicalMonths: number;
  /** Corrected age in months (adjusted for prematurity) */
  correctedMonths: number;
  /** Weeks of prematurity */
  weeksPremature: number;
  /** Whether correction is still being applied */
  correctionApplied: boolean;
}
