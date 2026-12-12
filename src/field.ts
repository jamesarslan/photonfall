import type { Paths } from './physics'
import wasm from './rays.wasm?url'
export type Params = {
  mode: 'image' | 'paths'
  rings: boolean
  beams: number
  bend: number
  inclination: number
  roll: number
  zoom: number
  speed: number
  outer: number
  edge: number
  boost: number
  contrast: number
  exposure: number
  bloom: number
  stars: number
  palette: number
  mass: number
  gas: boolean
}
export const initial: Params = {
  mode: 'image',
  rings: false,
  beams: 9,
  bend: 50,
  inclination: 79,
  roll: 10,
  zoom: 1,
  speed: 1,
  outer: 21,
  edge: 6,
  boost: 65,
  contrast: 68,
  exposure: 1,
  bloom: 72,
  stars: 65,
  palette: 0,
  mass: 4.3,
  gas: true,
}
export const preset = [
  { name: 'Ember', values: initial },
  {
    name: 'Glacier',
    values: {
      ...initial,
      palette: 1,
      roll: -28,
      inclination: 55,
      zoom: 1.04,
      boost: 81,
      bloom: 55,
      stars: 88,
    },
  },
  {
    name: 'Orchid',
    values: {
      ...initial,
      palette: 2,
      roll: 27,
      inclination: 24,
      zoom: 0.9,
      edge: 6.5,
      contrast: 91,
      outer: 17,
    },
  },
  {
    name: 'Eclipse',
    values: {
      ...initial,
      palette: 3,
      roll: -8,
      inclination: 88,
      zoom: 1.25,
      outer: 23,
      bloom: 56,
      exposure: 1.3,
      boost: 25,
    },
  },
]
export const palettes = [
  ['Solar', '#ff4b1f', '#ffae52', '#fff1d2'],
  ['Ice', '#1848ff', '#4acbff', '#e1fcff'],
  ['Violet', '#7136ff', '#de75ff', '#fff1f4'],
  ['Silver', '#61738e', '#bacee6', '#fffffe'],
  ['Jade', '#007e82', '#63efc4', '#f3ffda'],
]
export function colors(index: number) {
  return palettes[index]
    .slice(1)
    .flatMap((c) =>
      Array.from({ length: 3 }, (_, i) => Math.pow(parseInt(c.slice(1 + i * 2, 3 + i * 2), 16) / 255, 2.2)),
    )
}
export async function paths(): Promise<Paths> {
  const response = await fetch(wasm)
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer())
  const engine = instance.exports as unknown as {
    columns: () => number
    steps: () => number
    rays: () => number
    memory: WebAssembly.Memory
  }
  const columns = engine.columns(),
    steps = engine.steps(),
    addr = engine.rays()
  return {
    columns,
    steps,
    data: new Float32Array(engine.memory.buffer, addr, columns * (steps + 2)).slice(),
  }
}
// A reproducible plate of point sources, blurred giants and diffuse dust.
// Sky coordinates repeat around longitude. No scientific survey imagery.
export function textures() {
  let seed = 127
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const grain = Uint8Array.from({ length: 256 * 256 }, () => rnd() * 256)
  const sky = document.createElement('canvas')
  sky.width = 3072
  sky.height = 1536
  const c = sky.getContext('2d')!
  c.fillStyle = '#030509'
  c.fillRect(0, 0, sky.width, sky.height)
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 60000; i++) {
    const x = rnd() * sky.width,
      y = (Math.acos(2 * rnd() - 1) / Math.PI) * sky.height
    const level = rnd() ** 9
    const rgb = rnd() < 0.16 ? '255,213,167' : rnd() < 0.3 ? '156,197,255' : '235,241,255'
    if (level > 0.93) {
      const r = 3 + 8 * level * rnd(),
        g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, 'rgba(' + rgb + ',0.51)')
      g.addColorStop(0.24, 'rgba(' + rgb + ',0.10)')
      g.addColorStop(1, 'rgba(' + rgb + ',0)')
      c.fillStyle = g
      c.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
    c.fillStyle = 'rgba(' + rgb + ',' + (0.08 + rnd() * 0.3 + level * 0.9) + ')'
    const size = 0.6 + level * 1.35
    c.fillRect(x, y, size, size)
  }
  return { sky, grain }
}
