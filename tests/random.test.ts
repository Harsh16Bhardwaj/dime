import { expect, it } from "vitest";
import { createRandom } from "../src/engine/random";
it("reproduces seeded input sequences independently of consumer grouping", () => {
  const a = createRandom(42),
    b = createRandom(42),
    c = createRandom(43);
  const ticks = Array.from({ length: 120 }, () => a());
  const grouped = Array.from({ length: 30 }, () =>
    Array.from({ length: 4 }, () => b()),
  ).flat();
  expect(ticks).toEqual(grouped);
  expect(ticks).not.toEqual(Array.from({ length: 120 }, () => c()));
  expect(ticks.every((v) => v >= 0 && v < 1)).toBe(true);
});
it("rejects an ambiguous or invalid seed", () => {
  for (const seed of [NaN, Infinity, -1, 1.5, 4294967296])
    expect(() => createRandom(seed)).toThrow();
});
