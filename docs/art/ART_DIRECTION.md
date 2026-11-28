# DIME — metal series art direction

Revision notice: the owner's subsequent feedback supersedes the high-polish/fixed-proportion direction below. **CONTACT_PHYSICS_V2.md** is the current plan: satin painted metal, widely varying diameters/heights and genuine 3D tilt/component contacts. The original concept sheets remain historical references.

Status: graphics plan and concept references. The running game's meshes, catalogue, balance and saves have not been changed by this planning pass. The two PNGs are generated concept renders, not finished 3D assets or screenshots of implemented graphics.

## Direction

Engineered metal battle tops with substantial layered bodies: machined steel rims, satin titanium structures, recessed enamel/anodized colors, visible locking interfaces and complete undersides. Use the physical battle-toy appeal of Spin-Tops as a reference, with original DIME shapes and detailing. Its developer explicitly describes detailed 3D models, reflections and real-time shadows: https://miksumortti.com/portfolio/spin-tops/ .

The current renderer already uses 3D meshes, but many parts are low-segment cylinders with metalness 0 and roughness around 0.65–0.85. The broad ambient lighting provides little surface definition, and there is no environment-reflection setup in Scene.tsx. The replacement needs shaped geometry, material separation and reflection lighting together.

Art rules:

- Most of the visible shell is exposed metal. Color belongs in protected recesses, structural inserts and narrow identifying bands.
- Real thickness, rounded manufactured edges, stepped shoulders, cavities and connecting surfaces. Large surfaces remain smooth; construction features provide shape.
- Use restrained machining grain and contact-edge wear. Avoid coating every surface with noisy scratches.
- Each family has a different silhouette and underside, readable before its color is applied. Maintain a recognizable color band while spinning.
- Core illumination is restrained and follows actual Discharge state. Emission is an accent; metal highlights come from lighting.
- Keep the existing dark navy/charcoal and amber UI. Put the tops on a dark neutral workbench/turntable so colored environments do not obscure metal finishes.

![Eight-family concept lineup](metal-series-concepts.png)

## Eight families

These are proposed art identities and gameplay intentions. They do not claim new implemented abilities or balanced stats. Defence means contact protection; endurance means structural/safe-RPM tolerance; stamina means reduced spin loss. Passive/aggressive describes the intended play style, not an automatic combat script.

| Family | Intended identity | Silhouette | Material/color theme | Main tradeoff to preserve |
|---|---|---|---|---|
| BULWARK | Passive defence | Broad continuous rounded bumper; low compact body | Brushed steel, cobalt enamel, dark ceramic | Protection costs acceleration and attacking bite |
| MONOLITH | Structural endurance | Eight stepped armour blocks and reinforced lock collar | Satin steel, bronze, gunmetal | Durability costs mass and responsiveness |
| GYRO | Passive long-spin stamina | Thin continuous flywheel rim and light spoke center | Brushed stainless, ivory, cyan | Long spin costs grip and offensive contact |
| NEEDLE | Evasive endurance | Narrow four-scallop crown with tall tapered underside | Titanium, graphite, emerald | Precision/low drag costs stability under impact |
| RAZOR | Aggressive attack | Three forward-swept contact shoulders | Polished steel, black, crimson | Strong contact costs recoil tolerance and stamina |
| HAMMER | Heavy attack | Three broad blunt anvil shoulders and thick lower disc | Forged gunmetal, silver edges, orange | Impact mass costs acceleration and recovery |
| VIPER | Mobile pursuit | Six lean swept fins and open-spoke lower structure | Blackened titanium, violet | Grip/control costs spin energy and protection |
| VECTOR | Balanced counterplay | Four alternating deflection shoulders/contact corners | Satin titanium, teal, ivory | Versatility gives up specialist extremes |

### 1. BULWARK — first production benchmark

![BULWARK five-module concept](bulwark-component-concept.png)

1. **Core:** low silver cap, cobalt inset windows and a small amber indicator. A compact six-tab lower socket seats inside the hub.
2. **Strike ring:** thick continuous rounded steel bumper, six shallow crown scallops, cobalt recessed panels and flush integral fasteners. Broad contact surface visibly communicates defence.
3. **Hub / lock:** short gunmetal cage with six reinforced interlocking tabs. Its collar and attachment geometry remain visible between upper and lower shells.
4. **Weight disc:** wide low steel flywheel with concentric machining, underside relief holes and a stepped rim. Its outer material distribution is visually legible.
5. **Drive tip:** short rounded ceramic contact in a black elastomer collar. The tip is a complete socket-and-contact module, not an unattached cone.

Keep fasteners within their module. The exploded view has exactly five selectable modules, even if each module contains several meshes.

### 2. MONOLITH — endurance

1. **Core:** protected bronze cap recessed inside a thick steel guard collar; narrow radial cooling slots.
2. **Strike ring:** eight broad overlapping armour blocks with rounded shoulders, interrupted by deep structural channels. The outer contacts remain blunt.
3. **Hub / lock:** visibly reinforced deep cage with thick locking ribs and short exposed brace sections.
4. **Weight disc:** compact dense stepped counterweight with a solid central web; less open area than the other families.
5. **Drive tip:** wide stable ball contact in a heavy collar, with a strong shoulder supporting the axle.

