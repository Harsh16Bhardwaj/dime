import type { LocalProfile } from "./economy";
export const onboardingPhase = (p: LocalProfile) =>
  Object.values(p.matches).filter(
    (m) => m.completed && m.completed.reason !== "disconnect",
  ).length < 2
    ? "onboarding"
    : "subsequent";
