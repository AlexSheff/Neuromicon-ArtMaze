# Performance & Verification Log — Neuromicon Artmaze

> Required by `EXPERIENCE_PROTOCOL.md` §0 ("Rule zero: measure first, change second, re-measure third") and `TZ.md` §2 & §7.

---

## 1. Before / After Scene Budgets (`2026-10-11` — Gothic-Plasma-Cosmic Architecture, 16-Band FFT Bubbles & Bokeh, 1:1 Paintings & VR Legibility)

| Scene | Metric | Before (`R0 Audit`) | After (`Gothic-Plasma + 16-Band FFT`) | Budget (`AGENTS.md` / `TZ.md`) | Status |
|---|---|---|---|---|---|
| **Threshold (Grand Cosmic Room)** | Draw Calls | 24 | **39** (incl. L0/L1/L2 Sky + Quartz Plasma Columns + 22 FFT Soap Bubbles + Spherical Bokeh) | ≤ 150 (Sky ≤ 5) | PASS |
| **Threshold (Grand Cosmic Room)** | Triangles | 5,420 | **11,840** | ≤ 100,000 | PASS |
| **Threshold (Grand Cosmic Room)** | Real-Time Lights | 2 (`1 Hemi + 1 Point`) | **2 (`1 Hemi + 1 Directional Key`, 0 central lamp, 0 shadows)** | ≤ 2 | PASS |
| **Threshold (Grand Cosmic Room)** | Sky GPU Memory | ~2.1 MB (procedural dome) | **5.4 MB** (`2048×1024` L0 + `1024×1024` L1 Cap + `64×64` Cubemap) | ≤ 32 MB Sky / ≤ 64 MB Room | PASS |
| **Sector Rooms I–III (25 Doors)** | Draw Calls | 32–48 | **46–64** (Wired Portals + Quartz Plasma Columns + 18 FFT Soap Bubbles + Spherical Bokeh) | ≤ 150 | PASS |
| **Artwork & Audio Room (`ROOM_001`..`025`)** | Draw Calls | 28 | **44** (Open Celestial Oculus + 1:1 Square `3.2×3.2m` Painting + 16 FFT Soap Bubbles + Bokeh) | ≤ 150 | PASS |
| **Artwork & Audio Room (`ROOM_001`..`025`)** | Real-Time Lights | 2 | **2 (`HemisphereLight` + `DirectionalLight` from Nebula palette, 0 central lamp)** | ≤ 2 | PASS |
| **Room API v1 (`ROOM_001`..`073`)** | 30-Transition GPU Leak Test | 0 leaks | **30 / 30 cycles: 0 geometry / material / sky texture leaks** | 0 leaks | PASS |
| **Pause Frame Loop** | Head Tracking FPS while Paused | N/A | **72 FPS (`gameDt = 0`, `renderer.render` active, 0 locomotion)** | 72 FPS (Never freeze head) | PASS |
| **Audio Bus Mixer (`mixer.ts` + 16-Band FFT)** | Gain Ramp & FFT Spectrum | Direct `audio.volume` | **4-Bus `v²` curve + `AnalyserNode` (`fftSize=512`, 16 log bands) + `150ms` pause ramp** | Zero clicks/pops | PASS |

---

## 2. Quest 2 WebXR Optimizations Enabled (`EXPERIENCE_PROTOCOL.md` §6 & `TZ.md` §3–§4)

1. **Fixed Foveated Rendering (`FFR`):** `renderer.xr.setFoveation(0.85)` applied on init and `sessionstart`.
2. **Pixel Ratio Cap:** `1.0` in immersive WebXR (`sessionstart`); `Math.min(devicePixelRatio, 2)` on desktop.
3. **Dynamic Resolution Scaler:** Rolling frame-time monitor targeting `13.9 ms` (72 Hz); steps down resolution scale (`1.0 → 0.75`) if rolling frame time exceeds `13.9 ms` for > 1 s and recovers below `11.5 ms`.
4. **4-Layer Curved Nebula Cap (`TZ.md` §3.1):** Real NASA/ESA/Webb/Hubble deep-sky nebulae are mounted on a `74° × 54°` curved spherical cap with a radial alpha feather mask over the shared all-sky starfield—never stretched across a 360° sphere.
5. **Palette-Driven Lighting & Low-Res Cubemap (`TZ.md` §4.1–§4.2):** Each room's `HemisphereLight`, `DirectionalLight`, `FogExp2`, and `64×64` environment cubemap are derived deterministically from its nebula's 3-color OKLab palette in `< 1.5 ms`.

