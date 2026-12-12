import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { bc, lookup, probe, scale, orbit } from '../src/physics.ts'

const { instance } = await WebAssembly.instantiate(readFileSync(new URL('../src/rays.wasm', import.meta.url)))
const engine = instance.exports,
  columns = engine.columns(),
  steps = engine.steps(),
  ptr = engine.rays()
const table = { columns, steps, data: new Float32Array(engine.memory.buffer, ptr, columns * (steps + 2)) }
test('Rust integrates finite light rays into one immutable table', () => {
  assert.equal(engine.rays(), ptr)
  assert(table.data.every(Number.isFinite))
  assert.equal(lookup(table, 10, 0), 0)
  assert(Math.abs(lookup(table, bc, 3 * Math.PI) - 1 / 3) < 0.001)
})
test('capture, strong deflection and the weak-field limit', () => {
  assert.equal(lookup(table, bc - 0.1, -1), -1)
  assert(lookup(table, bc + 0.1, -1) > 2 * Math.PI)
  assert(Math.abs(lookup(table, 90, -1) - Math.PI - 4 / 90) < 0.002)
})
test('face-on symmetry and first crossing with camera roll', () => {
  const direct = probe(table, 9, 0, 0, 0, 6, 21)
  const rotated = probe(table, 0, 9, 0, 90, 6, 21)
  assert.equal(direct.end, 'Escapes')
  assert(direct.disk > 6 && direct.disk < 10)
  assert.equal(rotated.disk, direct.disk)
  assert.equal(probe(table, 0, 0, 75, 0, 6, 21).end, 'Captured')
})
test('the display scale follows zoom while physical scales follow mass', () => {
  assert(Math.abs(scale(900, 620, 1.5) / scale(900, 620, 1) - 1.5) < 1e-12)
  const a = orbit(4.3, 6),
    b = orbit(8.6, 6)
  assert(Math.abs(a.horizonKm - 12.7e6) < 3000)
  assert(a.seconds > 1950 && a.seconds < 1960)
  assert.equal(b.seconds, 2 * a.seconds)
  assert.equal(b.horizonKm, 2 * a.horizonKm)
  assert(Math.abs(orbit(4.3, 12).seconds / a.seconds - 2 ** 1.5) < 1e-8)
})

test('portable tables agree with every second Rust ray', async () => {
  const { portable } = await import('../src/portable.ts')
  const js = portable()
  assert.equal(js.steps, steps)
  for (let row = 0; row < steps + 2; row++)
    for (let col = 0; col < js.columns; col++) {
      assert(Math.abs(table.data[row * columns + 2 * col] - js.data[row * js.columns + col]) < 0.00001)
    }
})
