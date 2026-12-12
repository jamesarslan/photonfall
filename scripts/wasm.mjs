import { execFileSync } from 'node:child_process'
import { copyFileSync } from 'node:fs'
execFileSync('cargo', ['build', '--release', '--locked', '--lib', '--target', 'wasm32-unknown-unknown'], {
  stdio: 'inherit',
})
copyFileSync(
  (process.env.CARGO_TARGET_DIR || 'target') + '/wasm32-unknown-unknown/release/photonfall.wasm',
  'src/rays.wasm',
)