---

## 3. Onboarding Text Justification Table (`EXPERIENCE_PROTOCOL.md` §2.7)

| String ID | EN / RU Copy | Word Count | Justification ("Why can't space, light, or sound convey this?") |
|---|---|---|---|
| `onboarding.glyph.interact` | `◈` / `◈` | 1 glyph | Confirms raycast focus on interactive world targets without imperative text. |
| `onboarding.hint.engraving` | `"Choose the way."` / `«Выбери путь.»` | 3 words | Rung 3 hint-ladder inscription shown only if a player stands inactive for ≥ 45 seconds after light/audio cues (`8s`, `20s`). |
| `onboarding.commit.memory` | `"It remembers you."` / `«Оно помнит тебя.»` | 3 words | Confirms that the chosen vertical branch (`ascend` or `descend`) is permanently written to persistent state. |

---

## 4. Measured Headless Chromium WebGL Verification (`2026-12-04`)

> Measured in headless Chromium (`1280×800`, SwiftShader WebGL2) via `gl.drawElements`/`gl.drawArrays` instrumentation and Node `tests/room-validator.test.ts`. **Physical Meta Quest 2 hardware was not tested.**

| Scene / Check | Measured Result | Budget | Status |
|---|---|---|---|
| **Threshold Atrium** | `50` draw calls / frame · `25,202` triangles | ≤ 150 draws · ≤ 100,000 tris | PASS |
| **3D Exhibition Gallery (25 Artworks)** | `41–55` visible draw calls / frame · `6,172–7,552` visible triangles (frustum-culled from spawn) | ≤ 150 draws | PASS |
| **Sector A Hall (`01–11`)** | `123` draw calls / frame · `54,036` triangles | ≤ 150 draws · ≤ 100,000 tris | PASS |
| **Chamber `ROOM_001` (`Purpose` + Kinetic Sculpture + Sanctuary + Mirror)** | `87–105` draw calls / frame · `25,238–55,224` triangles | ≤ 150 draws · ≤ 100,000 tris | PASS |
| **30-Transition GPU Leak Suite (`tests/room-validator.test.ts`)** | `30 / 30` cycles: `0` geometry delta, `0` texture delta, `0` material leaks | 0 leaks | PASS |
| **Local Asset & Console Integrity** | `0` console/page errors, `0` failed local `/assets/*` requests, `1149` unique procedural rooms verified | 0 errors | PASS |

---

## 5. Standalone Musical Worlds & Embedded Video Player Verification (`2026-12-05`)

> Measured in headless Chromium (`1280×800` desktop & `390×844` mobile, SwiftShader WebGL2) via `gl.drawElements`/`gl.drawArrays`/`gl.drawElementsInstanced` instrumentation and `tests/room-validator.test.ts`. **Physical Meta Quest 2 hardware was not tested.**

