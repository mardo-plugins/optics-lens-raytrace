import {plate, fmt, muted, teal, blue, ink, rust} from './plate.js'
import {check} from './input.js'
import {drawing} from './drawing.js'

function value(x, digits = 3) { return x === null ? '—' : fmt(x, digits) }
function mm(x) { return x === null ? '—' : value(x) + ' mm' }
function degrees(x) { return x == null ? '' : fmt(x * 180 / Math.PI, 7) }
function metres(x) { return fmt(x / 1000, 4) + ' m' }

function cameraChart(p, photo, y) {
  const {label, rect, dot, line} = p
  const {f, N, focus, near, far, hyperfocal: H, coc, airy, arcseconds} = photo
  rect(24, y, 1032, 181, 'white', 12)
  label(46, y + 32, 'Depth of field', 19, ink, 700)
  label(222, y + 32, fmt(f) + ' mm   /   ƒ ' + fmt(N) + '   /   CoC ' + fmt(coc, 4) + ' mm', 15, muted)
  label(1030, y + 32, 'Airy radius  ' + fmt(airy * 1000, 3) + ' µm     /     Rayleigh  ' + fmt(arcseconds, 3) + '″', 15, muted, 500, 'end')
  const x = s => s === Infinity ? 997 : 83 + 914 * s / (s + H)
  line(83, y + 72, 997, y + 72, '#d0dadd', 6)
  line(x(near), y + 72, x(far), y + 72, teal, 9)
  line(x(H), y + 58, x(H), y + 86, rust, 2)
  dot(x(focus), y + 72, 7, ink)
  label(46, y + 77, '0', 15, muted)
  label(1016, y + 78, '∞', 19, muted)
  const cells = [['NEAR', near, teal], ['FOCUS', focus, ink], ['FAR', far, teal], ['HYPERFOCAL', H, rust], ['TOTAL DEPTH', photo.depth, ink]]
  cells.forEach(([key, length, color], i) => {
    label(46 + i * 201, y + 121, key, 13, muted, 600)
    label(46 + i * 201, y + 151, metres(length), 21, color, 600)
  })
}

function mediaTable(p, media, y, nm) {
  const {label, rect, line} = p
  rect(24, y, 1032, 57 + 34 * media.length, 'white', 12)
  const headings = ['Dispersion', 'n at ' + fmt(nm, 1) + ' nm', 'F · 486.1', 'd · 587.6', 'C · 656.3', 'Vd']
  const cols = [46, 440, 592, 744, 896, 1030], colors = [ink, teal, blue, muted, rust, ink]
  function row(values, k) {
    values.forEach((v, i) => label(cols[i], y + 32 + k * 34, v, i === 0 ? 17 : 15, colors[i], k === 0 ? 700 : 400, i === 0 ? 'start' : 'end'))
  }
  row(headings, 0)
  media.forEach((g, i) => {
    line(46, y + 44 + 34 * i, 1031, y + 44 + 34 * i)
    row([g.material.toUpperCase(), ...[g.n, g.nF, g.nd, g.nC].map(x => fmt(x, 6)), fmt(g.abbe)], i + 1)
  })
}

function table(p, b, shift) {
  const {label, rect, line} = p
  rect(24, 590, 1032, 177, 'white', 12)
  const [a, u, v, z] = b.matrix
  const groups = [
    ['02   ABCD matrix', ['A   /   B', fmt(a, 5) + '   /   ' + fmt(u, 5)], ['C   /   D', fmt(v, 6) + '   /   ' + fmt(z, 5)], ['det M', fmt(b.det, 8)], ['n1 / n2', fmt(b.n1 / b.n2, 8)]],
    ['Cardinal geometry', ['H1', mm(b.h1)], ['H2', mm(b.h2)], ['Object', mm(b.object)], ['Image', mm(b.image)]],
    ['Focal shifts', ['F − C · EFL', mm(shift.efl)], ['F − C · BFL', mm(shift.bfl)], ['Fan spread', mm(b.spread)], ['Marginal LSA', mm(b.longitudinal)]]
  ]
  groups.forEach(([title, ...rows], i) => {
    const x = 46 + i * 336
    label(x, 621, title, 18, ink, 700)
    if (i) line(x - 14, 608, x - 14, 750)
    rows.forEach(([name, t], j) => {
      label(x, 653 + j * 29, name, 15, muted)
      label(x + 307, 653 + j * 29, t, 16, ink, 500, 'end')
    })
  })
}

