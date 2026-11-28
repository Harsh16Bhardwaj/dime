# DIME — proportions, tilt and component contacts

Owner decision, 2026-11-28: the graphics in `proportion-study-v2.png` are approved for faithful model translation next sprint. Preserve the visible designs rather than generating another style. `../balance/POWER_SYSTEM.md` defines the eight families' powers, forty component contributions and upgrade system; its executable catalogue pins the approved image hash. Powers remain authored rules pending the 3D implementation.

Status: revised design/engineering plan, superseding the uniform metal-showroom direction and fixed-size assumptions in ART_DIRECTION.md. This pass adds a new concept reference and production requirements. It does not claim that the running game already has the proposed models or 3D physics.

## Owner correction

The original lineup was too polished and mechanically too similar. The new reference calls for painted/satin metal, sculpted angular armour, inset core emblems, restrained crystal/resin details and visibly different proportions. Bigger discs, smaller bodies, tall axles, low guards and exposed grip bases must create different contact opportunities. Material finish, footprint and height all contribute to identity.

![Revised proportion study](proportion-study-v2.png)

The PNG is generated concept art using the owner's attachment as a style reference. Its dimensions are proposed authoring targets, not a CAD measurement, validated collision geometry or measured performance result.

## The current limitation

The current engine imports rapier2d-compat, locks body rotation, and represents each assembled top with one circular collider. Its axial RPM reservoir and wobble are separate state; visual tilt is not a three-dimensional contact pose. combat.ts applies a ring-profile coefficient to contacts. That architecture cannot determine whether a slanted attack actually reached a hub, lower disc or driver.

The next implementation requires a 3D contact/rotation foundation before producing forty finished art assets. A transitive Rapier 3D 0.12.0 package exists locally, but it is not the declared game engine and does not establish support for the required high-RPM or gyroscopic behavior. Select/pin and verify the actual engine version in a dedicated prototype; do not assume a dependency switch supplies a correct spinning-top model.

## Eight mechanically distinct bodies

Dimensions below are starting proportions to prototype, not locked catalogue stats. Component mass, center of mass and full inertia must be authored from the actual volumes/materials; changing visible size cannot leave an unrelated collision radius behind.

| Family | Proposed maximum diameter × height | Mechanical identity | Opportunity and vulnerability |
|---|---|---|---|
| BULWARK | 78 × 28 mm | Wide low bumper shielding a compact chassis | Broad deflection contacts; larger footprint and rim scrape exposure when banked |
| MONOLITH | 68 × 45 mm | Tall bulky armour with a reinforced lock | Contact tolerance from its structure; high contacts/center of mass produce different tipping leverage |
| GYRO | 84 × 32 mm | Small upper crown over a much wider exposed lower flywheel | Perimeter inertia and a second contact surface; a leaned disc can scrape the bowl or be struck underneath |
| NEEDLE | 52 × 46 mm | Narrow head, inset disc, long axle/pin | Smaller target and distinct collision height; exposed stem and leverage when destabilized |
| RAZOR | 70 × 27 mm | Low swept shoulders and undercut ramps | Can reach beneath high guards when geometry permits; own low skirt is vulnerable to floor contact |
| HAMMER | 72 × 42 mm | Elevated blunt rams on a deep heavy body | High impact point and strong moment arm; slower acceleration and dangerous rebound/overbalance |
| VIPER | 56 × 25 mm | Small agile crown with an exposed wide rubber driver | Compact attack path and grip; driver contact can snag, redirect or destabilize either participant |
| VECTOR | 68 × 36 mm | Upper contact lobes plus a separate lower guard level | Different surfaces catch high and low approaches; extra structure adds mass and potential scrape area |

A larger flywheel at the same launch energy does not simply launch at higher RPM. Inertia, RPM and angular momentum must be calculated together. Likewise, small does not automatically mean weak and tall does not automatically mean unstable: outcomes depend on the complete mass distribution, spin, tip and contact conditions.

### Five-module changes across all eight families

Each row still contains core, strike ring, hub/lock, weight disc and driver. Shared attachment interfaces do not require every assembled top to have the same floor-to-ring height.

