import type { BladeBuild } from "../domain/catalogue";
import type { BladeState } from "../engine/contracts";
import { powerFeedback } from "../domain/combatFeedback";
import { discAbility } from "../domain/discs";
export function PowerReadout({
  state,
  build,
  blocked,
}: {
  state?: BladeState;
  build: BladeBuild;
  blocked?: string;
}) {
  const p = powerFeedback(state, build);
  return (
    <div
      className={"power-readout " + (p.ready && !blocked ? "power-ready" : "")}
      title={p.description + " · " + discAbility(build).description}
    >
      <strong>
        {blocked ?? (state?.active === false ? "ELIMINATED" : p.hint)}
      </strong>
      <span>
        {p.uses} {p.uses === 1 ? "USE" : "USES"} LEFT
      </span>
    </div>
  );
}
