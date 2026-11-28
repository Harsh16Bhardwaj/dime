import { it, expect } from "vitest";
import { receiveInput, consumeInput } from "../server/player-input";
const wire = (seq: number, powerSeq = 0, dashSeq = 0) => ({
  seq,
  powerSeq,
  dashSeq,
  input: { x: 0.5, z: 0, discharge: false, dash: false },
});
it("delivers a power press retained by later movement packets, exactly once", () => {
  let p = receiveInput(undefined, wire(20, 1), 0)!;
  p = receiveInput(p, wire(24, 1), 30)!;
  expect(consumeInput(p, 50).discharge).toBe(true);
  expect(consumeInput(p, 67).discharge).toBe(false);
  p = receiveInput(p, wire(30, 1), 75)!;
  expect(consumeInput(p, 90).discharge).toBe(false);
  p = receiveInput(p, wire(34, 2), 100)!;
  expect(consumeInput(p, 110).discharge).toBe(true);
});
it("retains dash independently, rejects old packets and neutralizes stale controls", () => {
  const p = receiveInput(undefined, wire(10, 0, 1), 0)!;
  expect(receiveInput(p, wire(9, 2, 2), 1)).toBeUndefined();
  expect(consumeInput(p, 20).dash).toBe(true);
  expect(consumeInput(p, 400)).toEqual({ x: 0, z: 0, discharge: false });
});