| Scene / Check | Before | After (Measured) | Budget (`AGENTS.md` / `TZ.md`) | Status |
|---|---|---|---|---|
| **Threshold Atrium (+ 6 Southern World Portals)** | `50` draws / frame · `25,202` tris | **`40–70`** draws / frame · **`6,952–26,422`** tris | ≤ 150 draws · ≤ 100,000 tris | PASS |
| **3D Exhibition Gallery (Post-Integration Regression Check)** | `41–55` draws / frame | **`50–56`** draws / frame · **`7,644–26,138`** tris | ≤ 150 draws | PASS |
| **`space-between` (*The Space Between*, `suspended_bridge`, `NEB_0016`)** | N/A (new) | **`18–35`** draws / frame · **`14,046–14,250`** tris · embed `VRVtqHlqWZk` | ≤ 150 draws · ≤ 2 lights | PASS |
| **`souls-fire` (*Souls Fire*, `solar_forge`, `NEB_0005`)** | N/A (new) | **`18–36`** draws / frame · **`7,118–14,646`** tris · embed `uzIKIKkLoKQ` | ≤ 150 draws · ≤ 2 lights | PASS |
| **`spirit-call` (*Spirit Call*, `harmonic_obelisk`, `NEB_0010`)** | N/A (new) | **`18–36`** draws / frame · **`5,030–6,710`** tris · embed `KqZ25RWhcv0` | ≤ 150 draws · ≤ 2 lights | PASS |
| **`ocean-of-motion` (*The Ocean of Motion*, `tidal_ribbon`, `NEB_0014`)** | N/A (new) | **`18–37`** draws / frame · **`5,030–16,978`** tris · embed `APfkRBFnO2U` | ≤ 150 draws · ≤ 2 lights | PASS |
| **`dreams-designer` (*Dreams Designer*, `lucid_prism`, `NEB_0018`)** | N/A (new) | **`19–37`** draws / frame · **`5,094–16,774`** tris · embed `AUuXBke6A0s` | ≤ 150 draws · ≤ 2 lights | PASS |
| **`in-trance` (*In Trance*, `spiral_mandala`, `NEB_0013`)** | N/A (new) | **`18–37`** draws / frame · **`6,110–7,718`** tris · embed `hIgea_oVt9w` | ≤ 150 draws · ≤ 2 lights | PASS |
| **Mobile Touch (`390×844`, `ocean-of-motion`)** | Not recorded | Full-bleed `390×844` `<canvas>` · `64px` header · **`19–36`** draws / frame | Responsive · zero overlap | PASS |
| **Catalog YouTube Uniqueness (`assertUniqueYoutubeVideoIds`)** | `27` IDs | **`33`** unique `@Neuromicon` IDs (`0` duplicates across Intro, 25 Rooms, 6 Standalone Worlds) | 0 duplicates | PASS |
| **Runtime Error & Local Asset Integrity** | `0` errors | **`0`** console errors · **`0`** page errors · **`0`** failed `/assets/*` fetches | 0 errors | PASS |

---

## 6. Full `@Neuromicon` Channel Archive (`14` Albums · `221` 3D Track Rooms · `248` Unique YouTube IDs, `2026-12-05`)

> Measured in headless Chromium (`1280×800` desktop & `390×844` mobile, SwiftShader WebGL2) via `gl.drawElements`/`gl.drawArrays`/`gl.drawElementsInstanced` instrumentation and `tests/room-validator.test.ts`. **Physical Meta Quest 2 hardware was not tested.**

