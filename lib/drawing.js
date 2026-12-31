import {pt, fmt, teal, muted, ink, grid, blue, rust, gold} from './plate.js'
import {sag} from './bench.js'
import {F} from './glass.js'

// Clip in model space, including semi-infinite output and virtual rays.
function segment(a, dx, dy, limit, box) {
  let lo = 0, hi = limit
  for (const [v, delta, min, max] of [[a.x, dx, box.x0, box.x1], [a.y, dy, -box.h, box.h]]) {
    if (delta === 0) {
      if (v < min || v > max) return ''
      continue
    }
    const t0 = (min - v) / delta, t1 = (max - v) / delta
    lo = Math.max(lo, Math.min(t0, t1))
    hi = Math.min(hi, Math.max(t0, t1))
  }
  if (hi <= lo || !Number.isFinite(hi)) return ''
  const point = t => box.point(a.x + dx * t, a.y + dy * t)
  return 'M' + point(lo) + 'L' + point(hi)
}

function viewport(b) {
  const aperture = Math.max(1, ...b.events.map(e => e.semi))
  const xs = [0, b.x]
  for (const e of b.events) xs.push(e.x, e.rim)
  const start = Math.min(...xs), end = Math.max(...xs)
  const length = Math.max(end - start, aperture * 2)
  const planes = [
    ['F', -b.ffl, 261, rust], ['F′', b.x + b.direction * b.bfl, 282, rust],
    ['H1', b.h1, 261, muted], ['H2', b.h2 === null ? null : b.x + b.direction * b.h2, 282, muted]
  ]
  const visible = []
  for (const [name, x, y, color] of planes) {
    if (x === null || x < start - 12 * length || x > end + 12 * length) continue
    const same = visible.find(v => v[1] === x && v[3] === color)
    if (same) same[0] += ' / ' + name
    else visible.push([name, x, y, color])
  }
  const left = Math.min(start - length * .7, ...visible.map(v => v[1]))
  const right = Math.max(end + length * .8, ...visible.map(v => v[1]))
  const pad = .085 * (right - left)
  const x0 = left - pad, x1 = right + pad, h = 1.45 * aperture
  const X = x => 62 + 956 * (x - x0) / (x1 - x0)
  const Y = y => 395 - 102 * y / h
  const point = (x, y) => pt(X(x)) + ' ' + pt(Y(y))
  const offscreen = planes.filter(([, x]) => Number.isFinite(x) && (x < x0 || x > x1))
  return {X, Y, point, x0, x1, h, visible, offscreen}
}

function profiles(p, b, box) {
  const {point, X, Y} = box
  const paired = new Set()
  function arc(e, sign = 1) {
    const points = []
    for (let i = -20; i <= 20; i++) {
      const y = e.semi * (i / 20) * sign
      points.push(point(e.x + sag(e.r, y), y))
    }
    return points.join('L')
  }
  for (const lens of b.lenses) {
    const {left, right} = lens
    paired.add(left)
    paired.add(right)
    const fill = left.n2 >= 1.65 ? '#dcdff7' : '#d1eeef'
    p.path('M' + arc(left) + 'L' + arc(right, -1) + 'Z', '#315f7a', 1.7, fill)
  }
  for (const e of b.events) {
    if (paired.has(e)) continue
    const x = X(e.x), a = Y(e.semi), z = Y(-e.semi)
    if (e.kind === 'stop') {
      p.line(x, 292, x, a, ink, 6)
      p.line(x, z, x, 498, ink, 6)
    } else if (e.kind === 'thin') {
      p.line(x, a, x, z, ink, 2)
      for (const [v, dir] of [[a, 1], [z, -1]]) {
        const yy = v + 8 * dir * Math.sign(e.f)
        p.path('M' + pt(x - 5) + ' ' + pt(yy) + 'L' + pt(x) + ' ' + pt(v) + 'L' + pt(x + 5) + ' ' + pt(yy), ink, 2)
      }
    } else if (e.kind === 'mirror') {
      p.path('M' + arc(e), gold, 5)
      for (let j = -5; j <= 5; j++) {
        const y = e.semi * (j / 5), u = X(e.x + sag(e.r, y))
        p.line(u, Y(y), u + 9 * e.direction, Y(y) - 6, gold, 1.5)
      }
    } else p.path('M' + arc(e), ink, 2.5)
  }
}

