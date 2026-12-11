# Zumrad arxipelag

A real-time tropical archipelago in the browser, built with three.js (WebGL2):

- **Ocean** — 32-wave Gerstner spectrum shared by the GPU surface and a CPU sampler; refraction and
  depth-based absorption from the opaque scene, HDR sky + planar reflections, GGX sun glint,
  Jacobian crest foam, shore surf and a boat wake.
- **Underwater** — Snell's window, total internal reflection, light shafts, sea-floor caustics,
  lens droplets when the camera breaks the surface.
- **Islands** — procedural karst towers with strata, a beach island with trees, triplanar PBR texturing.
- **Boat** — procedural fishing boat with buoyancy, wake and bow spray.
- **Camera** — six cinematic drone shots, plus free orbit and boat-follow modes.
- **Sound** — CC0 field recordings mixed live from the camera state: open sea, positional surf on the
  nearest coastline, altitude wind and gusts, gulls, a Doppler-shifted boat engine and hull lapping;
  under water the air is low-passed, a deep bed fades in, and dive/surface splashes play on the transitions.

## The page

English first, with an Uzbek switch (`?lang=uz`, the button at the top right, or an Uzbek browser language; the choice is
saved). While the 70 MB of assets load, a poster shows; when the scene is ready the **Enter the archipelago** button starts
the cinematic and turns the sound on. The HUD is small (shot card, Free camera, Sound, Controls); sea state, volume,
cinematic/boat modes and statistics are in the Controls panel. If frames stay slow the pixel ratio drops to 0.75, then the
shadow map shrinks.

## Run

```bash
npm install
npm run dev      # http://localhost:5190
npm run build    # static site in dist/
```

## Checks and the artifact build

```bash
npm run build
cd tools && npm ci && node check.mjs          # 41 browser checks; --self-test proves the helpers reject bad cases
cd .. && node tools/build-artifact.mjs        # dist-artifact/ for the Claude Artifact, see docs/ARTIFACT.md
```

Set `CHROMIUM_PATH` to a Chrome binary if Playwright's own Chromium does not start.

## Layout

| File | Purpose |
|---|---|
| `src/waves.js` | Wave spectrum (GPU GLSL + CPU sampler) |
| `src/i18n.js` | English and Uzbek text, language choice |
| `src/assets.js` | Sky and tree loading (normal files, or base64 for the artifact) |
| `tools/check.mjs`, `tools/build-artifact.mjs` | Browser checks; the artifact build |
| `src/ocean.js` | Ocean shader and the water render pass (refraction, reflection) |
| `src/terrain.js` | Heightfield, triplanar material, rocks, far islets |
| `src/boat.js` | Boat geometry, buoyancy, wake, spray |
| `src/cinematic.js` | Shot list and director |
| `src/post.js` | Underwater, droplets, grade, fades |
| `src/audio.js` | Soundscape (Web Audio, HRTF panners, underwater filter) |

Asset credits: [`public/assets/CREDITS.md`](public/assets/CREDITS.md) (Poly Haven CC0, three.js MIT).
