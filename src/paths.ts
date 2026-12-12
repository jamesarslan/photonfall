import type { Params } from './field'
import type { Renderer } from './render'
import { bc, type Paths } from './physics.ts'

const tau = 2 * Math.PI
const bound = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x))
export const diagramScale = (w: number, h: number, zoom: number) => Math.min(w / 21, h / 21.5) * zoom
export const featuredImpact = (bend: number) => bc + 0.5 * (1 - bound(bend / 100)) ** 3

type Sample = { x: number; y: number; phi: number; time: number }
type Ending = 'horizon' | 'infinity' | 'limit'
export type Trajectory = { b: number; points: Sample[]; end: Ending }

// A plane through the center, in areal-radius coordinates. Unlike a camera
// image this diagram has a horizon at r=2, not a silhouette of radius b_c.
// The sign of b selects the reflection in the incoming beam's symmetry axis.
export function trajectory(table: Paths, b: number): Trajectory {
  const magnitude = Math.abs(b),
    side = Math.sign(b)
  if (!Number.isFinite(b) || magnitude > bc + 96)
    throw new RangeError('Impact parameter outside the ray table')
  const delta = (1.5 * tau) / table.steps
  const points: Sample[] = []
  let radius = 0,
    angle = 0,
    time = 0
  function append(phi: number, r: number) {
    if (points.length) {
      // ds²=0 gives dt² = dr*² + r² dφ²/(1−2/r). Use the exact tortoise
      // increment and midpoint transverse term. Horizon arrival takes infinite
      // Schwarzschild time. End the drawing at r=2 and fade pulses before it.
      const mid = 0.5 * (radius + r)
      const radial = r - radius + 2 * Math.log(Math.max(0.00001, r - 2) / Math.max(0.00001, radius - 2))
      const transverse = (mid * (phi - angle)) / Math.sqrt(1 - 2 / mid)
      time += Math.hypot(radial, transverse)
    }
    radius = r
    angle = phi
    points.push({ x: -r * Math.cos(phi), y: side * r * Math.sin(phi), phi, time })
  }

  // The domain on screen is much smaller than the clipping radius. The first
  // and last plotted points use the far-field incoming / outgoing asymptotes.
  const extent = Math.max(100, 2 * magnitude)
  if (magnitude === 0) {
    for (let i = 0; i < 120; i++) append(0, 2 + (extent - 2) * Math.exp(-i * 0.1))
    append(0, 2)
    return { b, points, end: 'horizon' }
  }
  append(Math.asin(magnitude / extent), extent)
  // Match the quadratic impact spacing of the Rust and portable tables.
  // Interpolate in b itself (not in the column index): close to b_c a tiny
  // interpolation bias can swing the outgoing branch through many degrees.
  const half = (table.columns - 1) / 2
  const sideOfCritical = magnitude < bc ? -1 : 1
  const q2 = (half * half * Math.abs(magnitude - bc)) / (magnitude < bc ? bc : 96)
  const bin = Math.min(half - 1, Math.floor(Math.sqrt(q2)))
  const mix = (q2 - bin * bin) / (2 * bin + 1)
  let previous = 0,
    older = 0
  for (let j = 1; j <= table.steps; j++) {
    const phi = delta * j
    const index = j * table.columns + half + sideOfCritical * bin
    const u = table.data[index] * (1 - mix) + table.data[index + sideOfCritical] * mix
    // Rust uses 1 and 0 as terminal sentinels. An interpolation cell can
    // straddle the last step. Recover the short remaining interval to u=.5
    // from the incoming first integral instead of drawing the sentinel.
    if (magnitude < bc && (u >= 0.5 || u - previous > delta / magnitude + 0.0001)) {
      const rate = Math.sqrt(Math.max(0, 1 / magnitude ** 2 - previous ** 2 + 2 * previous ** 3))
      const terminal = (j - 1) * delta + (2 * (0.5 - previous)) / (rate + 1 / magnitude)
      append(terminal, 2)
      return { b, points, end: 'horizon' }
    }
    if (magnitude > bc && u < previous) {
      // u''=3u²−u is autonomous and u'=0 at periapsis. Reflect the sampled
      // incoming branch across the apsidal line. This retains a full escape
      // even when a winding ray would otherwise be cut off by the 3π table.
      // A quadratic fit locates the turning angle between two sample rows.
      const offset = (older - u) / (2 * (older - 2 * previous + u))
      const turn = (j - 1 + offset) * delta
      const peak = previous + ((u - older) * offset) / 4
      if (angle >= turn - 1e-10) {
        points.pop()
        const last = points[points.length - 1]
        radius = Math.hypot(last.x, last.y)
        angle = last.phi
        time = last.time
      }
      append(turn, 1 / peak)
      for (let i = points.length - 2; i >= 0; i--) {
        const sample = points[i]
        append(2 * turn - sample.phi, Math.hypot(sample.x, sample.y))
      }
      return { b, points, end: 'infinity' }
    }
    if (u > 1 / extent && phi > angle) append(phi, 1 / u)
    older = previous
    previous = u
  }
  return { b, points, end: 'limit' }
}