function beams(p, b, box, color, spectral) {
  const {X, Y} = box
  for (const ray of b.rays) {
    const chief = ray.role === 'chief'
    if (chief && spectral) continue
    let prev = ray.points[0], bounce = false
    // Continue the collimated incident beam back to the edge of the plotting window.
    let path = spectral ? '' : segment(prev, -Math.cos(ray.angle), -Math.sin(ray.angle), Infinity, box)
    const draw = () => p.path(path, bounce ? '#a32974' : color, chief ? 2 : spectral ? 1.4 : 1.7,
      'none', spectral ? .8 : .95, spectral ? color === blue ? '6 9' : '2 5' : '')
    for (let j = 1; j < ray.points.length; j++) {
      const q = ray.points[j]
      if (!spectral || j > 1) path += segment(prev, q.x - prev.x, q.y - prev.y, 1, box)
      if (q.event === 'TIR') {
        draw()
        bounce = true
        path = ''
        p.dot(X(q.x), Y(q.y), 3.5, '#a32974')
      }
      if (q.event === 'clipped' && Math.abs(q.y) <= box.h) p.dot(X(q.x), Y(q.y), 3, rust)
      prev = q
    }
    if (ray.status === 'exit' || ray.status === 'returned') {
      path += segment(prev, ray.dx, ray.dy, Infinity, box)
      if (!spectral && b.bfl < 0 && ray.role === 'marginal' && ray.cross !== null) {
        p.path(segment(prev, -ray.dx, -ray.dy, Infinity, box), muted, 1.2, 'none', .8, '5 5')
      }
    }
    draw()
  }
}

export function drawing(p, result) {
  const {bench: b, spectrum, fan} = result
  const box = viewport(b)
  const {X, x0, x1, h, visible} = box
  const {label, line, rect, dot} = p
  rect(24, 190, 1032, 385, 'white', 12)
  label(46, 222, '01   Meridional fan', 19, ink, 700)
  label(268, 222, fan.count + ' rays  ·  ±' + fmt(fan.semi) + ' mm  ·  ' + fmt(fan.angle * 180 / Math.PI) + '°', 15, muted)
  const count = status => b.rays.filter(r => r.status === status).length
  const summary = ['TIR  ' + b.bounces, count('exit') + ' exiting']
  if (count('clipped')) summary.push(count('clipped') + ' clipped')
  if (count('miss')) summary.push(count('miss') + ' missed')
  label(1031, 222, (spectrum.length ? 'F / C overlay     ·     ' : '') + summary.join('     /     '), 15, ink, 600, 'end')
  const raw = (x1 - x0) / 9, base = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].find(n => n * base >= raw) * base
  for (let i = Math.ceil(x0 / step); i <= Math.floor(x1 / step); i++) {
    const x = X(i * step)
    line(x, 292, x, 505, grid)
    label(x, 521, fmt(i * step, 3), 13, muted, 400, 'middle')
  }
  line(62, 395, 1018, 395, muted, 1.4, '9 5')
  profiles(p, b, box)
  beams(p, b, box, teal, false)
  for (const trace of spectrum) beams(p, trace, box, trace.nm === F ? blue : rust, true)
  const placed = []
  for (const [name, value, y, color] of box.offscreen) {
    const left = value < x0
    const offset = name.startsWith('H') ? 58 : 0
    label(left ? 62 + offset : 1018 - offset, y, left ? '← ' + name : name + ' →', 16, color, 700, left ? 'start' : 'end')
  }
  for (const [name, value, y, color] of visible) {
    const x = X(value)
    const xx = placed.some(a => Math.abs(a.x - x) < 26 && a.y === y) ? x + 29 : x
    placed.push({x: xx, y})
    if (name.startsWith('H')) line(x, 295, x, 498, muted, 1.25, '4 4')
    else dot(x, 395, 4, rust)
    line(xx, y + 4, x, 292, color)
    if (name.startsWith('F')) line(x, 292, x, 390, rust, 1, '2 4')
    label(xx, y, name, 16, color, 700, 'middle')
  }
  const bounced = b.rays.find(r => r.bounces)
  const tir = bounced?.points.find(q => q.event === 'TIR')
  const axis = 'x · mm   /   y ±' + fmt(h) + ' mm'
  label(48, 556, tir ? axis + '   /   θc ' + fmt(tir.critical * 180 / Math.PI, 3) + '°' : axis, 14, muted)
  const legend = [[teal, fmt(b.nm, 1) + ' nm']]
  for (const s of spectrum) legend.push([s.nm === F ? blue : rust, fmt(s.nm, 1) + ' nm'])
  if (b.bounces || spectrum.some(s => s.bounces)) legend.push(['#a32974', 'TIR return'])
  legend.push([rust, 'Focus / clip'])
  legend.forEach(([color, text], i) => {
    const x = 1030 - (legend.length - i) * 139
    line(x, 551, x + 22, 551, color, 3)
    label(x + 30, 556, text, 14, muted)
  })
}