| Family | Core | Strike ring | Hub / lock | Weight disc | Driver |
|---|---|---|---|---|---|
| BULWARK | Protected cobalt emblem cap | Low wide rounded armour pads | Compact recessed lock | Narrower than the guard | Short domed contact, mostly shielded upright |
| MONOLITH | Recessed orange/bronze cap | Tall blunt armour blocks | Deep braced chassis | Dense compact lower step | Broad supported hard contact |
| GYRO | Small cyan/ivory cap | Compact smooth crown | Light central spokes | Oversized thin perimeter-weighted flywheel | Slender low-drag contact |
| NEEDLE | Small emerald cap | Narrow scalloped head | Long tapered axle support | Small inset disc | Long fine pin with an exposed sleeve |
| RAZOR | Flush crimson cap | Three low swept ramps | Low torque-braced hub | Compact low counterweights | Wide rubber flat |
| HAMMER | Deep orange mounting cap | Three high blunt rams | Tall stout chassis | Deep, exposed lower mass | Broad grip driver with strong carrier |
| VIPER | Small violet cap | Compact six-fin crown | Open light chassis | Narrow relieved disc | Exposed flared rubber base |
| VECTOR | Teal/ivory stepped cap | Four upper deflectors | Cross-braced center | Separate lower guard disc | Medium semi-flat contact |

VECTOR may later test a passive freely rotating guard on a bearing. That is an optional articulated-mechanism experiment after the rigid-body foundation passes, with bearing friction and separately accounted inertia. The current plan does not claim it is implemented or supplies free spin/energy.

## Contact behavior

There must be no universal tilt threshold that changes a ring hit into a base hit. Both assemblies' poses, sizes, surface shapes and the actual contact manifold determine the touching components.

| Actual contact | Behavior to reproduce |
|---|---|
| Strike shoulder → defensive ring | Local normal/restitution/friction produce deflection and spin/translation changes; an off-center impulse also changes angular momentum |
| Low shoulder → lower disc | Contact reaches the real lower tier; underside slopes may produce a lifting component when their normals and available momentum permit |
| Strike shoulder → hub/lock | A physically exposed structure receives the impulse and local impact work; it is not protected by a ring rating if the ring did not intercept the hit |
| Any component → rubber driver/sleeve | Tangential grip and lever arm may disturb traction, spin and tilt; the result depends on relative surface velocity, not an automatic driver-hit penalty |
| Leaned ring/disc/base → bowl | Scrape friction and rolling/sliding contact dissipate energy, alter motion and may cause tipping or physical recovery |
| Multiple simultaneous contacts | Solve together and aggregate once; resting contacts must not repeatedly apply an impact penalty every substep |

Prototype as one freely orienting 3D rigid assembly with multiple material-tagged convex collider pieces: strike lobes, protection surfaces, hub, disc, driver/sleeve. A logical component may own several collider pieces. Build a real 3D bowl/floor with gravity and local surface normals. Keep mass/inertia authoritative once: avoid adding full authored mass on top of density-derived collider mass.

Record both component IDs, world contact point, normal, normal/tangential impulse, contact-relative velocity and resulting tilt/spin changes. Display a debug contact marker during development so a claimed driver hit can be checked against visible geometry. Rapier's documented contact manifolds provide contact points/normals and distinguish local geometric from world-space solver contact coordinates; implementation must handle flipped ordering consistently.

## Spin, tilt and energy

- Track full 3D orientation, angular momentum/angular velocity and the inertia tensor. Precession/nutation should follow torque and mass distribution. Rendering reads that orientation rather than inventing a lean pose.
- At a contact point, surface velocity is `v_cm + omega × r`; angular impulse is `r × J`. Contact position therefore changes the result even for equal impulse magnitudes. Use relative velocities of both contacting surfaces.
- Derive spin RPM from angular velocity projected onto the top's own spin axis. Tumbling speed is not automatically axial RPM.
- Use a finite driver contact patch. Ideal point contact alone does not model all spin resistance. Author rolling/torsional resistance from tip radius/material/load, bound dissipative work and avoid overshooting into numerical energy gain.
- Allow physical exchange between translation and rotation and between participants. One top can gain spin while the other loses it; the combined accounting must still reconcile contact losses and explicit energy inputs.
- In a 3D engine, rotational/translational energy already exists in rigid-body state. The old separate spin reservoir/contact-loss model cannot also apply the same effects unchanged. Establish a single owner for each impulse, torque and energy transfer.
- Discharge remains a finite explicit source. Gravity/potential energy, launch, input assistance, drag, contact dissipation and numerical drift must be separately observable. Integrity/breakage remains a calibrated game abstraction, not a claim of stress/metal-fracture simulation.

