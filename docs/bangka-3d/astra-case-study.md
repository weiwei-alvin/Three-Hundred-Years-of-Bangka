# Astra 6.3 Case Study — Three Hundred Years of Bangka

How GPT-6.3 Astra was actually used in this project, what it built, how it was verified, and where other models did the work. Nothing here is credited to Astra that another model produced.

## The setup

One human product owner, a pipeline of AI workers, 38 work tickets (BK-01…BK-38) grouped into bundles. Rules that shaped everything:

- **One owner per bundle.** The scene body (`index.html`) belonged to Astra 6.3 exclusively — no other model edited it.
- **Maker, next maker, reviewer are three different parties.** Nobody reviews their own work; review runs in parallel and never blocks the next bundle.
- **Evidence or it didn't happen.** Every ticket ships a tool-evidence manifest bound to the code fingerprint; `scripts/verify-tool-evidence.mjs` re-checks it. Screenshots, test logs, and hashes are committed, not described.
- **Gates are real.** G1 (phone playability) and G2 (full riverbank act) require on-device verification by the human owner — models cannot sign them off.

## What Astra 6.3 built

### BK-05 / BK-06 — Ferry pier and a boardwalk you can walk to the end
Same-site loading of the ferry sample with graceful continuation on failure, and a rebuilt wooden boardwalk with collision that holds along its full length. These set the pattern for the whole project: interaction correctness (hit the right word card) is tested separately from appearance, so reskinning never breaks gameplay.

### BK-08 — A banyan tree you can approach that doesn't block the river
The hard problem was occlusion: a large tree near the spawn view. Astra tuned placement and canopy so phone viewport (390×844) center occlusion measured **0.0447 against a ≤0.10 budget**, later **0%** in the integrated build — while desktop close-ups still read as a real tree.

### BK-09 — Sailboat vs. dugout canoe, recognizable from the boardwalk
Silhouette-first modeling: from the player's actual viewpoint, the two vessel types must be distinguishable at a glance, because the word cards teach exactly that distinction.

### BK-10 — Reed bank: water texture, morning mist, shoreline
Atmosphere with a performance budget. Route performance under SwiftShader software rendering measured below threshold (FPS 8.2) — correctly identified as a simulation limit, not a product defect, and deferred to real-device measurement instead of being "fixed" blind.

### BK-13 — Adaptive degradation on low-end devices
Quality tiers (high → low → simple) driven by measured frame time, with thresholds verified at 24/30/55. The game gets simpler before it gets unplayable.

### Bundle E integration (`f521fbb`) — GLB asset pack into the live scene
The asset pack (two hero houses, four non-scoring background houses, fishing net, clay pot, carrying pole) was modeled by another pipeline (see below); Astra integrated it into `index.html`: doorway pass-through (1.32 m frame, 957 open-area probe points in the straw shed, zero invisible walls), background houses excluded from scoring, three-object hit detection with anti-mis-tap negative cases (60/60 net holes stay open), clay-pot SHA-256 lock preserved, 390×844 occlusion 0%, degradation sequencing, and **cross-act GPU resource release: 9 models, 78/78 checks, each disposed exactly once**. 564 automated test groups, 35/35 passing; offline single file rebuilt byte-identical at 780,947 bytes.

Independent re-verification (by a different model, on a separate review branch) confirmed: remote SHA match, tool evidence verified for BK-04/11/12, contract tests 33/33, scene tests passing. Asset tests were re-run on a real Windows machine with Blender 5.3: shelters and gear **ALL PASS, exit 0**.

## The performance story (an honest one)

Cloud SwiftShader cold-start measured 8.29 s (online) / 7.01 s (offline) against a 5 s target — flagged P2, not waived. On the owner's real phone, the integrated build is interactive **within ~3 seconds** and scrolls smoothly; **G1 gate passed on device**. The simulation number was kept in the record rather than deleted, and the gate was decided by the device, not the simulator.

## What Astra did not do

- **Asset modeling** (BK-11 shelters, BK-12 gear): procedural Blender scripts, deterministic rebuilds across Blender versions, visual-equivalence texture checks — built by a Gemini-based agent swarm, reviewed independently.
- **Offline single-file packaging** (BK-04) and several content bundles: Claude.
- **Reviews and acceptance**: rotating reviewers (Claude, Gemini, GPT-6.2, and the coordinator), never the maker.
- **Art direction calls and gate sign-off**: the human owner. When the owner judged the scene "still rough" on device, that became a new ticket (BK-38, art upgrade) rather than a debate.

One external asset submission failed rights review and was rejected; it is not in the build and not credited anywhere public.

## Why this division worked

Astra 6.3 held the single most regression-prone surface — one large scene file where rendering, collision, picking, degradation, and resource lifecycle interact — while other models produced bounded, independently verifiable artifacts (models, packages, reviews) that Astra then integrated. Every handoff was a commit hash plus evidence, so integration disputes were settled by re-running tests, not by argument.

## Reproduce it

```bash
npm ci
node scripts/verify-tool-evidence.mjs <base-sha> 'BK-11 BK-12'
node --test tests/bundle-e/module-contract.test.mjs scripts/tool-evidence.test.mjs
node tests/bundle-e/shelters-asset.mjs   # needs Blender + python3
node tests/bundle-e/gear-asset.mjs
```

Play: https://bangka-g1-preview.cerulean-apogee.workers.dev · Offline: `dist/bangka-lite.html`