export function beamFamily(beams: number, bend: number) {
  const count = bound(Math.round(beams), 3, 18)
  const inner = Math.max(1, Math.round((count - 1) * 0.39))
  const outer = count - inner - 1
  const family: number[] = []
  for (let i = 0; i < inner; i++) family.push((4.58 * (i + 0.58)) / (inner - 0.18))
  family.push(featuredImpact(bend))
  for (let i = 0; i < outer; i++) {
    const t = outer === 1 ? 0.4 : i / (outer - 1)
    family.push(5.96 + 4.07 * (0.63 * t + 0.37 * t * t))
  }
  return { family, featured: inner }
}

// Monotone time samples let moving highlights use logarithmic lookup without
// walking all 384 angular steps for every point in a pulse trail.
export function position(ray: Trajectory, time: number) {
  const points = ray.points
  let lo = 0,
    hi = points.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (points[mid].time > time) hi = mid
    else lo = mid
  }
  const a = points[lo],
    b = points[hi]
  const u = bound((time - a.time) / (b.time - a.time))
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }
}

type Ink = CanvasRenderingContext2D
type Tint = readonly [string, string]
const teal: Tint = ['#56e1df', '#d4fff8']
const amber: Tint = ['#ffad58', '#fff0bc']
const violet: Tint = ['#c09aff', '#fbebff']
// Dimmer shades than the camera palettes so a ray remains visible through
// the illustrative, optically thin annulus.
const dust: Tint[] = [
  ['#cf4d21', '#ffd590'],
  ['#315ddd', '#83e7ff'],
  ['#923ad3', '#ffa5fb'],
  ['#697d99', '#e6fbff'],
  ['#079e86', '#9affce'],
]

