import type { ControlInput } from "../src/engine/contracts";
export interface PlayerInput {
  input: ControlInput;
  at: number;
  seq: number;
  powerSeq?: number;
  dashSeq?: number;
  powerPending?: boolean;
  dashPending?: boolean;
}
export function receiveInput(
  old: PlayerInput | undefined,
  data: Record<string, unknown>,
  now: number,
): PlayerInput | undefined {
  const input = data.input as ControlInput,
    seq = Number(data.seq);
  if (
    !input ||
    ![input.x, input.z, seq].every(Number.isFinite) ||
    !Number.isSafeInteger(seq) ||
    seq < 0 ||
    (old && seq <= old.seq)
  )
    return;
  const count = (key: string) =>
    Number.isSafeInteger(data[key]) &&
    Number(data[key]) >= 0 &&
    Number(data[key]) <= 1e9
      ? Number(data[key])
      : undefined;
  const powerSeq = count("powerSeq"),
    dashSeq = count("dashSeq");
  return {
    seq,
    at: now,
    powerSeq,
    dashSeq,
    powerPending:
      !!old?.powerPending ||
      (powerSeq !== undefined && powerSeq > (old?.powerSeq ?? 0)),
    dashPending:
      !!old?.dashPending ||
      (dashSeq !== undefined && dashSeq > (old?.dashSeq ?? 0)),
    input: {
      x: Math.max(-1, Math.min(1, input.x)),
      z: Math.max(-1, Math.min(1, input.z)),
      discharge: powerSeq === undefined && input.discharge === true,
      dash: dashSeq === undefined && input.dash === true,
      brace: input.brace === true,
    },
  };
}
export function consumeInput(
  packet: PlayerInput | undefined,
  now: number,
): ControlInput {
  if (!packet || now - packet.at > 350) return { x: 0, z: 0, discharge: false };
  const input = {
    ...packet.input,
    discharge: packet.input.discharge || !!packet.powerPending,
    dash: packet.input.dash || !!packet.dashPending,
  };
  packet.powerPending = packet.dashPending = false;
  return input;
}
