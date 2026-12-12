import universe from './universe.glsl?raw'
import finish from './finish.glsl?raw'
import { colors, textures, type Params } from './field'
import { bc, lookup, scale, type Paths } from './physics'
const vertex = `#version 300 es
out vec2 uv;
void main(){
 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(uv*2.-1.,0.,1.);
}`
export interface Renderer {
  canvas: HTMLCanvasElement
  render(w: number, h: number, state: Params, phase: number): void
  mode: 'WebGL 2' | 'CPU'
}
const rad = Math.PI / 180
function graphics(gl: WebGL2RenderingContext, table: Paths): Renderer {
  const canvas = gl.canvas as HTMLCanvasElement
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)!)
    return s
  }
  function program(src: string) {
    const prog = gl.createProgram()!
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, vertex))
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, src))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog)!)
    gl.useProgram(prog)
    const locations = new Map<string, WebGLUniformLocation | null>()
    return {
      use: () => gl.useProgram(prog),
      loc: (name: string) => {
        if (!locations.has(name)) locations.set(name, gl.getUniformLocation(prog, name))
        return locations.get(name)!
      },
    }
  }
  const tex = gl.TEXTURE_2D
  function texture(slot: number, filter = gl.LINEAR as number) {
    const t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + slot)
    gl.bindTexture(tex, t)
    gl.texParameteri(tex, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(tex, gl.TEXTURE_MAG_FILTER, filter)
    return t
  }
  const a = program(universe)
  const { sky, grain } = textures()
  texture(0, gl.NEAREST)
  gl.texImage2D(tex, 0, gl.R32F, table.columns, table.steps + 2, 0, gl.RED, gl.FLOAT, table.data)
  gl.uniform1i(a.loc('paths'), 0)
  texture(1)
  gl.texImage2D(tex, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sky)
  gl.uniform1i(a.loc('sky'), 1)
  texture(2)
  gl.texImage2D(tex, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, grain)
  gl.uniform1i(a.loc('grain'), 2)
  const post = program(finish)
  const surface = texture(3)
  gl.uniform1i(post.loc('scene'), 3)
  gl.texParameteri(tex, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(tex, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(tex, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  const target = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, target)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, surface, 0)
  let width = 0,
    height = 0
  return {
    canvas,
    mode: 'WebGL 2',
    render(w, h, p, phase) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target)
      if (w !== width || h !== height) {
        canvas.width = width = w
        canvas.height = height = h
        gl.viewport(0, 0, w, h)
        gl.texImage2D(tex, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      }
      a.use()
      gl.uniform2f(a.loc('size'), w, h)
      gl.uniform3fv(a.loc('pigment[0]'), colors(p.palette))
      const uniforms = {
        angle: p.inclination * rad,
        roll: p.roll * rad,
        scale: scale(w, h, p.zoom),
        phase,
        outerEdge: p.outer,
        innerEdge: p.edge,
        beaming: p.boost * 0.01,
        turbulence: p.contrast * 0.01,
        stars: p.stars * 0.01,
      }
      for (const [k, v] of Object.entries(uniforms)) gl.uniform1f(a.loc(k), v)
      gl.uniform1i(a.loc('gas'), +p.gas)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.generateMipmap(tex)
      post.use()
      gl.uniform2f(post.loc('size'), w, h)
      gl.uniform1f(post.loc('exposure'), p.exposure)
      gl.uniform1f(post.loc('bloom'), p.bloom * 0.01)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}
// Software path shares the full lens table. Simpler turbulence and a low
// sample count keep the live view interactive on machines without WebGL.
function software(table: Paths): Renderer {
  const canvas = document.createElement('canvas'),
    c = canvas.getContext('2d')!
  const { sky } = textures(),
    sw = sky.width,
    sh = sky.height
  const rgba = sky.getContext('2d')!.getImageData(0, 0, sw, sh).data
  // Only the sampled pixels are needed once the sky has been generated.
  sky.width = sky.height = 1

  // Store disk hits in small blocks instead of allocating fields for sky
  // and shadow. Each hit costs 72 bytes. Only one live resolution is kept,
  // bounded to 310k pixels (under 23 MiB including the RGBA image).
  const blockSize = 4096
  function newBlock() {
    return {
      offset: new Int32Array(blockSize),
      star: new Int32Array(blockSize),
      fields: new Float64Array(blockSize * 8),
    }
  }
  type Cache = {
    key: string
    out: ImageData
    blocks: ReturnType<typeof newBlock>[]
    count: number
    phase: number
  }
  let cache: Cache | undefined

  function emission(r: number, v: number, gain: number, fade: number, contrast: number) {
    const f =
      Math.sin(6 * r + 3 * v) + Math.sin(9 * r + 2 * v) + Math.cos(13.9 * r + v) + 0.3 * Math.cos(23 * r - 3 * v)
    return gain * Math.exp(0.0074 * contrast * f) * fade
  }

  return {
    canvas,
    mode: 'CPU',
    render(w, h, p, phase) {
      if (w !== canvas.width || h !== canvas.height) {
        canvas.width = w
        canvas.height = h
      }
      // State can mutate in place. Snapshot only inputs affecting these pixels.
      const key = [
        w,
        h,
        p.gas,
        p.inclination,
        p.roll,
        p.zoom,
        p.outer,
        p.edge,
        p.boost,
        p.contrast,
        p.exposure,
        p.bloom,
        p.stars,
        p.palette,
      ].join(':')
      const live = w * h <= 310_000
      if (!live || cache?.out.width !== w || cache.out.height !== h) cache = undefined
      const out = cache?.out ?? c.createImageData(w, h)
      const data = out.data,
        pigment = colors(p.palette)
      const starlight = Float64Array.from({ length: 256 }, (_, i) => (i / 255) ** 2 * p.stars * 0.007)

      function shade(off: number, light: number, mix: number, star: number, ring: number, glow: number) {
        // Both cutoffs depend on the *current* turbulent brightness. A faint
        // gas ray can reveal its background star again on a later frame.
        const aura = (light > 0.1 ? 0.02 : 0.8) * ring + glow
        const visible = star >= 0 && light < 0.01
        for (let q = 0; q < 3; q++) {
          const scene =
            light * ((1 - mix) * pigment[q] + mix * pigment[6 + q]) +
            aura * pigment[q + 3] +
            (visible ? starlight[rgba[star + q] || 0] : 0)
          data[off + q] = 1 + 254 * Math.sqrt(1 - Math.exp(-p.exposure * scene))
        }
      }

      if (cache?.key === key) {
        if (cache.phase !== phase) {
          let remaining = cache.count
          for (const { fields, offset, star } of cache.blocks) {
            const n = Math.min(remaining, blockSize)
            for (let i = 0, k = 0; i < n; i++, k += 8) {
              const v = fields[k + 1] - phase * fields[k + 2]
              const light = emission(fields[k], v, fields[k + 3], fields[k + 4], p.contrast)
              shade(offset[i], light, fields[k + 5], star[i], fields[k + 6], fields[k + 7])
            }
            remaining -= n
          }
          cache.phase = phase
        }
        c.putImageData(out, 0, 0)
        return
      }

      const blocks = cache?.blocks ?? []
      let count = 0
      const si = Math.sin(rad * p.inclination),
        ci = Math.cos(rad * p.inclination)
      const a = Math.cos(p.roll * rad),
        s = Math.sin(p.roll * rad),
        k = scale(w, h, p.zoom)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const ix = (x + 0.5 - w / 2) / k,
            iy = (h / 2 - y - 0.5) / k,
            b = Math.sqrt(ix * ix + iy * iy) || 1e-5
          const tx = (a * ix + s * iy) / b,
            ty = (a * iy - s * ix) / b
          let radius = 0,
            angle = 0,
            speed = 0,
            gain = 0,
            fade = 0,
            mix = 0,
            light = 0
          if (p.gas) {
            const beta = Math.atan2(ci, -si * ty)
            for (let j = 0; j < 3; j++) {
              const r = 1 / lookup(table, b, beta + j * Math.PI)
              if (r < p.edge || r > p.outer) continue
              const g = Math.sqrt(1 - 3 / r) / (1 + b * tx * si * p.boost * 0.01 * r ** -1.5)
              const theta = Math.atan2(-si * Math.cos(beta) + ci * ty * Math.sin(beta), tx * Math.sin(beta))
              radius = r
              angle = theta + j * Math.PI
              speed = (6 / r) ** 1.5
              gain = 2.1 * (p.edge / r) ** 3.6 * g ** 4
              fade = Math.min(1, (r - p.edge) * 4, (p.outer - r) * 0.18)
              light = emission(r, angle - phase * speed, gain, fade, p.contrast)
              mix = Math.min(1, (p.edge / r) * g) ** 2
              break
            }
          }
          const off = (x + y * w) * 4
          const moving = live && gain > 0 && fade > 0 && p.contrast !== 0
          let star = -1
          if (p.stars && (moving || light < 0.01)) {
            const phi = lookup(table, b, -1)
            if (phi > 0) {
              const t = phi - Math.atan(b * 0.036)
              const ux = Math.sin(t) * tx,
                uy = Math.cos(t) * si - Math.sin(t) * ci * ty,
                uz = Math.cos(t) * ci + Math.sin(t) * si * ty
              const u = Math.floor((0.5 + Math.atan2(ux, uy) / (Math.PI * 2)) * sw) % sw
              const v = Math.floor((0.5 - Math.asin(uz) / Math.PI) * sh)
              // A grazing ray can round just outside asin's domain. Preserve
              // the missing sample instead of storing NaN as sky index zero.
              if (Number.isFinite(v)) star = (u + v * sw) * 4
            }
          }
          const ring = p.gas ? Math.exp(-Math.abs(b - bc) / Math.max(0.034, 0.65 / k)) : 0
          const glow = p.gas ? 0.00052 * p.bloom * Math.exp(-Math.abs(b - bc) * 0.81) : 0
          if (moving) {
            const block = (blocks[Math.floor(count / blockSize)] ??= newBlock())
            const i = count++ % blockSize,
              slot = i * 8
            block.offset[i] = off
            block.star[i] = star
            const values = block.fields
            values[slot] = radius
            values[slot + 1] = angle
            values[slot + 2] = speed
            values[slot + 3] = gain
            values[slot + 4] = fade
            values[slot + 5] = mix
            values[slot + 6] = ring
            values[slot + 7] = glow
          }
          shade(off, light, mix, star, ring, glow)
          data[off + 3] = 255
        }
      if (live) {
        blocks.length = Math.ceil(count / blockSize)
        cache = { key, out, blocks, count, phase }
      }
      c.putImageData(out, 0, 0)
    },
  }
}
export function renderer(paths: Paths, cpu = false): Renderer {
  const gl =
    !cpu &&
    document
      .createElement('canvas')
      .getContext('webgl2', {
        alpha: false,
        antialias: false,
        preserveDrawingBuffer: true,
        powerPreference: 'low-power',
      })
  if (gl)
    try {
      return graphics(gl, paths)
    } catch (err) {
      console.warn('Switching to software rendering.', err)
    }
  return software(paths)
}
