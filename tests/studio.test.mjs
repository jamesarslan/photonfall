import test from 'node:test'
import assert from 'node:assert/strict'
import { portable } from '../src/portable.ts'
import { lookup } from '../src/physics.ts'
import { randomScene } from '../src/randomize.ts'
import { impactAt } from '../src/rings.ts'
const base = { mode: 'paths', gas: false, rings: true, beams: 9, bend: 50, speed: 2, palette: 1 }
test('scene shuffle is repeatable and stays inside the studio controls', () => {
  let found = new Set()
  for (let i = 0; i < 500; i++) {
    const p = randomScene(base, i, 'scene', 5)
    assert.deepEqual(p, randomScene(base, i, 'scene', 5))
    assert.ok(p.inclination >= 0 && p.inclination < 90 && Math.abs(p.roll) <= 90)
    assert.ok(
      p.zoom >= 0.55 && p.zoom <= 1.8 && p.edge >= 6 && p.edge <= 11 && p.outer >= 14 && p.outer <= 32,
    )
    assert.ok(
      p.mass >= 0.1 && p.mass <= 10 && p.bend >= 0 && p.bend <= 100 && p.beams >= 3 && p.beams <= 18,
    )
    assert.ok(p.exposure >= 0.1 && p.exposure <= 3 && p.boost >= 0 && p.boost <= 100 && p.gas)
    assert.equal(p.speed, base.speed)
    assert.equal(p.rings, true)
    assert.notEqual(p.palette, base.palette)
    found.add(p.palette)
  }
  assert.equal(found.size, 4)
})
test('partial shuffles leave the rest of the scene intact', () => {
  const keys = {
    camera: ['roll', 'inclination', 'zoom'],
    rays: ['beams', 'bend'],
    light: ['palette', 'exposure', 'bloom', 'stars'],
    disk: ['gas', 'edge', 'outer', 'contrast', 'boost'],
  }
  for (const [scope, allowed] of Object.entries(keys)) {
    const p = randomScene(base, 74, scope, 5)
    for (const k of Object.keys(p)) if (!allowed.includes(k)) assert.equal(p[k], base[k])
    assert.notDeepEqual(p, base)
  }
})
test('both lensed images land on the requested disk radius', () => {
  const table = portable()
  for (const r of [6, 12, 24, 32])
    for (const i of [1, 20, 45, 90, 120, 166, 179, 181, 214, 285, 359]) {
      const phi = (Math.PI * i) / 180
      const b = impactAt(table, phi, r)
      const actual = 1 / lookup(table, b, phi)
      assert.ok(Math.abs(r - actual) < 0.15, JSON.stringify({ r, actual, b, i }))
    }
})
