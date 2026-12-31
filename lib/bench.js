import {check, number} from './input.js'
import {index, d} from './glass.js'
import {space, thin, mirror, refract, radius, identity, multiply, cardinal, lensmaker} from './matrix.js'

export function sag(r, y) {
  if (!Number.isFinite(r)) return 0
  check(Math.abs(y) <= Math.abs(r), 'Clear semi-aperture exceeds the sphere radius')
  // Rationalized to retain precision for almost flat surfaces.
  return y * y / (r + Math.sign(r) * Math.sqrt(r * r - y * y))
}

export function buildBench(config, nm = d) {
  const initial = index(config.medium, nm)
  let current = initial, x = 0, direction = 1, matrix = identity
  const events = [], lenses = []
  function append(m) { matrix = multiply(m, matrix) }
  function advance(distance) {
    append(space(distance))
    x += direction * distance
  }
  function add(kind, semi, r = Infinity, next = current, f = null) {
    const globalR = direction * r
    const rim = x + sag(globalR, semi)
    const event = {kind, x, direction, r: globalR, rim, semi, n1: current, n2: next, f}
    const prev = events[events.length - 1]
    if (prev && prev.kind !== 'mirror') {
      const edge = Math.min(prev.semi, semi)
      const gap = (x - prev.x + sag(globalR, edge) - sag(prev.r, edge)) * direction
      check(gap >= -1e-9, 'Adjacent surfaces overlap. Increase spacing or reduce semi-aperture.')
    }
    events.push(event)
    if (kind === 'surface') append(refract(r, current, next))
    if (kind === 'thin') append(thin(f))
    if (kind === 'mirror') {
      append(mirror(-r))
      direction *= -1
    }
    current = next
    return event
  }
  for (const e of config.elements) {
    if (e.kind === 'space') { advance(number(e.distance, 'space (mm)', 0, 1e6)); continue }
    const semi = number(e.semi, 'semi-aperture (mm)', 1e-5, 1e5)
    if (e.kind === 'thin') add('thin', semi, Infinity, current, e.f)
    else if (e.kind === 'stop') add('stop', semi)
    else if (e.kind === 'mirror') add('mirror', semi, -radius(e.r))
    else if (e.kind === 'surface') {
      check(current === index(e.from, nm), 'Surface incident medium differs from the preceding medium')
      add('surface', semi, radius(e.r), index(e.to, nm))
    } else if (e.kind === 'thick') {
      const ambient = current, n = index(e.glass, nm)
      const t = number(e.t, 'thickness (mm)', 1e-5, 1e6)
      const left = add('surface', semi, radius(e.r1), n)
      advance(t)
      const right = add('surface', semi, radius(e.r2), ambient)
      lenses.push({left, right, glass: e.glass, focal: lensmaker(e.r1, e.r2, t, n, ambient)})
    } else throw new Error('Unsupported element')
  }
  return {nm, events, lenses, x, direction, ...cardinal(matrix, initial, current, config.object)}
}
