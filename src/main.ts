import './style.css'
import {
  createIcons,
  Aperture,
  Route,
  Shuffle,
  Undo2,
  BookOpen,
  Check,
  ChevronDown,
  Crosshair,
  Download,
  Link2,
  Maximize2,
  Minimize2,
  Move,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Save,
  Sun,
  Waves,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide'
import { initial, palettes, paths, preset, type Params } from './field'
import { bc, scale, probe, orbit, type Paths } from './physics'
import { renderer, type Renderer } from './render'
import { randomScene, type Scope } from './randomize'
import { rayDiagram, featuredImpact } from './paths'
import { ringLayer } from './rings'
import { guide } from './guide'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const icon = (name: string) => `<i data-lucide="${name}" aria-hidden="true"></i>`
const icons = () =>
  createIcons({
    icons: {
      Aperture,
      Route,
      Shuffle,
      Undo2,
      BookOpen,
      Check,
      ChevronDown,
      Crosshair,
      Download,
      Link2,
      Maximize2,
      Minimize2,
      Move,
      Orbit,
      Pause,
      Play,
      RotateCcw,
      Save,
      Sun,
      Waves,
      X,
      ZoomIn,
      ZoomOut,
    },
  })
const button = (id: string, label: string, symbol: string) =>
  `<button type="button" class="icon" id="${id}" title="${label}" aria-label="${label}">${icon(symbol)}</button>`
const sliders = {
  beams: ['Rays per side', 3, 18, 1, ''],
  bend: ['Critical proximity', 0, 100, 1, '%'],
  inclination: ['Inclination', 0, 89, 1, '°'],
  roll: ['Camera roll', -90, 90, 1, '°'],
  zoom: ['Magnification', 0.55, 1.8, 0.01, '×'],
  mass: ['Black hole mass', 0.1, 10, 0.1, 'M M☉'],
  edge: ['Inner radius', 6, 11, 0.5, ' rɢ'],
  outer: ['Outer radius', 14, 32, 0.5, ' rɢ'],
  contrast: ['Turbulence', 0, 100, 1, '%'],
  boost: ['Doppler strength', 0, 100, 1, '%'],
  exposure: ['Exposure', 0.1, 3, 0.05, '×'],
  bloom: ['Glow', 0, 140, 1, '%'],
  stars: ['Star light', 0, 150, 1, '%'],
} as const
type Key = keyof typeof sliders
const keys = Object.keys(sliders) as Key[]
const groups: Key[][] = [
  ['beams', 'bend', 'inclination', 'roll', 'zoom', 'mass'],
  ['edge', 'outer', 'contrast', 'boost'],
  ['exposure', 'bloom', 'stars'],
]
const format = (key: Key, n: number) =>
  n.toFixed(sliders[key][3] < 0.1 ? 2 : sliders[key][3] < 1 ? 1 : 0) + sliders[key][4]
const slider = (key: Key) => {
  const [title, min, max, step] = sliders[key]
  return `<label class="slider"><span>${title}<output id="${key}Out" for="${key}"></output></span><input id="${key}" type="range" min="${min}" max="${max}" step="${step}"></label>`
}
const toggle = (key: string, label: string) =>
  `<label class="toggle">${label}<input id="${key}" type="checkbox" role="switch"><b></b></label>`
const tabs = ['View', 'Disk', 'Light']
$('root').innerHTML = `
<header><div class="brand"><img src="./logo.svg" alt="" width="42" height="42">Photonfall</div><span class="byline">Black hole studio</span>
<div class="actions">
<button class="subtle" id="learn" aria-label="Field guide">${icon('book-open')} <span>Field guide</span></button>
${button('expand', 'Focus mode (F)', 'maximize-2')}
<button class="primary" id="export">${icon('download')}<span>Export <span class="filetype">PNG</span></span></button>
</div></header>
<main>
<section id="viewport" aria-label="Black hole visualization">
<div id="sky" tabindex="0" role="application" aria-label="Black hole. Drag or use arrows to tilt and roll. Scroll or pinch to zoom."><p id="loading">Tracing light paths…</p></div>
<div class="hud">
 <p class="eyebrow"><span id="status">Live</span> <em></em> Schwarzschild</p>
 <h1 id="sceneName">Ember</h1>
</div>
<div id="guides" hidden><div class="critical"><span>Critical curve · 5.196 rɢ</span></div></div>
<div id="probe" hidden></div><div class="focusbar" hidden>${button('shrink', 'Leave focus mode (F)', 'minimize-2')}</div>
<div id="legend" hidden><span>Escapes</span><span>Captured</span><span>Near critical</span></div>
<div class="interaction" id="gestures"><span>${icon('move')} Drag to orbit</span><em></em><span>Scroll to zoom</span></div>
<div class="transport">
 <button id="play" class="round" title="Pause (Space)" aria-label="Pause">${icon('pause')}</button>
 <label id="rate"><select aria-label="Animation speed" id="speed">${[0.25, 0.5, 1, 2, 4].map((v) => `<option value="${v}">${v}×</option>`).join('')}</select>${icon('chevron-down')}</label>
 <div class="divider"></div>
 ${button('grid', 'Critical curve guide (G)', 'crosshair')}
 ${button('minus', 'Zoom out', 'zoom-out')}
 ${button('plus', 'Zoom in', 'zoom-in')}
</div>
<div class="instrument">
 <span><small>Horizon radius</small><strong id="radius"></strong></span>
 <span><small>Inner orbit</small><strong id="period"></strong></span>
</div>
</section>
<aside aria-label="Studio controls">
 <div class="presets">
 <div class="switcher" role="group" aria-label="Visualization">
<button id="mode-image" title="Black hole image (L)">${icon('aperture')}Image</button>
<button id="mode-paths" title="Trace light paths (L)">${icon('route')}Light paths</button>
</div>
<div class="line"><h2>Presets</h2>
<div class="shuffle">
<button id="shuffle" title="Randomize (S)">${icon('shuffle')}<span id="shuffleName">Shuffle</span></button>
<label title="Choose what to randomize"><select id="scope" aria-label="Randomize settings"><option value="scene">Full scene</option><option value="camera">Camera</option><option value="disk">Disk</option><option value="light">Light</option><option value="rays" id="rayScope">Rays</option></select>${icon('chevron-down')}</label>
</div>
${button('undo', 'Undo shuffle', 'undo-2')}${button('save', 'Save custom preset', 'save')}</div>
 <div class="tiles">${preset.map((p, i) => `<button class="tile" id="preset${i}" aria-label="${p.name}" aria-pressed="false"><canvas id="thumb${i}"></canvas><span>${p.name}</span><b>${icon('check')}</b></button>`).join('')}</div>
 <button id="saved" hidden>${icon('aperture')}My preset</button>
 </div>
 <div class="controls">
 <div class="tabs" aria-label="Controls">${tabs.map((t, i) => `<button id="tab${i}">${icon(['orbit', 'waves', 'sun'][i])} ${t}</button>`).join('')}</div>
 ${groups
   .map(
     (keys, i) => `<div id="group${i}" class="group" ${i === 0 ? '' : 'hidden'}>
 ${i === 2 ? `<div class="color"><p>Color palette <span id="paletteName"></span></p><div>${palettes.map(([name, first, second, third], j) => `<button id="hue${j}" aria-label="${name}" title="${name}" style="background:linear-gradient(115deg,${first},${second} 65%,${third})"></button>`).join('')}</div></div>` : ''}
 ${keys.map(slider).join('')}
 ${i === 0 ? toggle('diskRings', 'Lensed rings') + toggle('guide', 'Critical curve') + `<p id="pathTip" hidden></p>` : i === 1 ? toggle('gas', 'Accretion disk') : ''}
 </div>`,
   )
   .join('')}
 </div>
 <div id="physical"></div><div class="bottom"><button class="plain" id="reset">${icon('rotate-ccw')}Reset scene</button><button class="plain" id="share">${icon('link-2')}Copy link</button></div>
</aside>
</main>
<dialog id="info" aria-labelledby="modalHeading"><div class="dialogBar"><h2 id="modalHeading"></h2>${button('close', 'Close', 'x')}</div><div class="paper" id="paper"></div></dialog>
<div id="toast" role="status" hidden></div>`
icons()
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
let playing = !reduced,
  phase = 0.6,
  last = 0,
  selected = 0,
  focus = false,
  overlay = false,
  p = { ...initial }
let diagram: Renderer
let rings: ReturnType<typeof ringLayer>
let undo: { p: Params; selected: number; phase: number } | undefined
let r: Renderer
let table: Paths
let target = [0.68, 0.5]
const panel = $('viewport'),
  sky = $('sky'),
  modal = $<HTMLDialogElement>('info')
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
function safeRead(value: string | null): Params | null {
  try {
    const obj = JSON.parse(value || 'null')
    if (
      !obj ||
      typeof obj.gas !== 'boolean' ||
      !Number.isInteger(obj.palette) ||
      !palettes[obj.palette] ||
      ![0.25, 0.5, 1, 2, 4].includes(obj.speed)
    )
      return null
    const result = { ...initial, palette: obj.palette, gas: obj.gas, speed: obj.speed }
    if (obj.mode === 'paths') result.mode = 'paths'
    result.rings = obj.rings === true
    for (const k of keys) {
      if ((k === 'beams' || k === 'bend') && obj[k] === undefined) continue
      if ((k === 'beams' || k === 'bend') && !Number.isInteger(obj[k])) return null
      const [_, min, max] = sliders[k]
      if (!Number.isFinite(obj[k]) || obj[k] < min || obj[k] > max) return null
      result[k] = obj[k]
    }
    return result
  } catch {
    return null
  }
}
let saved: Params | null = null
try {
  saved = safeRead(localStorage.getItem('photonfall:v1'))
} catch {
  /* Storage optional. */
}
function loadLink() {
  undo = undefined
  const hash = new URLSearchParams(location.hash.slice(1))
  const mode = hash.has('paths') || hash.get('mode') === 'paths' ? 'paths' : 'image'
  if (/^\d{1,10}$/.test(hash.get('seed') || '')) {
    p = randomScene({ ...initial, mode }, Number(hash.get('seed')), 'scene', palettes.length)
    selected = -1
  } else if (hash.has('paths') || hash.has('image') || hash.has('rings')) {
    p = { ...initial, mode, rings: hash.has('rings') }
    selected = 0
  } else if (location.hash.startsWith('#scene=')) {
    try {
      const shared = safeRead(atob(location.hash.slice(7)))
      if (shared) {
        p = shared
        selected = -1
      }
    } catch {
      /* Ignore malformed links. */
    }
  }
}
loadLink()
window.addEventListener('hashchange', () => {
  loadLink()
  update()
})
let notice = 0
function toast(text: string) {
  $('toast').textContent = text
  $('toast').hidden = false
  clearTimeout(notice)
  notice = window.setTimeout(() => ($('toast').hidden = true), 2500)
}
function inspect() {
  if (!overlay || !table || p.mode === 'paths') return
  const w = panel.clientWidth,
    h = panel.clientHeight,
    k = scale(w, h, p.zoom)
  const ray = probe(
    table,
    ((target[0] - 0.5) * w) / k,
    ((0.5 - target[1]) * h) / k,
    p.inclination,
    p.roll,
    p.edge,
    p.outer,
  )
  const hit = ray.disk && p.gas ? ' · disk at ' + ray.disk.toFixed(2) + ' rɢ' : ''
  $('probe').textContent = 'b ' + ray.b.toFixed(2) + ' rɢ · ' + ray.end + hit
}
function update() {
  for (const key of keys) {
    const [, min, max] = sliders[key],
      el = $<HTMLInputElement>(key)
    el.value = String(p[key])
    el.style.setProperty('--pos', ((p[key] - min) / (max - min)) * 100 + '%')
    const label = format(key, p[key])
    $(key + 'Out').textContent = label
    el.setAttribute('aria-valuetext', label)
  }
  for (let i = 0; i < 4; i++) $('preset' + i).setAttribute('aria-pressed', String(selected === i))
  for (let i = 0; i < palettes.length; i++)
    $('hue' + i).setAttribute('aria-pressed', String(p.palette === i))
  $('paletteName').textContent = palettes[p.palette][0]
  $('saved').hidden = !saved
  $('saved').setAttribute('aria-pressed', String(selected === 4))
  $('sceneName').textContent = preset[selected]?.name ?? (selected === 4 ? 'My preset' : 'Custom')
  $<HTMLSelectElement>('speed').value = String(p.speed)
  $<HTMLInputElement>('guide').checked = overlay
  $<HTMLInputElement>('gas').checked = p.gas
  const light = p.mode === 'paths'
  $('guides').hidden = $('probe').hidden = !overlay || light
  panel.classList.toggle('diagram', light)
  $('grid').hidden = $('gestures').hidden = light
  $('legend').hidden = $('pathTip').hidden = !light
  $('pathTip').textContent =
    'The violet pair passes at b = ' +
    featuredImpact(p.bend).toFixed(5) +
    ' rɢ. Push proximity to 100% to watch it spiral toward the dashed orbit.'
  $('mode-image').setAttribute('aria-pressed', String(!light))
  $('mode-paths').setAttribute('aria-pressed', String(light))
  for (const id of ['diskRings', 'guide', 'contrast', 'boost']) $(id).closest('label')!.hidden = light
  for (const id of ['beams', 'bend']) $(id).closest('label')!.hidden = !light
  $<HTMLInputElement>('diskRings').checked = p.rings
  $('rayScope').hidden = !light
  if (!light && scope.value === 'rays') scope.value = 'scene'
  $('shuffleName').textContent = scope.value === 'scene' ? 'Shuffle' : scope.selectedOptions[0].text
  $<HTMLButtonElement>('undo').disabled = !undo
  inspect()
  $('grid').setAttribute('aria-pressed', String(overlay))
  const { seconds, horizonKm } = orbit(p.mass, p.edge)
  $('radius').textContent = (horizonKm / 1e6).toFixed(2) + 'M km'
  $('period').textContent =
    Math.floor(seconds / 60) + 'm ' + String(Math.floor(seconds % 60)).padStart(2, '0') + 's'
  $('physical').textContent = 'Horizon ' + $('radius').textContent + ' · Orbit ' + $('period').textContent
  const changed = $('play').getAttribute('aria-label') !== (playing ? 'Pause' : 'Play')
  if (changed || !$('play').firstChild) {
    $('play').innerHTML = icon(playing ? 'pause' : 'play')
    icons()
  }
  $('status').textContent = playing ? (light || p.gas ? 'Live' : 'Still') : 'Paused'
  const title = playing ? 'Pause' : 'Play'
  $('play').title = title + ' (Space)'
  $('play').setAttribute('aria-label', title)
  invalidate()
}
function change(key: Key, value: number) {
  const [, min, max, step] = sliders[key]
  p[key] = clamp(Math.round(value / step) * step, min, max)
}
function choose(index: number) {
  selected = index
  p =
    index === 4 && saved
      ? { ...saved }
      : { ...(preset[index]?.values ?? initial), mode: p.mode, rings: p.rings }
  phase = 0.6
  update()
}
for (const k of keys)
  $(k).oninput = (e) => {
    change(k, Number((e.target as HTMLInputElement).value))
    update()
  }
for (let i = 0; i < 4; i++) $('preset' + i).onclick = () => choose(i)
for (let i = 0; i < palettes.length; i++)
  $('hue' + i).onclick = () => {
    p.palette = i
    update()
  }
function tab(i: number) {
  tabs.forEach((_, j) => {
    $('group' + j).hidden = i !== j
    $('tab' + j).setAttribute('aria-pressed', String(i === j))
  })
}
tabs.forEach((_, i) => ($('tab' + i).onclick = () => tab(i)))
tab(0)
const scope = $<HTMLSelectElement>('scope')
scope.onchange = update
$('shuffle').onclick = () => {
  undo = { p: { ...p }, selected, phase }
  p = randomScene(p, crypto.getRandomValues(new Uint32Array(1))[0], scope.value as Scope, palettes.length)
  selected = -1
  update()
}
$('undo').onclick = () => {
  if (!undo) return
  ;({ p, selected, phase } = undo)
  undo = undefined
  update()
}
for (const mode of ['image', 'paths'] as const)
  $('mode-' + mode).onclick = () => {
    p.mode = mode
    tab(0)
    update()
  }
$('diskRings').onchange = () => {
  p.rings = !p.rings
  update()
}
$('reset').onclick = () => {
  choose(selected < 0 ? 0 : selected)
  toast('Scene reset')
}
$('play').onclick = () => {
  playing = !playing
  last = 0
  update()
}
$('speed').onchange = (e) => {
  p.speed = Number((e.target as HTMLSelectElement).value)
  update()
}
$('gas').onchange = () => {
  p.gas = !p.gas
  update()
}
$('grid').onclick = $('guide').onchange = () => {
  overlay = !overlay
  update()
}
$('minus').onclick = () => {
  change('zoom', p.zoom - 0.1)
  update()
}
$('plus').onclick = () => {
  change('zoom', p.zoom + 0.1)
  update()
}
$('saved').onclick = () => choose(4)
$('save').onclick = () => {
  try {
    localStorage.setItem('photonfall:v1', JSON.stringify(p))
    saved = { ...p }
    selected = 4
    update()
    toast('My preset saved on this device')
  } catch {
    toast('Storage unavailable. Copy a link instead.')
  }
}
function show(heading: string, body: string) {
  $('modalHeading').textContent = heading
  $('paper').innerHTML = body
  clearTimeout(timer)
  modal.showModal()
  $('paper').scrollTop = 0
  icons()
}
$('share').onclick = async () => {
  const url = location.href.split('#')[0] + '#scene=' + btoa(JSON.stringify(p))
  try {
    await navigator.clipboard.writeText(url)
    toast('Scene link copied')
  } catch {
    show(
      'Share scene',
      '<p>Copy this link to share your settings.</p><input id="sourceLink" readonly aria-label="Scene link">',
    )
    const el = $<HTMLInputElement>('sourceLink')
    el.value = url
    el.select()
  }
}
$('expand').onclick = $('shrink').onclick = () => {
  focus = !focus
  document.body.classList.toggle('focus', focus)
  document.querySelector<HTMLElement>('.focusbar')!.hidden = !focus
  invalidate()
}
$('close').onclick = () => modal.close()
modal.onclick = (e) => {
  if (e.target === modal) modal.close()
}
$('learn').onclick = () =>
  show(
    'Field guide',
    guide(
      (p.mode === 'paths' ? 'Light paths' : (r?.mode ?? 'Loading')) +
        (table?.columns === 897 ? ' · Portable solver' : ' · Rust/Wasm'),
    ),
  )
$('export').onclick = () => {
  if (!r || !diagram) {
    toast('The renderer is still starting.')
    return
  }
  // Keep the live crop still behind the dialog while reusing its renderer.
  if (raf) {
    cancelAnimationFrame(raf)
    draw(performance.now())
  }
  const source = active()
  const freeze = document.createElement('canvas')
  freeze.width = source.canvas.width
  freeze.height = source.canvas.height
  const frozen = freeze.getContext('2d')!
  frozen.drawImage(source.canvas, 0, 0)
  if (sky.children.length > 1) frozen.drawImage(sky.children[1] as HTMLCanvasElement, 0, 0)
  sky.replaceChildren(freeze)
  function artwork(w: number, h: number) {
    source.render(w, h, p, phase)
    if (p.mode === 'paths' || !p.rings) return source.canvas
    const copy = document.createElement('canvas')
    copy.width = w
    copy.height = h
    const ctx = copy.getContext('2d')!
    ctx.drawImage(source.canvas, 0, 0)
    ctx.drawImage(rings(w, h, p), 0, 0)
    return copy
  }
  show(
    'Export artwork',
    `<p>Save a clean PNG without controls or guides. The preview matches the selected crop.</p><canvas id="proof"></canvas><label for="format">Image size</label><select id="format"><option value="1920,1080">Landscape · 1920 × 1080</option><option value="1080,1920">Portrait · 1080 × 1920</option><option value="1600,1600">Square · 1600 × 1600</option>${r.mode === 'WebGL 2' || p.mode === 'paths' ? '<option value="3840,2160">4K · 3840 × 2160</option>' : ''}</select><button class="primary" id="download">${icon('download')}Download PNG</button>`,
  )
  const dimensions = () => $<HTMLSelectElement>('format').value.split(',').map(Number)
  function preview() {
    const [w, h] = dimensions(),
      ratio = 560 / Math.max(w, h),
      proof = $<HTMLCanvasElement>('proof')
    proof.width = Math.round(w * ratio)
    proof.height = Math.round(h * ratio)
    proof.getContext('2d')!.drawImage(artwork(proof.width, proof.height), 0, 0)
  }
  $('format').onchange = preview
  preview()
  $('download').onclick = () => {
    const [w, h] = dimensions()
    const down = $<HTMLButtonElement>('download')
    down.disabled = true
    down.textContent = 'Rendering…'
    setTimeout(() => {
      try {
        if (!modal.open) return
        artwork(w, h).toBlob((blob) => {
          if (blob) {
            const url = URL.createObjectURL(blob),
              a = document.createElement('a')
            a.href = url
            a.download =
              'photonfall-' +
              (p.mode === 'paths' ? 'paths-' : '') +
              $('sceneName').textContent?.toLowerCase().replaceAll(' ', '-') +
              '-' +
              w +
              'x' +
              h +
              '.png'
            a.click()
            setTimeout(() => URL.revokeObjectURL(url), 30000)
          } else toast('Image unavailable. Try a smaller size.')
          modal.close()
        }, 'image/png')
      } catch {
        modal.close()
        toast('Choose a smaller export size.')
      }
    }, 50)
  }
}
modal.onclose = () => {
  last = 0
  invalidate()
}
const fingers = new Map<number, [number, number]>()
let dragStart: Params
let offset = [0, 0],
  distance = 1
const gap = () => {
  const [a, b] = Array.from(fingers.values())
  return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1
}
function point(e: PointerEvent) {
  if (!overlay || p.mode === 'paths') return
  const rect = sky.getBoundingClientRect()
  target = [(e.clientX - rect.x) / rect.width, (e.clientY - rect.y) / rect.height]
  inspect()
}
sky.onpointerdown = (e) => {
  point(e)
  sky.setPointerCapture(e.pointerId)
  fingers.set(e.pointerId, [e.clientX, e.clientY])
  dragStart = { ...p }
  offset = [e.clientX, e.clientY]
  if (fingers.size === 2) distance = gap()
}
sky.onpointermove = (e) => {
  point(e)
  if (!fingers.has(e.pointerId)) return
  fingers.set(e.pointerId, [e.clientX, e.clientY])
  if (fingers.size === 1) {
    change('roll', dragStart.roll + (e.clientX - offset[0]) * 0.25)
    change('inclination', dragStart.inclination + (e.clientY - offset[1]) * 0.24)
  }
  if (fingers.size === 2) change('zoom', (dragStart.zoom * gap()) / distance)
  update()
}
sky.onlostpointercapture = (e) => {
  fingers.delete(e.pointerId)
  if (fingers.size === 1) {
    offset = Array.from(fingers.values())[0]
    dragStart = { ...p }
  }
}
sky.onwheel = (e) => {
  e.preventDefault()
  change('zoom', p.zoom * Math.exp(-e.deltaY * 0.0012))
  update()
}
window.addEventListener('keydown', (e) => {
  if (
    modal.open ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    /INPUT|SELECT/.test((e.target as HTMLElement).tagName)
  )
    return
  const key = e.key.toLowerCase()
  if (key === ' ' && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault()
    $('play').click()
  }
  if (key === 'f' || (key === 'escape' && focus)) $('expand').click()
  if (key === 'l') $(p.mode === 'paths' ? 'mode-image' : 'mode-paths').click()
  if (key === 's' && !e.repeat) $('shuffle').click()
  if (key === 'g' && p.mode === 'image') $('grid').click()
  if (key === 'r') $('reset').click()
  if (key === '+' || key === '=') $('plus').click()
  if (key === '-') $('minus').click()
  if (key.startsWith('arrow')) {
    e.preventDefault()
    if (key === 'arrowup' || key === 'arrowdown')
      change('inclination', p.inclination + (key === 'arrowup' ? -2 : 2))
    else change('roll', p.roll + (key === 'arrowleft' ? -2 : 2))
    update()
  }
  if (/^[1-4]$/.test(key)) choose(Number(key) - 1)
})
let raf = 0,
  timer = 0
function active() {
  return p.mode === 'paths' ? diagram : r
}
function invalidate() {
  clearTimeout(timer)
  if (r && !raf && !document.hidden && !modal.open) raf = requestAnimationFrame(draw)
}
function draw(now: number) {
  raf = 0
  if (document.hidden || modal.open) return
  const started = performance.now()
  const source = active()
  const image = p.mode === 'image'
  const animate = playing && (!image || p.gas)
  const cpu = image && source.mode === 'CPU'
  if (animate && last) phase += Math.min(0.25, (now - last) / 1000) * 0.2 * p.speed
  last = animate ? now : 0
  const w = panel.clientWidth,
    h = panel.clientHeight
  const budget = cpu ? (animate ? 235000 : 840000) : w < 700 ? 670000 : 1750000
  const ratio = Math.min(window.devicePixelRatio || 1, Math.sqrt(budget / (w * h)))
  const width = Math.max(1, Math.round(w * ratio)),
    height = Math.max(1, Math.round(h * ratio))
  if (overlay && image) $('guides').style.width = 2 * bc * scale(w, h, p.zoom) + 'px'
  source.render(width, height, p, phase)
  if (sky.firstChild !== source.canvas) sky.replaceChildren(source.canvas)
  if (image && p.rings) {
    const layer = rings(width, height, p)
    if (!layer.isConnected) sky.append(layer)
  } else if (sky.children.length > 1) sky.lastChild?.remove()
  if (animate) {
    // Sleep until shortly before the next frame. User input wakes us immediately.
    const delay = (cpu ? 150 : 33) - (performance.now() - started) - 4
    timer = window.setTimeout(invalidate, Math.max(0, delay))
  }
}
new ResizeObserver(() => {
  invalidate()
  inspect()
}).observe(panel)
document.addEventListener('visibilitychange', () => {
  cancelAnimationFrame(raf)
  raf = last = 0
  invalidate()
})
async function start() {
  update()
  table = await paths().catch(async () => {
    const { portable } = await import('./portable')
    toast('Using the portable ray solver')
    return portable()
  })
  r = renderer(table, new URLSearchParams(location.search).has('cpu'))
  function previews() {
    for (const [i, s] of preset.entries()) {
      r.render(270, 144, { ...s.values, zoom: s.values.zoom * 1.09 }, 0.6)
      const el = $<HTMLCanvasElement>('thumb' + i)
      el.width = 270
      el.height = 144
      el.getContext('2d')!.drawImage(r.canvas, 0, 0)
    }
  }
  previews()
  diagram = rayDiagram(table)
  rings = ringLayer(table)
  r.canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    r = renderer(table, true)
    last = 0
    invalidate()
    toast('Switched to CPU rendering')
  })
  invalidate()
}
start().catch((e) => {
  console.error(e)
  $('loading').textContent = 'Could not load the simulation. Reload the page to try again.'
})
