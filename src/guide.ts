export const guide = (mode: string) => `
<p class="intro">You’re looking at a non-rotating black hole. A thin disk of hot gas circles it. Each pixel follows light backwards, from a distant observer toward the disk or a synthetic sky.</p>
<h3>Two ways to see light bend</h3>
<p>In Image, turn on Lensed rings under View. The gold lines trace direct images of four circles in the disk. Cyan traces the second image of each circle, where the light travels further around the hole. Switch off the gas to isolate the curves.</p>
<p>Light paths shows a slice through the center, with rays approaching from one side. Follow a turquoise ray out of view, or watch an amber ray fall in. Raise Critical proximity to bend the violet rays closer to the dashed photon orbit. Camera roll rotates the diagram. Inclination tilts the decorative disk.</p>
<p>The path view uses areal radius for distance from the center. The pulses illustrate coordinate time at a scaled speed and fade near the horizon. The dashed orbit here and the critical curve in Image represent different distances.</p>
<h3>Try three experiments</h3>
<ol>
<li><strong>See behind the hole.</strong> In View, raise inclination toward 89°. The arch above the dark center is light from the far side of the disk, bent into view. Drag vertically to tilt and horizontally to roll. Pinch or scroll to zoom.</li>
<li><strong>Follow a star.</strong> Switch off the accretion disk in Disk. Change inclination. Distant stars appear to stretch and repeat as their light follows different paths.</li>
<li><strong>Watch the approaching gas.</strong> Turn the disk back on. Set Doppler strength to 100%, then to zero. At a steep viewing angle the approaching side looks much brighter.</li>
</ol>
<h3>The dark center</h3>
<p>Our length unit is the gravitational radius rɢ = GM/c². The horizon is at 2 rɢ. Light can orbit at 3 rɢ, and stable circular orbits for matter start at 6 rɢ. The guide traces a projected critical curve of radius √27 rɢ. The dark region you see also depends on which parts of the disk emit light.</p>
<p>The mass control uses millions of solar masses. It changes the physical horizon size and the distant observer’s circular orbit period at the inner disk edge. The camera scales with the hole, so its apparent size stays fixed.</p>
<p>Enable the critical curve and move the pointer over the image to trace a ray. The readout shows its impact parameter b and the first visible disk radius. The path can cross the glowing disk before it falls in or escapes. Very close to the curve, some paths wind beyond the solver’s range.</p>
<h3>How the image is made</h3>
<p>Rust and WebAssembly solve the Schwarzschild null geodesic equation with a fourth-order Runge–Kutta method. The renderer samples up to three disk crossings along each ray. At full Doppler strength, the circular-orbit frequency shift contributes a g⁴ brightness factor.</p>
<p>Renderer: <strong>${mode}</strong>. If the browser blocks WebAssembly, a smaller JavaScript table uses the same equations. The CPU version uses simplified shading and the first visible crossing. The orbit readout is physical. Playback is accelerated and independent of mass. Turbulence, emission falloff, transparency, the bright rim, color and glow are artistic. This model omits spin, travel-time variations and plasma radiative transfer.</p>
<h3>Research and context</h3>
<p>The Event Horizon Telescope team found that turbulent gas helps explain why the brightest region of M87* moved between observations. Photonfall illustrates this idea with animated patterns. It does not reproduce those observations.</p><p>In January 2026, researchers used EHT observations to <a href="https://eventhorizontelescope.org/news/2026/01/probing-jet-base-m87s-supermassive-black-hole-0" target="_blank" rel="noopener">locate the possible base of the M87* jet</a>. Jets and their magnetic fields are outside this model.</p>
<ul>
<li><a href="https://arxiv.org/abs/1906.00873" target="_blank" rel="noopener">Gralla, Holz &amp; Wald · Shadows and lensing rings (2019) ↗</a></li>
<li><a href="https://arxiv.org/abs/2010.08735" target="_blank" rel="noopener">Bruneton · Real-time rendering of non-rotating black holes (2020) ↗</a></li>
<li><a href="https://science.nasa.gov/universe/black-holes/anatomy/" target="_blank" rel="noopener">NASA · Black hole anatomy and Doppler beaming ↗</a></li>
<li><a href="https://eventhorizontelescope.org/m87-one-year-later-catching-black-holes-turbulent-accretion-flow" target="_blank" rel="noopener">Event Horizon Telescope · M87* turbulence (2025) ↗</a></li>
</ul>
<h3>Studio shortcuts</h3>
<p>L to switch views · S to shuffle · Space to pause · F for focus mode · G for the critical curve · R to reset · 1–4 for presets · Arrow keys to tilt and roll · + and − to zoom.</p>
<p>Shuffle changes the full scene. Use its arrow to change only the camera, disk, light or rays. Undo goes back to the moment before the last shuffle.</p><p>Save stores one personal preset in this browser. Saving again replaces it. Copy link encodes your scene settings in the URL.</p>
<footer>Made by <a href="https://jamesarslan.com/" target="_blank" rel="noopener">James Arslan</a> · <a href="https://github.com/jamesarslan/photonfall" target="_blank" rel="noopener">Source on GitHub ↗</a> · <a href="./licenses.txt" target="_blank" rel="noopener">Licenses</a></footer>`
