/** Phase and cutoff estimates from recorded RC filter measurements. */
import type { LabRow } from "./VirtualExperimentModel.js";

/** Output angle in radians with the reference phase removed, in (−π, π]. */
export function correctedAngle(row: Pick<LabRow, "theta" | "phase">): number {
  const angle = row.theta + row.phase;
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/**
 * Cutoff frequency in Hz, or NaN without a usable row. A first-order low-pass has tan(−Θ) = f/f_c, so
 * every row gives f_c = f / tan(−Θ). A phase error δ changes ln f_c by 2δ / sin 2Θ, and δ itself
 * scales as 1/R, so the rows are averaged in ln f_c with weights (R sin 2Θ)². Rows near −45° count most.
 */
export function cutoffEstimate(rows: readonly Pick<LabRow, "frequency" | "r" | "theta" | "phase">[]): number {
  let weightedSum = 0;
  let totalWeight = 0;
  for (const row of rows) {
    const angle = correctedAngle(row);
    if (angle < 0 && angle > -Math.PI / 2) {
      const weight = (row.r * Math.sin(2 * angle)) ** 2;
      weightedSum += weight * Math.log(row.frequency / Math.tan(-angle));
      totalWeight += weight;
    }
  }
  return totalWeight > 0 ? Math.exp(weightedSum / totalWeight) : NaN;
}
