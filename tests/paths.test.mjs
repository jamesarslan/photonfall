import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { bc, lookup } from '../src/physics.ts'
import { portable } from '../src/portable.ts'
import { beamFamily, diagramScale, featuredImpact, position, trajectory } from '../src/paths.ts'

const { instance } = await WebAssembly.instantiate(readFileSync(new URL('../src/rays.wasm', import.meta.url)))
const e = instance.exports,
  columns = e.columns(),
  steps = e.steps(),
  ptr = e.rays()
const table = { columns, steps, data: new Float32Array(e.memory.buffer, ptr, columns * (steps + 2)) }
const radius = (point) => Math.hypot(point.x, point.y)
const close = (a, b, tolerance = 1e-8) => assert(Math.abs(a - b) < tolerance, `${a} vs ${b}`)

test('Each side includes capture, a distinct featured ray and escape', () => {
  close(featuredImpact(100), bc)
  close(featuredImpact(50), bc + 1 / 16)
  for (let n = 3; n <= 18; n++) {
    const { family, featured } = beamFamily(n, 0)
    assert.equal(family.length, n)
    assert(family.slice(0, featured).every((b) => b < bc))
    assert(family.slice(featured + 1).every((b) => b > featuredImpact(0)))
    assert(family.every((b, i) => !i || b > family[i - 1]))
  }
  close(diagramScale(1920, 1080, 1.2) / diagramScale(960, 540, 0.6), 4)
})

test('Captured rays end exactly at the horizon, never at the table sentinel', () => {
  for (const b of [0, 0.5, 1.5, 2.4, 4.2, 5.08]) {
    const { points, end } = trajectory(table, b)
    assert.equal(end, 'horizon')
    close(radius(points.at(-1)), 2)
    assert(points.every((p, i) => !i || radius(p) < radius(points[i - 1])))
    close(points[0].y, b)
  }
  const ray = trajectory(table, 0),
    a = ray.points[0],
    b = ray.points[60]
  // Radial null rays advance by exactly the difference in tortoise radius.
  const tortoise = (r) => r + 2 * Math.log(r / 2 - 1)
  close(b.time - a.time, tortoise(radius(a)) - tortoise(radius(b)))
  const inward = position(ray, b.time + 0.05)
  const far = position(ray, 0.05)
  assert(Math.abs(inward.x - b.x) < 0.2 * Math.abs(far.x - a.x))
})

test('Apsidal symmetry reproduces the integrated escape angle and turning radius', () => {
  for (const b of [5.24, 5.42, 6.42, 8, 10, 20, 45, 95]) {
    const { points, end } = trajectory(table, b)
    assert.equal(end, 'infinity')
    const entry = points[0],
      exit = points.at(-1),
      turn = points[(points.length - 1) / 2]
    const r = radius(turn)
    assert(r > 3)
    close(b, r / Math.sqrt(1 - 2 / r), 0.00025)
    close(radius(entry), radius(exit))
    close(entry.phi + exit.phi, lookup(table, b, -1), 0.001)
    close(exit.time, 2 * turn.time, 0.000001)
    assert(points.every((p, i) => !i || p.time > points[i - 1].time))
  }
})

test('Winding rays escape beyond 3π when a turning point is resolved', () => {
  const ray = trajectory(table, featuredImpact(81))
  assert.equal(ray.end, 'infinity')
  assert(ray.points.at(-1).phi > 3 * Math.PI)
  const critical = trajectory(table, bc)
  assert.equal(critical.end, 'limit')
  close(critical.points.at(-1).phi, 3 * Math.PI)
  close(radius(critical.points.at(-1)), 3, 0.001)
})

test('Playback is symmetric and finite for both numerical back ends', () => {
  const js = portable()
  for (let n = 0; n <= 100; n++) {
    const impact = featuredImpact(n)
    const native = trajectory(table, impact),
      fallback = trajectory(js, -impact)
    for (const ray of [native, fallback]) {
      assert(
        ray.points.every(
          (p, i) => Number.isFinite(p.time) && radius(p) > 2.999 && (!i || p.time > ray.points[i - 1].time),
        ),
      )
    }
    const a = position(native, 104),
      b = position(fallback, 104)
    close(a.x, b.x, 0.002)
    close(a.y, -b.y, 0.002)
  }
  assert.throws(() => trajectory(table, Infinity), RangeError)
})
