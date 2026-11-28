import { TUNING } from "./tuning";
export class FixedClock {
  private accumulated = 0;
  reset() {
    this.accumulated = 0;
  }
  advance(elapsed: number, step: () => void): { steps: number; alpha: number } {
    if (!Number.isFinite(elapsed) || elapsed < 0)
      throw new Error("Invalid frame interval");
    this.accumulated += Math.min(
      elapsed,
      TUNING.fixedDtSeconds * TUNING.maxCatchupTicks,
    );
    let steps = 0;
    while (
      this.accumulated + 1e-12 >= TUNING.fixedDtSeconds &&
      steps < TUNING.maxCatchupTicks
    ) {
      step();
      this.accumulated = Math.max(0, this.accumulated - TUNING.fixedDtSeconds);
      steps++;
    }
    return { steps, alpha: this.accumulated / TUNING.fixedDtSeconds };
  }
}
