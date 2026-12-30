# Three Hundred Years of Bangka

**Walk through three centuries of Taipei. Discover its history, explore four 3D worlds, and learn 40 words in three languages.**

Procedurally generated worlds. Browser-based exploration. An offline edition under 1 MB.

## Play Now

**[▶ Play in your browser](https://bangka-g1-preview.cerulean-apogee.workers.dev)** — no install, works on phone and desktop. First scene is interactive within about 3 seconds on a real phone (verified on device, G1 gate passed).

Offline: download `dist/bangka-lite.html` (811,428 bytes) and open it directly — the full four-act game, Three.js included, zero network requests.

## What it is

Bangka (艋舺) is the old name of today's Wanhua District, Taipei — once the city's busiest river port. This is a walkable 3D history lesson: four acts, each a different century, each hiding 10 objects to find. Every object opens a trilingual word card (Chinese / English / Taiwanese Hokkien) with a short historical note. Find 6 of 10 to unlock the next act; collect all 40 and review them in your word journal.

| Act | Era | Scene |
|---|---|---|
| 1 · Riverbank Ferry | Early 1700s | River port, sailboats, dugout canoes, thatched huts, fishing gear |
| 2 · Longshan Temple Legend | 1738 | The glowing incense-bag legend, temple courtyard, day–night shift |
| 3 · Qing-era Bopiliao | 1800s | Shophouses, tea merchants, covered arcades, street life |
| 4 · Japanese-era Red House | 1908 | Ximen Red House market, early modern city |

Historical honesty is built in: content is labeled **historical record / interpretation / legend / unbuilt proposal** — the incense-bag story is presented as legend, and the never-built tram line is marked as an unbuilt plan, not a fact.

## Technical highlights

- **Procedural 3D worlds** — all four acts are generated in code (geometry batching, collision, raycast picking, adaptive resolution); no downloaded scene files.
- **Canvas software-rendering fallback** — if WebGL is unavailable or the context is lost, a hand-built Canvas renderer keeps the same scenes, camera, and interactions playable instead of showing an error page.
- **0.81 MB offline single file** — deterministic build (`scripts/build-bk04.mjs`) packs the game and Three.js into one HTML file; rebuilds are byte-identical.
- **GLB asset pipeline** — hero props (thatched hut, straw shed, fishing net, clay pot, carrying pole) are procedurally modeled in Blender by script, rebuilt deterministically across Blender versions, validated (0 errors / 0 warnings), with LOD tiers and graceful fallback if a model fails to load.
- **Adaptive quality** — high → low → simple tiers based on measured frame time; cross-act GPU resource release (9 models, each disposed exactly once, verified 78/78).
- **Touch-first** — 390×844 phone layout verified: 0% center occlusion by the banyan tree, tap targets with anti-mis-tap negative cases (net holes and gaps don't trigger).
- **Evidence-bound development** — every work ticket ships tool-evidence manifests; `node scripts/verify-tool-evidence.mjs` checks them against the code fingerprint.

## Built with Astra 6.3

The scene engine and its hardest engineering were done by **GPT-6.3 Astra**: the ferry pier and walkable boardwalk (BK-05/06), banyan occlusion control (BK-08), sailboat/canoe recognition (BK-09), reed-bank water and morning mist (BK-10), adaptive degradation (BK-13), and the final integration of the GLB asset pack into the live scene (commit `f521fbb`) — including degradation timing tests and cross-act GPU release verification.

Other models contributed under a strict one-owner-per-bundle pipeline with independent review: asset modeling and rebuild pipelines, offline packaging, review and acceptance. Full breakdown, with what Astra did and did not do: **[docs/showcase/astra-case-study.md](docs/showcase/astra-case-study.md)**. Prompts and process records: `Prompt-Use.md`.

## Run locally

```bash
npm ci
# serve the folder with any static server, then open index.html
npx serve .
```

Tests: `node --test tests/bundle-e/module-contract.test.mjs scripts/tool-evidence.test.mjs` (asset tests additionally need Blender + python3).

## Sources & licensing

Historical content is drawn from public sources including the Longshan Temple and Ximen Red House official materials; interpretation and legend are labeled as such in-game. All 3D assets are procedurally generated for this project (no third-party models in the shipped build; a submitted external asset that failed rights review was rejected and is not credited or used). Three.js is MIT-licensed. Code and prompts are shared for the 12 Days of Astra competition.