Its endurance identity comes from the lock/body construction, rather than adding spikes or increasing every rating.

### 3. GYRO — stamina

1. **Core:** small flush cap with a restrained cyan circle and minimal protrusions.
2. **Strike ring:** uninterrupted smooth steel flywheel rim with a narrow cyan inset band; few high-drag-looking surface interruptions.
3. **Hub / lock:** lightweight-looking three-spoke center with generous smooth relief windows and a compact central socket.
4. **Weight disc:** broad thin perimeter-biased disc with a light center and fine lathe grooves.
5. **Drive tip:** polished narrow hard contact in a compact ivory socket, with little rubber contacting the stadium.

The broad rim and lean underside must distinguish it from BULWARK's thick protective bumper.

### 4. NEEDLE — evasion/endurance

1. **Core:** narrow graphite cap with four emerald index cuts and a precise central boss.
2. **Strike ring:** smaller four-scallop titanium crown with shallow swept recesses; enough mass thickness to feel manufactured.
3. **Hub / lock:** tall slender tapered chassis with four stiffening ribs rather than MONOLITH's broad cage.
4. **Weight disc:** compact raised disc with chamfered radial reliefs; clearly narrower than GYRO's flywheel.
5. **Drive tip:** long polished pin extending below a protective sleeve. Its higher stance creates a visual stability tradeoff that must be reflected in authored stats/calibration if introduced.

### 5. RAZOR — attack

1. **Core:** low hexagonal cap seated within a crimson recessed center; a short bright status slit.
2. **Strike ring:** three broad forward-swept steel talons/contact shoulders with thick roots and rounded cast edges. The object remains a practical battle toy.
3. **Hub / lock:** compact low black structure with three torque braces aligned to the ring roots.
4. **Weight disc:** low open triangular-support disc with counterweights aligned to the strike shoulders.
5. **Drive tip:** wide grippy red/black rubber flat with visible moulded tread around its sidewall.

The aggressive outline should remain readable at battle scale; fine serrations are unnecessary.

### 6. HAMMER — heavy attack

1. **Core:** broad recessed gunmetal cap in an orange anodized mounting collar.
2. **Strike ring:** three thick blunt anvil shoulders with broad impact faces and large chamfer transitions. Its shape is angular and heavy, unlike RAZOR's flowing hooks.
3. **Hub / lock:** stout reinforced chassis with large three-way load paths and visible axle support.
4. **Weight disc:** deep lower counterweight with three outer mass blocks, stepped machining and large relief pockets.
5. **Drive tip:** broad rubber contact with a strong central carrier, shorter than NEEDLE and less curved than BULWARK.

Heavy must feel heavy through proportions, acceleration and sound together; reflective color alone cannot establish the role.

### 7. VIPER — pursuit

1. **Core:** small silver cap with violet recessed windows and a narrow dark collar.
2. **Strike ring:** six lean swept hooked fins with substantial roots and an exposed turbine-like center.
3. **Hub / lock:** compact open-spoke titanium frame with six radial braces and reduced central bulk.
4. **Weight disc:** narrow scalloped disc with lighter-looking webs and shallow perimeter steps.
5. **Drive tip:** wide grippy black driver with a rounded flat contact and shallow sidewall ribs.

It should look lighter and quicker than HAMMER, with visible grip and less enclosing armour than BULWARK.

### 8. VECTOR — counterplay

1. **Core:** stepped satin cap with teal indexing and an ivory inner collar.
2. **Strike ring:** four alternating deflection shoulders and contact corners arranged in a balanced symmetric crown.
3. **Hub / lock:** medium-height cross-braced chassis with four ivory protection inserts around the joint.
4. **Weight disc:** medium-width symmetric stepped disc with four evenly distributed mass pockets.
5. **Drive tip:** semi-flat hard contact with a surrounding rubber edge, providing a visually understandable compromise.

Counterplay is the player's positioning/timing. This concept does not add an automatic counterattack, recovery buff or special power.

## Shared construction — 40 component designs

Eight families × five modules = **40 planned component designs**, not eight indivisible full-top skins. Every module needs an assembled render, isolated render, underside and working attachment surfaces. The concept images are visual guides; a mesh artist must resolve their exact engineering and clearances.

- Keep the same five slot meanings and common compatible mounts. A replacement ring must fit other hubs/discs without hidden gaps or penetration.
- Use consistent real units, a vertical Y spin axis, shared mounting planes and a floor contact reference. Validate dimensions against the owning part's radius rather than resizing the collider to a decorative silhouette.
- Place each module at a named root: `core`, `ring`, `hub`, `disc`, `tip`. Animate those roots by name; avoid depending on arbitrary child-mesh order.
- Proposed asset names: `bulwark-core`, `bulwark-ring`, `bulwark-hub`, `bulwark-disc`, `bulwark-tip`, with the same pattern for all eight families.
- Existing owned IDs, levels, saved blueprints and economy records must survive. Art prototyping comes before catalogue migration. Introducing forty gameplay definitions is a separate versioned data/integration step; do not silently turn existing components into different stats or grant equipment.
- Existing contact shapes are simplified. New visible protrusions must stay within a justified contact envelope, and role-specific contact behavior needs explicit engine support/calibration. Do not advertise exact mesh contact physics from a cosmetic ring replacement.