function noise(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
function circle(g: Ink, r: number) {
  g.beginPath()
  g.arc(0, 0, r, 0, tau)
}
function glow(g: Ink, x: number, y: number, r: number, color: string, power: number) {
  const gradient = g.createRadialGradient(x, y, 0, x, y, r)
  gradient.addColorStop(0, color)
  gradient.addColorStop(0.28, color + '88')
  gradient.addColorStop(1, color + '00')
  g.globalAlpha = power
  g.fillStyle = gradient
  g.fillRect(x - r, y - r, 2 * r, 2 * r)
}

// A seeded plate avoids rebuilding dust, stars, the disk and curve geometry
// for every animation frame. A change of size (including export) repaints it.
function sky(g: Ink, w: number, h: number, p: Params) {
  const rand = noise(3207357)
  const unit = Math.min(w, h) / 720
  g.fillStyle = '#03060c'
  g.fillRect(0, 0, w, h)
  g.globalCompositeOperation = 'lighter'
  const density = bound((p.stars / 78) * p.exposure ** 0.35, 0, 1.8)
  glow(g, 0.5 * w, 0.5 * h, 0.91 * Math.max(w, h), '#0a1c30', 0.65)
  const count = 1400 * Math.max(w / h, h / w)
  for (let i = 0; i < count && density > 0; i++) {
    const x = rand() * w,
      y = rand() * h,
      level = rand() ** 7
    const color = i % 11 === 0 ? '#ffd3ae' : i % 4 === 0 ? '#84b4ff' : '#ccdeef'
    if (level > 0.93) glow(g, x, y, (2 + 5 * rand()) * unit, color, 0.075 * density)
    g.fillStyle = color
    g.globalAlpha = bound((0.035 + 0.59 * level) * density)
    const size = (0.5 + 1.04 * level) * unit
    g.fillRect(x, y, size, size)
  }
  g.globalAlpha = 1
  g.globalCompositeOperation = 'source-over'
}

function project(g: Ink, w: number, h: number, p: Params) {
  const k = diagramScale(w, h, p.zoom)
  const roll = (p.roll * tau) / 360
  const c = Math.cos(roll) * k,
    s = Math.sin(roll) * k
  g.setTransform(c, -s, -s, -c, w / 2, h / 2)
  // Keep the relative line thickness stable across exports and mobile.
  return Math.min(w, h) / 650 / k
}

function annulus(g: Ink, p: Params, tint: Tint) {
  const rand = noise(6200587)
  const ratio = Math.cos((p.inclination * tau) / 360)
  const strength = Math.sqrt(p.exposure)
  const width = p.outer - p.edge
  const lift = 0.12 + p.bloom * 0.0034
  g.save()
  g.globalCompositeOperation = 'lighter'
  g.scale(1, ratio)
  for (const s of [-1, 1]) {
    glow(g, s * (p.edge + 1.3), 0, 8.5, tint[0], bound(lift * 0.97 * strength))
  }
  // Many short, sheared arcs suggest orbiting material. These are projected
  // background strokes only. The ray trajectories always stay in their plane.
  for (let i = 0; i < 980; i++) {
    const q = rand()
    const r = p.edge + width * q * q
    const start = rand() * tau
    const sweep = 0.05 + rand() ** 2 * 1.35
    const y = ((rand() - 0.5) * 0.24) / (0.18 + ratio)
    const light = (1 - q * 0.85) * (0.28 + 0.72 * rand())
    g.lineWidth = i % 4 ? 0.014 + 0.05 * rand() : 0.11 + 0.2 * rand()
    g.strokeStyle = i % 6 ? tint[0] : tint[1]
    g.globalAlpha = bound(light * (i % 4 ? 0.53 : 0.157) * strength)
    g.beginPath()
    g.arc(0, y, r, start, start + sweep)
    g.stroke()
  }
  g.restore()
}

function horizon(g: Ink, tint: Tint, unit: number, lift: number) {
  g.save()
  const wash = g.createRadialGradient(0, 0, 2, 0, 0, 6.6)
  wash.addColorStop(0, tint[0] + 'b5')
  wash.addColorStop(0.09, tint[0] + '37')
  wash.addColorStop(0.25, '#0603118f')
  wash.addColorStop(1, '#04051500')
  g.fillStyle = wash
  g.fillRect(-6.6, -6.6, 13.2, 13.2)
  circle(g, 3)
  g.setLineDash([0.095, 0.142])
  g.strokeStyle = '#c1cfff'
  g.lineWidth = unit
  g.globalAlpha = 0.43
  g.stroke()
  g.setLineDash([])
  circle(g, 2)
  g.strokeStyle = tint[0]
  g.globalAlpha = 0.28 * lift
  g.lineWidth = 0.11
  g.stroke()
  g.globalAlpha = 0.85
  g.strokeStyle = tint[1]
  g.lineWidth = 0.033
  g.stroke()
  g.globalAlpha = 1
  g.fillStyle = '#010106'
  g.fill()
  g.restore()
}

type Beam = { ray: Trajectory; line: Path2D; tint: Tint; focus: boolean; offset: number }
function drawBeam(g: Ink, b: Beam, unit: number, light: number, lift: number, density: number) {
  const featured = b.focus
  const width = (featured ? 1.95 : 1.04) * unit
  const alpha = featured ? 1 : density
  g.lineWidth = width * 3.8
  g.strokeStyle = '#040513'
  g.globalAlpha = 0.5 * alpha
  g.stroke(b.line)
  g.globalCompositeOperation = 'lighter'
  g.strokeStyle = b.tint[0]
  for (const factor of [11, 5, 2.4]) {
    g.globalAlpha = bound((lift * 0.29 * light * alpha) / factor)
    g.lineWidth = width * factor
    g.stroke(b.line)
  }
  g.globalAlpha = bound(alpha * light * (featured ? 0.94 : 0.92), 0.28, 1)
  g.lineWidth = width
  g.stroke(b.line)
  g.globalCompositeOperation = 'source-over'
  g.globalAlpha = 1
}

function drawPlate(g: Ink, w: number, h: number, p: Params, beams: Beam[]) {
  g.save()
  sky(g, w, h, p)
  const unit = project(g, w, h, p)
  const tint = dust[p.palette] ?? dust[0]
  if (p.gas) annulus(g, p, tint)
  const lift = 0.34 + 0.009 * p.bloom
  horizon(g, p.gas ? tint : violet, unit, lift)
  const light = bound(p.exposure ** 0.33, 0.5, 1.6)
  const density = bound(1.09 - 0.028 * (p.beams ?? 9), 0.48, 0.9)
  g.lineCap = 'round'
  g.lineJoin = 'round'
  for (const beam of beams) drawBeam(g, beam, unit, light, lift, density)
  g.restore()
}

function sparks(tint: Tint) {
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = 64
  glow(sprite.getContext('2d')!, 32, 32, 32, tint[0], 0.88)
  return sprite
}
function pulse(
  g: Ink,
  b: Beam,
  glare: HTMLCanvasElement,
  unit: number,
  lift: number,
  phase: number,
  reach: number,
) {
  const { ray, focus } = b
  const total = ray.points[ray.points.length - 1].time
  const period = focus ? 23 : 32
  const more = focus ? 1.32 : 1
  const head = (phase * 28 + b.offset) % period
  const width = unit * more
  for (let t = head; t < total; t += period) {
    const at = position(ray, t)
    if (Math.abs(at.x) > reach || Math.abs(at.y) > reach) continue
    const radius = Math.hypot(at.x, at.y)
    // The clipped endpoints aren't sources. Fade the last few pixels instead
    // of suggesting a photon can cross the horizon in finite coordinate time.
    const fade = bound((radius - 2.014) * 5) * bound(t / 2) * bound((total - t) / 1.8)
    if (fade <= 0.01) continue
    const r = width * (6 + 5 * lift)
    g.globalAlpha = fade * 0.6
    g.drawImage(glare, at.x - r, at.y - r, 2 * r, 2 * r)
    const tip = position(ray, t - 2.15)
    const trail = g.createLinearGradient(tip.x, tip.y, at.x, at.y)
    trail.addColorStop(0, b.tint[0] + '00')
    trail.addColorStop(0.64, b.tint[0] + '8e')
    trail.addColorStop(1, b.tint[1])
    g.globalAlpha = fade
    g.strokeStyle = trail
    g.lineWidth = width * 2.2
    g.beginPath()
    g.moveTo(at.x, at.y)
    for (let i = 1; i <= 12; i++) {
      const q = position(ray, t - i * 0.18)
      g.lineTo(q.x, q.y)
    }
    g.stroke()
    g.fillStyle = '#fffef8'
    g.beginPath()
    g.arc(at.x, at.y, width * 2.4, 0, tau)
    g.fill()
  }
}

function curves(table: Paths, count: number, bend: number) {
  const { family, featured } = beamFamily(count, bend)
  const beams: Beam[] = []
  for (const [index, b] of family.entries()) {
    const focus = index === featured
    for (const side of [-1, 1]) {
      const ray = trajectory(table, side * b)
      const line = new Path2D()
      for (const point of ray.points) line.lineTo(point.x, point.y)
      const tint = focus ? violet : index < featured ? amber : teal
      const offset = focus ? (side > 0 ? 5 : 14) : (index * 13.97 + side * 5.7 + 12) % 32
      beams.push({ ray, line, tint, focus, offset })
    }
  }
  return beams.sort((a, b) => Number(a.focus) - Number(b.focus))
}

// The host supplies the same phase to preview, live view and PNG export.
// There is no independent animation clock: pause and reduced-motion behavior
// are inherited, including when the disk has been switched off.
export function rayDiagram(table: Paths): Renderer {
  const canvas = document.createElement('canvas')
  const ink = canvas.getContext('2d', { alpha: false })!
  const plate = document.createElement('canvas')
  const still = plate.getContext('2d', { alpha: false })!
  const glints = new Map([teal, amber, violet].map((t) => [t, sparks(t)]))
  let beams: Beam[] = []
  let traceKey = '',
    plateKey = ''
  return {
    canvas,
    mode: 'CPU',
    render(w, h, p, phase) {
      const count = p.beams ?? 9,
        bend = p.bend ?? 50
      const trace = count + ':' + bend
      if (traceKey !== trace) {
        beams = curves(table, count, bend)
        traceKey = trace
      }
      const key = [
        trace,
        w,
        h,
        p.zoom,
        p.inclination,
        p.roll,
        p.outer,
        p.edge,
        p.gas,
        p.palette,
        p.stars,
        p.exposure,
        p.bloom,
      ].join(':')
      if (key !== plateKey) {
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = plate.width = w
          canvas.height = plate.height = h
        }
        drawPlate(still, w, h, p, beams)
        plateKey = key
      }
      ink.drawImage(plate, 0, 0)
      ink.save()
      const unit = project(ink, w, h, p)
      ink.globalCompositeOperation = 'lighter'
      ink.lineCap = 'round'
      const reach = (0.5 * Math.hypot(w, h)) / diagramScale(w, h, p.zoom) + 3
      for (const beam of beams) pulse(ink, beam, glints.get(beam.tint)!, unit, p.bloom * 0.01, phase, reach)
      ink.restore()
    },
  }
}
