# Cosmic View: concept and implementation contract

Status: experimental v0.1, opt-in alternative view of the existing professional portfolio.
Created: 2026-11-30. The V4.0 professional-first roadmap remains authoritative.

## Purpose
Create an artistic spatial rendering of the same canonical portfolio ontology. Do not create a second profile dataset, change career claims, or make Cosmic View obligatory for recruiters. Standard View remains the default for new visitors.

## User-defined direction

| Area | Spatial metaphor | Semantic meaning |
|---|---|---|
| Main / Overview | Central black hole surrounded by five suns / solar systems | Identity root plus Work, Knowledge, Experience, Education, About |
| Atlas | Entire galaxy, stellar clusters and filaments, Spore-like navigability | Global semantic graph and cross-links |
| Work | Interconnected project constellations | Real projects, attributes and editorial project relationships |
| Knowledge | Zoomable stellar hierarchies | Knowledge taxonomy and evidence |
| About | Zoomable personal micro-systems | Existing interest hierarchy |
| Experience | Comets along magnified, almost straight orbital lines | Roles, dates and durations |
| Education | Orbit/comet chronology plus optional satellites | Programmes, milestones, credentials |

**Experience and Education geometry.** Zoom extremely close to a celestial body, making its orbital arcs appear almost straight. A comet's head represents the end/current point, its tail stretches backward to the start date. Duration and overlap are factual, never aesthetic. Add milestones or evidence on orbits later.

Alternative to test: stay at galaxy scale and dim unrelated objects so only the temporal comets are prominent, instead of moving the camera into a different orbital region.

**Atlas continuity.** Overview is the central sparse structure. Atlas expands the same central system, not an unrelated galaxy. The exact global clustering technique is undecided. Decorative particles and nebulae must stay visibly decorative, distinct from actual semantic graph entities.

## Architecture

Canonical SITE_DATA -> graph identities and edges -> route-specific projection -> Cosmic layout and camera -> visual material and accessible interaction.

The v0.1 implementation is an isolated Canvas 2D overlay, not a replacement for Graph View. Canonical hash routes are shared. View preference is persisted under localStorage key portfolio:view-mode:v1.

The persistent toggle, pan/zoom, route-specific focusing, semantic object selection and detail summary work independently of the standard graph runtime. Standard View retains practical project details, primary CV and recruiter path.

## v0.1 implementation

- cosmic-view.js: seeded stars, central black-hole rings, five main stellar territories, actual graph links, project constellations and temporal comet trails.
- cosmic-view.css: isolated near-black/cyan materials and controls.
- index.html: loads Cosmic after the existing shell.
- tests/cosmic-view.spec.js: persistence, Work route compatibility and temporal entity coverage.

v0.1 reads existing startDate, endDate, ongoing and awardDate metadata. Current month is computed dynamically. Comet tails are procedural so lengths can encode duration.

Work projects use existing attribute memberships for an initial spatial projection. Their cross-links come from authored work.relationships. This is not an exact embedding of the full FCA concept lattice, which remains unchanged in Standard View.

## Asset candidates (references, not yet bundled)

- NASA Cosmic Web: https://svs.gsfc.nasa.gov/14598 and https://svs.gsfc.nasa.gov/10118
- NASA Black Hole Accretion Disk: https://svs.gsfc.nasa.gov/13326
- NASA orbital animations: https://svs.gsfc.nasa.gov/4790/
- NASA/JPL comet: https://www.jpl.nasa.gov/images/pia21749-comet-illustration-animation/
- Spore galaxy navigation: visual reference only, do not copy protected game art.

Before production, verify attribution and per-asset licence. Prefer local compressed derivatives over hotlinking large media. Preserve reduced-motion/static alternatives.

## Further milestones

1. Browser visual QA: check desktop sizes, inspector overlaps, zoom bounds, Back, keyboard and accessibility.
2. Cosmic materials: compare candidate NASA/original assets, add a coherent accretion shader or lightweight sprite layers.
3. Atlas clustering: resolve hierarchy, cross-links, semantic LOD and distinction of real vs decorative stars.
4. Temporal refinement: curved orbital near-horizon, truthful overlap and milestones; compare camera zoom against galaxy dimming.
5. Work as practical art portfolio: preserve featured project case studies and readable evidence, with cosmic relation exploration optional.
6. Deeper section traversal: local satellites, Knowledge and About branches, evidence, interruption-safe camera travel.
7. v3 aspiration: continuous 2.5D/3D universe, shared world coordinates, transition retargeting, LOD and signature scenes.
8. Mobile/performance: do not load heavy media on Standard Home; optimise after measuring and provide equivalent basic content.

## Guardrails

Do not duplicate projects because they belong to multiple groups. Keep the Atlas distinction between hierarchy, prominence, proficiency, evidence and interaction state. Do not allow spectacle to block CV/Work access, and do not merge merely because a screenshot is visually appealing.