export function svg(result) {
  const {nm, bench: b, camera, media, shift} = result
  const heading = b ? 'Optical bench' : camera ? 'Camera study' : 'Glass library'
  const height = (b ? 784 : 189) + (camera ? 197 : 0) + (media.length ? 73 + 34 * media.length : 0) + 51
  const p = plate(heading, 'Optical study at ' + fmt(nm, 3) + ' nm. Signed distances in millimetres unless labelled.', height)
  p.header('GEOMETRIC OPTICS     /     ' + (b ? 'RAY TRANSFER' : 'IMAGING'), heading,
    (b ? b.events.length + (b.events.length === 1 ? ' station' : ' stations') + '     /     ' : '') + fmt(nm, 3) + ' nm')
  let y = 189
  if (b) {
    p.metrics([['EFFECTIVE FOCAL', mm(b.efl), teal], ['FRONT FOCAL', mm(b.ffl)], ['BACK FOCAL', mm(b.bfl)], ['MAGNIFICATION', value(b.magnification, 4) + ' ×']])
    drawing(p, result)
    table(p, b, shift)
    y = 784
  } else if (camera) p.metrics([['FOCAL LENGTH', mm(camera.f)], ['F-NUMBER', 'ƒ ' + fmt(camera.N)], ['ENTRANCE PUPIL', mm(camera.f / camera.N)], ['CoC', fmt(camera.coc * 1000, 3) + ' µm']])
  else p.metrics([['MEDIA', media.length], ['F LINE', '486.133 nm', blue], ['d LINE', '587.562 nm'], ['C LINE', '656.273 nm', rust]])
  if (camera) { cameraChart(p, camera, y); y += 197 }
  if (media.length) mediaTable(p, media, y, nm)
  return p.finish((b ? 'H1 and H2 use the input and output planes.   /   ' : '') +
    (camera ? 'Depth scale is s / (s + H).   /   ' : '') +
    (b ? 'Fan uses parallel input.   /   — unavailable' : camera ? 'Airy radius assumes a circular pupil.' : 'Wavelengths in nm.   /   Index ratios in air.'))
}

export function report({bench: b, camera, media, shift, nm, fan}) {
  const rows = ['Optical Bench Studio · ' + fmt(nm, 4) + ' nm']
  if (b) {
    rows.push('M [A, B, C, D]  ' + b.matrix.map(x => fmt(x, 10)).join('   '),
      'det M = ' + fmt(b.det, 12) + ' · n1/n2 = ' + fmt(b.n1 / b.n2, 12) + ' · absolute error ' + fmt(b.error, 12),
      'EFL ' + mm(b.efl) + ' · FFL ' + mm(b.ffl) + ' · BFL ' + mm(b.bfl),
      'H1 ' + mm(b.h1) + ' · H2 ' + mm(b.h2) + ' from respective reference planes',
      'Object ' + mm(b.object) + ' · image ' + mm(b.image) + ' · magnification ' + value(b.magnification, 6),
      'Chromatic F − C · EFL ' + mm(shift.efl) + ' · BFL ' + mm(shift.bfl),
      'Axial fan spread ' + mm(b.spread) + ' · marginal LSA ' + mm(b.longitudinal))
    b.lenses.forEach((l, i) => rows.push('Lens ' + (i + 1) + ' · ' + l.glass + ' · lensmaker f ' + mm(l.focal)))
    rows.push('', 'Parallel fan at ' + degrees(fan.angle) + '° · ' + b.bounces + ' total internal reflections',
      'Role\tHeight mm\tStatus\tAxis x mm\tTIR')
    for (const r of b.rays) rows.push([r.role, value(r.height), r.status, value(r.cross), r.bounces].join('\t'))
    rows.push('', 'Chief ray · angles in degrees', 'Station\tEvent\tx mm\ty mm\tIncidence\tTransmitted\tCritical\tReflected')
    for (const q of b.rays[(b.rays.length - 1) / 2].points.slice(1)) {
      rows.push([q.surface + 1, q.event, value(q.x), value(q.y), degrees(q.incident), degrees(q.transmitted), degrees(q.critical), degrees(q.reflected)].join('\t'))
    }
  }
  if (media.length) rows.push('', 'Medium\tn(λ)\tnF\tnd\tnC\tVd',
    ...media.map(g => [g.material, ...[g.n, g.nF, g.nd, g.nC, g.abbe].map(x => fmt(x, 7))].join('\t')))
  if (camera) rows.push('', 'Camera · ' + mm(camera.f) + ' at f/' + camera.N + ' · CoC ' + fmt(camera.coc, 6) + ' mm',
    'Focus ' + mm(camera.focus) + ' · hyperfocal ' + mm(camera.hyperfocal),
    'Near ' + mm(camera.near) + ' · far ' + mm(camera.far) + ' · depth ' + mm(camera.depth),
    'Airy radius ' + fmt(camera.airy * 1000, 5) + ' µm · Rayleigh ' + fmt(camera.arcseconds, 5) + ' arcsec')
  return rows.join('\n')
}

export function csv({bench, spectrum}) {
  check(bench, 'Add a bench to export ray paths.')
  const rows = ['nm,ray,role,height_mm,status,event,x_mm,y_mm,incident_deg,transmitted_deg,critical_deg,reflected_deg']
  for (const b of [bench, ...spectrum]) {
    b.rays.forEach((r, i) => {
      for (const q of r.points) rows.push([b.nm, i, r.role, value(r.height, 7), r.status, q.event, value(q.x, 7), value(q.y, 7),
        degrees(q.incident), degrees(q.transmitted), degrees(q.critical), degrees(q.reflected)].join(','))
    })
  }
  return rows.join('\n')
}
