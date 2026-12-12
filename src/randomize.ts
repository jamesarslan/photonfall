import type { Params } from './field'

export type Scope = 'scene' | 'camera' | 'disk' | 'light' | 'rays'
export function randomScene(base: Params, seed: number, scope: Scope, palettes: number) {
  // A local PRNG keeps a seed independent of texture generation and timing.
  function roll(lo: number, hi: number) {
    let n = (seed += 0x6d2b79f5)
    n = Math.imul(n ^ (n >>> 15), n | 1)
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
    return lo + Math.floor((((n ^ (n >>> 14)) >>> 0) / 4294967296) * (hi - lo + 1))
  }
  const p = { ...base }
  if (scope === 'camera' || scope === 'scene') {
    p.inclination = roll(0, 2) ? roll(57, 88) : roll(8, 56)
    p.roll = roll(-62, 62)
    p.zoom = roll(77, 131) / 100
  }
  if (scope === 'disk' || scope === 'scene') {
    p.gas = true
    p.edge = roll(12, 18) / 2
    p.outer = roll(31, 60) / 2
    p.contrast = roll(32, 97)
    p.boost = roll(22, 96)
  }
  if (scope === 'light' || scope === 'scene') {
    p.palette = (p.palette + roll(1, palettes - 1)) % palettes
    p.exposure = roll(15, 30) / 20
    p.bloom = roll(32, 124)
    p.stars = roll(26, 144)
  }
  if (scope === 'scene') p.mass = roll(1, 100) / 10
  if (scope === 'rays' || (scope === 'scene' && p.mode === 'paths')) {
    p.beams = roll(3, 18)
    p.bend = roll(0, 100)
  }
  return p
}
