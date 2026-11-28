import { familyOf } from "./families";
import type { BladeBuild } from "./catalogue";
export const DISC_ABILITIES = {
  aurora: { name: "FROST", description: "Rapid cooling during a power." },
  titan: {
    name: "FORTIFY",
    description: "Resists ring damage and knockback during a power.",
  },
  wraith: {
    name: "PHASE",
    description: "A larger sidestep on the first powered hit.",
  },
  comet: {
    name: "PUNCH",
    description: "The first powered strike adds a paid launch impulse.",
  },
  bulwark: { name: "AEGIS", description: "Blocks ring damage during a power." },
  monolith: {
    name: "ANCHOR",
    description: "Resists knockback during a power.",
  },
  gyro: {
    name: "VENT",
    description: "Cools during powers. Its wide rim takes heavier hits.",
  },
  needle: { name: "SLIP", description: "Sidesteps the first powered hit." },
  razor: { name: "REND", description: "The first powered strike hits harder." },
  hammer: {
    name: "SHOVE",
    description: "The first powered strike launches rivals.",
  },
  viper: {
    name: "SCORCH",
    description: "The first powered strike heats the rival.",
  },
  vector: {
    name: "REFLECT",
    description: "Returns part of the first powered hit.",
  },
} as const;
export function discAbility(build: BladeBuild) {
  return DISC_ABILITIES[familyOf(build.disc.definitionId)];
}
export interface DiscState {
  family: keyof typeof DISC_ABILITIES;
  used: boolean;
  noticeUntil: number;
}
export function createDisc(build: BladeBuild): DiscState {
  return {
    family: familyOf(build.disc.definitionId),
    used: false,
    noticeUntil: 0,
  };
}
export function armDisc(s: DiscState) {
  s.used = false;
  s.noticeUntil = 0;
}
export function discModifiers(s: DiscState, active: boolean) {
  return {
    damage:
      active && s.family === "bulwark"
        ? 0.7
        : active && s.family === "titan"
          ? 0.8
          : 1,
    knockback:
      active && s.family === "monolith"
        ? 0.5
        : active && s.family === "titan"
          ? 0.65
          : 1,
    cooling:
      active && s.family === "gyro"
        ? 9
        : active && s.family === "aurora"
          ? 12
          : 0,
  };
}
export function discProc(
  s: DiscState,
  active: boolean,
  event: "attack" | "defend",
  slot: string,
  t: number,
) {
  const result = { attack: 1, heat: 0, shove: 0, slip: 0, reflect: 0 };
  if (!active || s.used || slot === "tip") return result;
  if (event === "attack") {
    if (s.family === "comet") {
      result.shove = 0.009;
      result.attack = 1.12;
    }
    if (s.family === "razor") result.attack = 1.25;
    if (s.family === "hammer") result.shove = 0.012;
    if (s.family === "viper") result.heat = 12;
  } else {
    if (s.family === "wraith") result.slip = 0.009;
    if (s.family === "needle") result.slip = 0.006;
    if (s.family === "vector") result.reflect = 0.22;
  }
  if (
    result.attack > 1 ||
    result.heat ||
    result.shove ||
    result.slip ||
    result.reflect
  ) {
    s.used = true;
    s.noticeUntil = t + 1;
  }
  return result;
}
