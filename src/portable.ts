import { bc, type Paths } from './physics.ts'
// Some hosts block WebAssembly compilation through Content-Security-Policy.
// Use a smaller numerical table there, without requesting looser permissions.
export function portable(): Paths {
  const columns = 897,
    steps = 384,
    delta = (3 * Math.PI) / steps
  const data = new Float32Array(columns * (steps + 2))
  const accel = (u: number) => u * (3 * u - 1)
  for (let i = 0; i < columns; i++) {
    const x = (2 * i) / (columns - 1) - 1
    const impact = bc + (x < 0 ? -bc : 96) * x * x
    let u = 0,
      v = 1 / Math.max(0.01, impact),
      escape = -1,
      done = false
    for (let j = 1; j <= steps; j++) {
      if (!done) {
        const old = u
        const k1 = accel(u)
        const v2 = v + delta * 0.5 * k1,
          k2 = accel(u + delta * 0.5 * v)
        const v3 = v + delta * 0.5 * k2,
          k3 = accel(u + delta * 0.5 * v2)
        const v4 = v + delta * k3,
          k4 = accel(u + delta * v3)
        u += (delta * (v + 2 * v2 + 2 * v3 + v4)) / 6
        v += (delta * (k1 + 2 * k2 + 2 * k3 + k4)) / 6
        if (u >= 0.5) {
          done = true
          u = 1
        } else if (u <= 0) {
          done = true
          escape = delta * (j - 1 + old / (old - u))
          u = 0
        }
      }
      data[j * columns + i] = u
    }
    data[(steps + 1) * columns + i] = escape
  }
  return { columns, steps, data }
}
