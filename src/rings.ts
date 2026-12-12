import type { Params } from './field'
import { lookup, scale, type Paths } from './physics.ts'

// Invert the solver at a fixed ray angle. A captured ray overshoots
// 1/r and a ray already out to infinity undershoots it.
export function impactAt(table: Paths, angle: number, radius: number) {
  let lo = 0,
    hi = radius + 4
  const u = 1 / radius
  for (let n = 0; n < 17; n++) {
    const mid = (lo + hi) / 2
    if (lookup(table, mid, angle) > u) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

export function ringLayer(table: Paths) {
  const canvas = document.createElement('canvas')
  canvas.id = 'ringsLayer'
  const c = canvas.getContext('2d')!
  let geometry = '',
    appearance = ''
  let lines: Path2D[] = []
  return (w: number, h: number, p: Params) => {
    const key = [p.inclination, p.edge, p.outer].join()
    const frame = [key, p.roll, p.zoom, w, h].join()
    if (frame === appearance) return canvas
    if (key !== geometry) {
      // Sample in image position angle, not disk azimuth. This keeps
      // the arcs smooth even as the disk approaches edge-on.
      lines = []
      const tilt = (p.inclination * Math.PI) / 180
      for (const order of [0, 1]) {
        for (const f of [0, 0.16, 0.48, 1]) {
          const path = new Path2D()
          const radius = p.edge + f * (p.outer - p.edge)
          for (let j = 0; j <= 640; j++) {
            const t = (j * Math.PI) / 320
            const angle = Math.atan2(Math.cos(tilt), -Math.sin(t) * Math.sin(tilt)) + order * Math.PI
            const b = impactAt(table, angle, radius)
            path.lineTo(b * Math.cos(t), -b * Math.sin(t))
          }
          path.closePath()
          lines.push(path)
        }
      }
      geometry = key
    }
    canvas.width = w
    canvas.height = h
    c.translate(w / 2, h / 2)
    c.rotate((-p.roll * Math.PI) / 180)
    const k = scale(w, h, p.zoom)
    c.scale(k, k)
    const pixel = Math.max(0.85, Math.min(w, h) / 860) / k
    c.lineJoin = 'round'
    lines.forEach((path, i) => {
      c.strokeStyle = i < 4 ? '#fff5cd' : '#88faff'
      const opacity = [0.88, 0.5, 0.5, 0.82, 0.92, 0.44, 0.34, 0.58][i]
      c.lineWidth = pixel * 4
      c.globalAlpha = opacity * 0.13
      c.stroke(path)
      c.globalAlpha = opacity
      c.lineWidth = pixel * (i % 4 === 0 ? 1.35 : 0.89)
      c.stroke(path)
    })
    appearance = frame
    return canvas
  }
}
