# Photonfall

Draw light around a black hole. Photonfall is an open-source, browser-based Schwarzschild lensing studio by [James Arslan](https://jamesarslan.com/). Change the camera, inspect individual light paths, mix a color palette and save a clean image. The renderer generates the sky and disk locally.

[Open the studio](https://jamesarslan.com/fun/photonfall/) · [Follow light paths](https://jamesarslan.com/fun/photonfall/#paths) · [See the lensed rings](https://jamesarslan.com/fun/photonfall/#rings) · [Source](https://github.com/jamesarslan/photonfall) · [MITNC-1.0 license](LICENSE)

![Photonfall showing the Ember preset with a luminous disk wrapping around a central shadow](docs/preview.webp)

## Explore

1. **Start with Ember.** Drag vertically for inclination and sideways for roll. Scroll or pinch to zoom. Try Glacier, Orchid or Eclipse for very different views of the same spacetime.
2. **Trace a ray.** Turn on the critical curve in View and move over the image. The readout shows the impact parameter `b` and, if present, the radius of the first disk encounter. A ray can cross glowing gas before it reaches the horizon.
3. **Isolate the lens.** In Disk, turn off the gas. Rotate the view to see multiple images of the same stars. Turn it back on and compare the approaching and receding sides at Doppler strengths of 0% and 100%.
4. **Make a print.** Use Light to mix exposure, bloom and star brightness. Export a landscape, portrait or square PNG. Light paths and WebGL images support 3840 × 2160. The PNG includes the selected rays or rings and omits the controls and critical curve guide.

## Follow the light

In **Light paths**, follow the pulses. Amber rays fall in, turquoise rays escape, and the violet pair approaches the boundary between those outcomes. Raise **Critical proximity** to 100% to see them wind toward the dashed photon orbit. Use **Rays per side** to thin out the field and the speed control to slow the motion.

![Photonfall tracing a family of captured and escaping rays](docs/light-paths.webp)

Switch back to **Image** and enable **Lensed rings**. Gold traces the direct images of four circles in the disk. Cyan traces the secondary images. Hide the gas to see the lines on their own.

Use **Shuffle** to change the whole scene. Its arrow narrows the randomization to the camera, disk, lighting or rays. **Undo shuffle** restores the last scene. A link like [seed 145](https://jamesarslan.com/fun/photonfall/#seed=145&mode=paths) starts from a reproducible mix. Use **Copy link** to include your edits.

| Shortcut | Action |
| --- | --- |
| Space | Play or pause |
| F / Escape | Toggle or leave focus mode |
| L | Switch between the black hole image and light paths |
| S | Shuffle using the selected control group |
| G | Toggle ray inspector and critical curve |
| R | Restore the selected preset |
| 1 through 4 | Choose a built-in scene |
| Arrows, + and − | Tilt, roll and zoom |

The save button replaces one personal preset in browser local storage. **Copy link** encodes just the visual settings in the URL fragment. It does not upload the artwork. There are no accounts, tracking scripts or external data services.

## Self-host

With Docker Compose installed, run these commands from the repository root.

```sh
docker compose up -d --build
```

Open [127.0.0.1:8316](http://127.0.0.1:8316/). The published port listens on the loopback interface. The container runs as an unprivileged user with a read-only filesystem. The small Rust server keeps the static assets in memory, serves `GET` and `HEAD`, and exposes `/healthz`. Rebuild and restart it after changing the app. Stop with `docker compose down`.

### Native development

Use Node.js 24 LTS or newer, npm and stable Rust with rustup. No wasm-pack, database or API key is required.

```sh
rustup target add wasm32-unknown-unknown
npm ci
npm run dev
```

Open the URL Vite prints. After changing `src/lib.rs`, run `npm run wasm` again. To build and serve the production version locally, run the following from the project root.

```sh
npm run build
cargo run --locked --release --bin photonfall
```

Alternatively publish the whole `dist/` directory to a static web host. Vite uses relative asset URLs so subdirectories work. Serve `.wasm` as `application/wasm`. A restrictive Content Security Policy can block WebAssembly compilation. The studio then switches to a smaller JavaScript solver. The field guide identifies the active renderer. Use `?cpu` to try the software path without WebGL.

## What the simulation computes

All lengths use the gravitational radius `r_g = GM/c²`. The observer is distant, the hole has zero spin and the disk is an equatorial plane. The mass slider is in millions of solar masses. It changes the physical horizon radius and orbital timescale. The field of view is expressed in gravitational radii, so keeping the same zoom preserves the apparent image size.

- **Light paths.** Spherical symmetry confines each null geodesic to a plane. In units with `G = M = c = 1`, set `u = 1/r`. Starting at infinity with `u(0) = 0` and `u′(0) = 1/b`, Rust integrates `u″ = 3u² − u` using fourth-order Runge–Kutta. The table has 1,793 impact parameters, concentrated around the critical value `√27`, and 384 steps over `3π`. One extra row stores the escape direction. The portable solver uses 897 rays on the same grid.
- **Path diagram.** The diagram plots the ray plane in areal-radius coordinates. It reflects escaping trajectories about a resolved turning point. Rays that have yet to turn at the end of the numerical table stop there. The translucent disk supplies visual context. The pulses illustrate scaled coordinate time and fade near the horizon.
- **Lensed rings.** For each image position angle, a binary search in the same table solves for the impact parameter that intersects a chosen disk radius at the first or second crossing.
- **Projection.** The WebGL 2 shader interpolates the table and tests up to three intersections with the disk. It reprojects a seeded star field using the integrated escape angle plus an illustrative perspective adjustment. The CPU renderer uses the first luminous crossing and simplified textures. Rays still winding after the final step have no resolved background contribution.
- **Scales.** The Schwarzschild horizon is at `2 r_g`, the photon sphere at `3 r_g`, and stable circular matter orbits begin at `6 r_g`. The projected critical curve has radius `3√3 r_g`. The dark region’s apparent boundary also depends on the emitting gas. The displayed circular orbit period at the inner edge is `2π (GM/c³) r^(3/2)` for a distant observer, with `r` measured in gravitational radii.
- **Light transfer.** At full Doppler strength the disk shading uses `g = sqrt(1 − 3/r) / (1 − ξ r^(−3/2))`, where `ξ` is the axial angular momentum per unit photon energy in the chosen orientation. A `g⁴` factor models bolometric brightness transfer. Lower slider settings reduce the line-of-sight term by design.

**Artistic limits.** The image is a procedural illustration. Gas rotation follows a relative `r^(−3/2)` rate with accelerated playback independent of mass. Turbulence, emission profiles, semi-transparency, the visible rim, colors, bloom and tone mapping are artistic choices. The model omits spin, travel-time variations, magnetic fields, plasma transport and jets. The four scenes are fictional and do not reconstruct an observed source.

## Reading and research

- [Gralla, Holz & Wald, *Black Hole Shadows, Photon Rings, and Lensing Rings* (2019)](https://arxiv.org/abs/1906.00873) explains the distinction between the critical curve, disk images and the observable central darkness.
- [Bruneton, *Real-time High-Quality Rendering of Non-Rotating Black Holes* (2020)](https://arxiv.org/abs/2010.08735) discusses precomputed light paths. Photonfall uses its own numerical table and point sampling.
- [NASA’s guide to black hole anatomy](https://science.nasa.gov/universe/black-holes/anatomy/) explains lensing and the brightness difference caused by Doppler beaming.
- [Event Horizon Telescope, M87* one year later (2025)](https://eventhorizontelescope.org/m87-one-year-later-catching-black-holes-turbulent-accretion-flow) connects variability in the brightest part of the ring to turbulent gas. This motivated the moving filaments.
- [Event Horizon Telescope, probing the jet base of M87* (January 2026)](https://eventhorizontelescope.org/news/2026/01/probing-jet-base-m87s-supermassive-black-hole-0) describes evidence for the possible location of a jet base. Photonfall does not model this outflow.

## Checks

```sh
cargo test --locked
cargo clippy --all-targets -- -D warnings
npm test
npm run build
```

Rust tests check the critical orbit, capture, weak-field bending, a conserved quantity and the static host. Node tests load the compiled Wasm, check the crossing geometry and physical readouts, and compare the portable solver against every second Rust ray. See [QA notes](docs/QA.md) for the browser checklist.

The original code is MITNC-1.0 licensed. [Third-party notices](public/licenses.txt) cover the bundled Space Grotesk and IBM Plex Mono fonts and Lucide icons.
