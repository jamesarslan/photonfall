# Photonfall QA

## Local release checks

The production image was built with Docker Compose and exercised through `http://127.0.0.1:8316/` in Chromium. The desktop preview was captured at 1440 × 900. Mobile tests used resized browser viewports.

- Verified a successful health response and license file, an honest 404 for an unknown file, and local font, script and Wasm loading.
- Checked all four presets, pause, controls, ray readout, focus mode and Escape. Confirmed the live diagram and Field guide on desktop and a 390 px viewport.
- Changed disk geometry and Doppler strength, switched gas off and on, picked a different palette, saved a custom scene, reloaded and reopened the saved state. Copied a scene link and confirmed that opening the URL restored its inner radius.
- Downloaded each PNG and checked its format and pixel dimensions at 1920 × 1080, 1080 × 1920, 1600 × 1600 and 3840 × 2160.
- Forced CPU shading with `?cpu` and checked the guide’s renderer label. Interrupted the Wasm request separately and confirmed that the portable solver took over.
- Checked document width at 320, 375, 430, 768, 1024, 1280 and 1440 px. Static screenshots cover the default scene, a blue disk, the CPU path, the export dialog and mobile layout.

## Before publishing a changed renderer

Run the test commands in the README. Repeat the checks above, including the low-power path. Compare the view at inclinations of 0°, 55° and 89°. Increasing mass should change the horizon and orbital readouts without resizing the projected critical curve. Check that the guide overlay never appears in a PNG.

For touch QA on physical devices, try a short vertical drag, two-finger pinch and a complete rotation between portrait and landscape. Confirm that reduced-motion preferences pause playback at startup.