## Materials and lighting

Use physically based materials with environment reflections. Three's RoomEnvironment/PMREM pipeline can provide a local studio reflection environment without relying on a remote HDR download: https://threejs.org/docs/#RoomEnvironment . Current installed Three is 0.187.0; implementation must check its installed addon/API exports.

Starting look-development ranges, to be adjusted by side-by-side rendered comparison:

| Surface | Metalness | Roughness | Treatment |
|---|---:|---:|---|
| Polished steel contact bevel | 1 | 0.15–0.25 | Small bright reflection band, restrained edge wear |
| Brushed steel/titanium | 1 | 0.28–0.42 | Fine directional grain; geometry supplies large features |
| Dark forged metal | 1 | 0.38–0.50 | Broad readable highlights; preserve midtone detail |
| Anodized metal inserts | 1 | 0.25–0.40 | Controlled color with metal reflections |
| Enamel paint | 0 | 0.25–0.40 | Protected recesses; selective clearcoat in close view |
| Rubber driver/collar | 0 | 0.70–0.90 | Dark, soft highlight, readable contact patch |
| Ceramic/hard driver | 0 | 0.20–0.35 | Clean tight highlight with a distinct hard contact |

Use a broad soft key, opposing strip reflections, restrained cool rim and grounded contact shadow. Reduce ambient wash. Tone mapping and exposure should preserve polished edges and dark chassis detail. Shadows must visually anchor the driver; the top must not appear to float.

## Camera, spin and workshop presentation

- Menu/Workshop: substantial close-up at a shallow three-quarter angle with clear upper crown, thickness, lower disc and tip. Explore a restrained perspective camera rather than relying exclusively on the existing orthographic product view.
- Explode/reassemble: five aligned levels, smooth eased movement, clear attachment surfaces. Hover/tap and explicit Workshop control remain. Part selection gently highlights only the selected module.
- Fast spin: preserve a readable silhouette and identifying color band; use RPM-driven material/blur presentation without changing physical RPM or energy. Avoid frame-rate aliasing that makes a high-RPM top look stationary. Low-speed wobble must follow simulation state.
- Arena: assess the first model at actual on-screen battle size. Camera/framing and controlled highlights matter when fine details disappear. Any tighter framing must retain hazard awareness and consistent camera-relative input. Do not enlarge physical contact radii merely to make the top look bigger.
- Part carousel: show accurate material thumbnails for each component, keep arrow/page selection and explicit Save. The normal game retains direct labels, bounded overlays and no page scrolling.

## Production sequence

1. **BULWARK look development:** model five genuine component modules; establish smooth bevels, normals, metal/enamel/rubber separation, reflection studio, shadows, camera and explosion. Judge the rendered object at rest, rotating and at arena scale.
2. **Build the kit:** establish common mounts, naming, material library and high/medium detail exports. Test mixed assemblies with the existing system and preserve saves. Finish RAZOR next to prove that the pipeline produces a contrasting silhouette, not only rounded defenders.
3. **Complete the eight-family roster:** author the other thirty component modules and all underside/mount views. Every family must remain identifiable in neutral grey and in motion. Finalize cross-family compatibility before catalogue expansion.
4. **Integrate and tune:** map versioned visual definitions to catalogue/ownership, author real sidegrade values, check contact envelopes, and repeat the energy/economy/replay/layout tests. Retest balance with human input and report actual browser performance.

Planning budgets, not measured promises: roughly 40k–70k triangles for a close-up assembled top, 8k–15k for an arena-detail assembly, 6–12 material/mesh draws per top, shared material/trim textures with selective detail maps and bounded caching. Use LOD and baked small details while retaining smooth visible curvature. Confirm budgets with real device measurements; triangle count alone does not guarantee frame rate. GLB/glTF is the intended interchange format when an external modeller is used. Blender availability was not established on this PC during this pass; no installation or mesh-generation result is claimed.

## Acceptance before scaling production

- BULWARK resembles the metal reference from multiple angles, with believable volume and underside construction.
- All five modules assemble, separate and interchange without geometry or texture errors.
- Painted, metal, rubber and ceramic areas remain distinguishable under the same neutral light.
- All eight silhouettes survive a neutral-grey comparison; they are distinct engineered designs.
- Models remain readable in the actual arena, and highlights/blur do not hide the opponent or hazards.
- Four-top play, mobile layout, graphics fallback and resource disposal are measured after integration.
- Existing selection, Save, levels, credits, gameplay energy and collision/replay tests still pass.

## Saved references

- `metal-series-concepts.png`: generated eight-family lineup.
- `bulwark-component-concept.png`: generated assembled/exploded five-module benchmark.
- `image-prompts.md`: exact prompts, generated with the built-in image_gen tool. These are raster references; they are not substitutes for game meshes or final texture maps.
