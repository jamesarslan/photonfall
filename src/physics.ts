export const bc = Math.sqrt(27)
export const scale = (w: number, h: number, zoom: number) => (Math.min(w * 0.179, h * 0.216) * zoom) / bc
export type Paths = { columns: number; steps: number; data: Float32Array }

export function lookup(table: Paths, b: number, phi: number) {
  const { columns, steps, data } = table
  const x = Math.min(
    columns - 1,
    (columns - 1) * 0.5 * (1 + (b < bc ? -Math.sqrt((bc - b) / bc) : Math.sqrt((b - bc) / 96))),
  )
  const y = phi < 0 ? steps + 1 : Math.min(steps, (phi / (3 * Math.PI)) * steps)
  const i = Math.min(columns - 2, Math.floor(x)),
    j = Math.min(steps, Math.floor(y)),
    k = j * columns + i
  const s = x - i,
    t = y - j
  return (
    (data[k] * (1 - s) + data[k + 1] * s) * (1 - t) +
    (data[k + columns] * (1 - s) + data[k + columns + 1] * s) * t
  )
}

export function orbit(millions: number, edge: number) {
  return { horizonKm: 2 * 1.476625 * millions * 1e6, seconds: 2 * Math.PI * 4.92549 * millions * edge ** 1.5 }
}
// Project a pointer into the same meridional plane as the fragment shader.
export function probe(
  table: Paths,
  x: number,
  y: number,
  inclination: number,
  roll: number,
  edge: number,
  outer: number,
) {
  const b = Math.hypot(x, y)
  const rad = Math.PI / 180
  const ty = (y * Math.cos(roll * rad) - x * Math.sin(roll * rad)) / (b || 1)
  const phi = Math.atan2(Math.cos(inclination * rad), -ty * Math.sin(inclination * rad))
  const exit = lookup(table, b, -1)
  const end = b < bc ? 'Captured' : exit <= 0 ? 'Winding' : 'Escapes'
  let disk: number | null = null
  for (let j = 0; j < 3; j++) {
    const r = 1 / lookup(table, b, phi + j * Math.PI)
    if (r >= edge && r <= outer) {
      disk = r
      break
    }
  }
  return { b, end, disk }
}