Full rigid-body 3D is a simulation target, not proof of correctness by itself. Benchmark native gyroscopic integration and angular-velocity limits. If the available JS engine cannot meet those tests, a dedicated angular-momentum integrator needs a documented coupling boundary with the contact solver; do not replace the missing physics with forced uprighting.

### High RPM is a specific engineering problem

10,000 RPM is approximately 166.7 turns/second: a 240 Hz step still spans about 250 degrees of spin. Raising the tick rate alone does not guarantee exact fin-by-fin contact.

Benchmark fixed 120/240/480 Hz candidates, angular/linear CCD behavior, contact convergence, angular-speed caps and energy drift on the pinned solver. Test four participants at the required browser frame rate. Coarse angular motion or CCD clamping must not silently reduce physical spin while the HUD continues showing a different RPM.

The initial playable target is accurate 3D height/tilt, component/material contact and credible average spinning-surface interaction. If exact high-RPM lobe phase is too expensive or unstable, use an explicitly documented swept/phase-averaged fine-lobe contact approximation while preserving real component heights, pose, inertia, surface speed and torque. Never describe that approximation as exact teeth meshing or hide it behind only a 3D-looking render.

## Keep it playable

- Default launch remains simple. An optional visual bank/slant choice or gesture can set the launch pose without restoring the removed aim/power spreadsheets.
- WASD/joystick remain the primary controls. First test whether natural tilt/contact response already produces useful strategy. Trial a single optional bank modifier only if it adds readable control.
- Steering assistance is explicit, bounded and grounded at the tip/contact surface; its work is accounted for. It cannot provide unlimited airborne steering or free spin replenishment.
- Avoid automatic targeting, guaranteed lift, forced winner outcomes and instant loss merely because a tilt number crossed a threshold. Rim scraping should have consequences while leaving physically possible recovery windows.
- Keep impact feedback tied to the actual contact: sparks/dust at the point, rubber/grip effects for rubber, short sound/visual cues for a vulnerable-base contact. Visibility and camera framing should reveal the cause of a loss.
- Scope realism to rigid-body toy dynamics with calibrated contact materials. Elastic deformation, air turbulence and molecular material simulation are not required for a convincing first playable system.

## Build order and acceptance

1. **Spinning-body test rig:** plain asymmetric/axisymmetric test bodies, real bowl and full orientation. Verify torque-free angular momentum, gravity-driven precession in the applicable regime, tip drag, energy accounting and usable high RPM. No final art requirement at this point.
2. **Three contrasting specimens:** wide low BULWARK, oversized-disc GYRO and compact exposed-driver VIPER. Show ring, disc, hub and driver contacts at upright/slanted/steep poses, with markers and quantitative logs.
3. **Playable steering/launch:** compare passive behavior with bounded assists. Confirm the player can intentionally position/commit, read an impact and recover without magnet-like opponent pursuit.
4. **Production materials/geometry:** translate those proven contact envelopes into satin painted 3D models; then complete MONOLITH, NEEDLE, RAZOR, HAMMER and VECTOR and all forty modular parts.
5. **Integration and regression:** version the engine/replay format, preserve credits/inventory/blueprints, handle old recordings explicitly, keep practice/experiments isolated, retest four-top performance and the full gameplay/economy loop.

Acceptance rigs must include equal-speed contacts at several heights; material-only comparisons; mirror/order invariance; full-ring shielding versus actual exposed-base reach; floor scraping; finite-charge transfer; high-speed tunneling; numerical energy drift/convergence; four-top contacts and disposal; and human playtests of input/readability. Frame-rate comparisons must use identical input tick streams. Do not claim a 3D acceptance result from the existing 2D tests.

## Sources and saved references

- Owner-provided Spin-Tops image: style/reference only; geometry and emblems in the new concept are original proposals.
- [Rapier rigid bodies](https://rapier.rs/docs/user_guides/javascript/rigid_bodies/): rigid-body orientation/mass/velocity/collider responsibilities.
- [Rapier advanced collision detection](https://rapier.rs/docs/user_guides/javascript/advanced_collision_detection_js/): manifolds, contact points/normals, coordinate spaces and event behavior.
- [OpenStax: precession of a gyroscope](https://openstax.org/books/university-physics-volume-1/pages/11-4-precession-of-a-gyroscope): torque/angular-momentum explanation and scope of the fast-spin approximation.
- `proportion-study-v2.png`: revised concept proportions, generated with built-in image_gen.
- `proportion-v2-prompt.md`: exact generation prompt. The previous shiny lineup remains historical, not the current material target.
