import {check, number, parseLines} from './input.js'
import {F, d, C, index, dispersion} from './glass.js'
import {radius} from './matrix.js'
import {buildBench} from './bench.js'
import {traceFan} from './rays.js'
import {depthOfField, diffraction} from './photo.js'

function configuration(source) {
  const config = {elements: [], object: Infinity, nm: d, spectrum: true, glasses: new Set()}
  const glass = (value, explicit = false) => {
    index(value)
    if (explicit || value !== 'air') config.glasses.add(value)
    return value
  }
  const semi = a => number(a ?? 12, 'semi-aperture (mm)', 1e-5, 1e5)
  parseLines(source, (op, args, arity) => {
    const [a, b, c, e, g] = args
    const push = value => config.elements.push({kind: op, ...value})
    if (op === 'medium') { arity(1); config.medium = glass(a) }
    else if (op === 'object') { arity(1); config.object = a === 'inf' ? Infinity : number(a, 'object distance', 1e-6) }
    else if (op === 'wavelength') { arity(1); config.nm = number(a, 'wavelength (nm)', 380, 1000) }
    else if (op === 'spectrum') {
      arity(1)
      check(['on', 'off'].includes(a), 'Use spectrum on or off')
      config.spectrum = a === 'on'
    } else if (op === 'fan') {
      arity(1, 3)
      config.fan = {semi: semi(a), count: number(b ?? 9, 'rays', 3, 41), angle: number(c ?? 0, 'angle (°)', -89.9, 89.9) * Math.PI / 180}
    } else if (op === 'space') { arity(1, 1, false); push({distance: number(a, 'space', 0, 1e6)}) }
    else if (op === 'stop' || op === 'aperture') {
      arity(1, 1, false)
      config.elements.push({kind: 'stop', semi: semi(a)})
    } else if (op === 'thin') {
      arity(1, 2, false)
      push({f: number(a, 'focal length'), semi: semi(b)})
    } else if (op === 'surface') {
      arity(3, 4, false)
      push({r: radius(a), from: glass(b), to: glass(c), semi: semi(e)})
    } else if (op === 'thick') {
      arity(4, 5, false)
      push({r1: radius(a), r2: radius(b), t: number(c, 'thickness', 1e-5, 1e6), glass: glass(e), semi: semi(g)})
    } else if (op === 'mirror') {
      arity(1, 2, false)
      push({r: radius(a), semi: semi(b)})
    } else if (op === 'dof' || op === 'photo') {
      arity(3, 4)
      check(!config.photo, 'Specify one camera setup')
      const focus = c === 'hyper' || c === 'inf' ? c : number(c, 'focus (mm)', .01, 1e18)
      config.photo = depthOfField(number(a), number(b), focus, e)
    } else if (op === 'glass') {
      arity(1, 2, false)
      glass(args.join('-'), true)
    } else throw new Error('Unknown instruction ' + op)
  })
  const firstBoundary = config.elements.find(e => e.kind === 'surface' || e.kind === 'thick')
  config.medium = config.medium ?? firstBoundary?.from ?? 'air'
  check(config.elements.length <= 32, 'Use up to 32 optical elements')
  check(config.elements.length || (!config.fan && config.object === Infinity), 'Add an optical element for the fan or object')
  check(config.elements.length || config.photo || config.glasses.size, 'Add an optical element, glass or dof line')
  check(config.glasses.size <= 12, 'Use up to 12 distinct media')
  return config
}

function difference(a, b) {
  return Number.isFinite(a) && Number.isFinite(b) ? a - b : null
}

export function audit(source) {
  const config = configuration(source)
  const {nm, photo, elements, glasses} = config
  const camera = photo ? {...photo, ...diffraction(nm, photo.N, photo.f / photo.N)} : null
  const media = Array.from(glasses, material => ({...dispersion(material), n: index(material, nm)}))
  if (!elements.length) return {nm, camera, media, bench: null}
  const main = buildBench(config, nm)
  const fan = config.fan || {semi: (main.events[0]?.semi ?? 10) * .8, count: 9, angle: 0}
  function trace(bench) { return {...bench, ...traceFan(bench, fan.semi, fan.count, fan.angle)} }
  const bench = trace(main)
  const blue = buildBench(config, F), red = buildBench(config, C)
  const shift = {efl: difference(blue.efl, red.efl), bfl: difference(blue.bfl, red.bfl)}
  const spectrum = []
  if (config.spectrum && media.some(m => m.nF !== m.nC)) {
    for (const color of [blue, red]) if (nm !== color.nm) spectrum.push(trace(color))
  }
  return {nm, camera, media, bench, spectrum, shift, fan}
}