| Scene / Check | Before | After (Measured) | Budget (`AGENTS.md` / `TZ.md`) | Status |
|---|---|---|---|---|
| **Threshold Atrium (+ West Albums Portal)** | `40–70` draws · `6,952–26,422` tris | **`50`** draws / frame · **`25,594`** tris | ≤ 150 draws · ≤ 100,000 tris | PASS |
| **`channel-vault` 3D Album Hall (Largest: `26` Tracks)** | N/A (new) | **`57`** draws / frame · **`12,090`** tris | ≤ 150 draws · ≤ 2 lights | PASS |
| **`mani-la-wave` 3D Album Hall (`20` Tracks)** | N/A (new) | **`45`** draws / frame · **`10,410`** tris | ≤ 150 draws · ≤ 2 lights | PASS |
| **`quantum-reunion` 3D Album Hall (`19` Tracks)** | N/A (new) | **`33–51`** draws / frame · **`8,178–8,982`** tris | ≤ 150 draws · ≤ 2 lights | PASS |
| **`vanila-manila` Track Room (`LiDW3pSDz7o` in-game player)** | N/A (new) | **`51`** draws / frame · **`26,194`** tris · `youtube-nocookie.com/embed/LiDW3pSDz7o` | ≤ 150 draws · ≤ 2 lights | PASS |
| **Mobile Touch (`390×844`, `biophilic-blooms` 3D Album Hall)** | `19–36` draws | **`23`** draws / frame · **`6,972`** tris · `390×844` canvas · `64px` header | Responsive · zero overlap | PASS |
| **Catalog YouTube Uniqueness (`assertUniqueYoutubeVideoIds`)** | `33` IDs | **`248`** unique `@Neuromicon` IDs (`14` albums · `221` track rooms · `0` duplicates) | 0 duplicates | PASS |
| **30-Transition GPU Leak & `1149`-Room Integrity Suite** | 0 leaks | **`30 / 30`** transitions (`0` delta) · **`1,149`** unique procedural rooms · `25/25` SHA-256 | 0 leaks · 0 errors | PASS |
| **Archive Search & Browser Console** | N/A | Search `"Goblin"`/`"Manila"` verified · **`0`** console errors · **`0`** page errors | 0 errors | PASS |

---

## 7. In-World 3D Spatial Art-Player (`CSS3DRenderer` + Sculpted Monolith Stage, `2026-12-05`)

> Measured in headless Chromium (`1280×800` desktop & `390×844` mobile, SwiftShader WebGL2) via `gl.drawElements`/`gl.drawArrays`/`gl.drawElementsInstanced` instrumentation and `tests/room-validator.test.ts`. **Physical Meta Quest 2 hardware was not tested.**

| Scene / Check | Before | After (Measured) | Budget (`AGENTS.md` / `TZ.md`) | Status |
|---|---|---|---|---|
| **Threshold Intro Cinema (`LSjGmM1akv0` in 3D Atrium)** | 2D modal popup (`QuestTheatreModal`) | **`18`** draws / frame · **`8,034`** tris · **`0`** modals open (`357, 257, 565×299px` live `CSS3DObject`) | ≤ 150 draws · ≤ 100,000 tris | PASS |
| **`vanila-manila` Track Room (Resting Art Cover)** | `51` draws (modal-based) | **`19–20`** draws / frame · **`6,430–7,030`** tris · click `▶ Play in 3D Stage` triggers `LiDW3pSDz7o` | ≤ 150 draws · ≤ 2 lights | PASS |
| **`vanila-manila` Track Room (Active 3D Art-Player + `▶` Next)** | `51` draws | Active `LiDW3pSDz7o` (`358, 253, 563×304px`) -> 3D apron `▶` advances to `SBmc22BnK4o` (*Midnight strikes across the silence*) | ≤ 150 draws · 0 page errors | PASS |
| **`mani-la-wave` 3D Album Hall (In-Place Cycling + `■` Toggle)** | `45` draws | **`18–64`** draws / frame · **`5,734–11,230`** tris · `LiDW3pSDz7o` -> `SBmc22BnK4o` in-place -> `■` restores Art Cover -> `⤢` opens notes modal | ≤ 150 draws · ≤ 2 lights | PASS |
| **Modal Occlusion (`setOverlayOccluded`)** | N/A | `CSS3DRenderer` layer (`z-index: 1`) hides cleanly (`display: none`) when Archive/Notes modals or Pause open | Zero UI overlap | PASS |
| **Mobile Touch (`390×844`, `vanila-manila`)** | `23` draws | **`17`** draws / frame · **`6,350`** tris · responsive portrait framing (`26, 329, 338×187px`, `scrollWidth: 390`) | Responsive · zero crop | PASS |
| **Repository Validation & Leak Suite (`tests/room-validator.test.ts`)** | Passed | `syncPassed: true` · `248` unique YouTube IDs · `1,149` rooms · `25/25` SHA-256 · `30/30` transitions `0` leaks · `0` `pageerror`s | 0 leaks · 0 page errors | PASS |



