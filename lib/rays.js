import {number, check} from './input.js'

export function criticalAngle(n1, n2) {
  n1 = number(n1, 'incident index', 1, 4)
  n2 = number(n2, 'exit index', 1, 4)
  return n1 > n2 ? Math.asin(n2 / n1) : null
}

// Angles in radians. A grazing transmitted ray is distinct from reflection.
export function snell(angle, n1, n2) {
  angle = number(angle, 'incident angle (rad)', -Math.PI / 2, Math.PI / 2)
  return interfaceAngles(angle, n1, n2, criticalAngle(n1, n2))
}

function interfaceAngles(angle, n1, n2, critical) {
  const tir = critical !== null && Math.abs(angle) > critical
  const sine = Math.sin(angle) * n1 / n2
  const grazing = critical !== null && Math.abs(angle) === critical
  const transmitted = tir ? null : grazing ? Math.sign(angle) * Math.PI / 2 :
    n1 === n2 ? angle : Math.asin(Math.max(-1, Math.min(1, sine)))
  // Signed angle with respect to the reversed local normal.
  return {tir, critical, transmitted, reflected: tir ? -angle : null}
}

function hit(event, x, y, dx, dy) {
  const {r, x: vertex} = event
  if (!Number.isFinite(r)) {
    if (Math.abs(dx) < 1e-14) return null
    const travel = (vertex - x) / dx
    if (travel < -1e-8) return null
    return {x: vertex, y: y + travel * dy, nx: 1, ny: 0}
  }
  // Intersect the sphere, then reject the far hemisphere, even on a return trip.
  const u = x - vertex
  const halfB = (u - r) * dx + y * dy
  const constant = u * (u - 2 * r) + y * y
  // Use perpendicular distance to avoid losing a small radius when the
  // ray arrives from a distant plane.
  const offset = (u - r) * dy - y * dx
  const disc = (Math.abs(r) - Math.abs(offset)) * (Math.abs(r) + Math.abs(offset))
  if (disc < 0) return null
  const q = -halfB - (halfB < 0 ? -1 : 1) * Math.sqrt(disc)
  const other = q ? constant / q : 0
  for (const travel of [Math.min(q, other), Math.max(q, other)]) {
    if (travel < -1e-8) continue
    const px = x + travel * dx, py = y + travel * dy
    const nx = (vertex - px) / r + 1
    if (nx < -1e-12) continue
    const ny = -py / r, norm = Math.sqrt(nx * nx + ny * ny)
    return {x: px, y: py, nx: nx / norm, ny: ny / norm}
  }
  return null
}

// step is the itinerary index direction. A planned mirror folds the global axis,
// while a TIR encounter walks back through the preceding optical interfaces.
export function traceRay(bench, height, angle = 0) {
  height = number(height, 'ray height (mm)', -1e5, 1e5)
  angle = number(angle, 'fan angle (rad)', -Math.PI * .4999, Math.PI * .4999)
  let dx = Math.cos(angle), dy = Math.sin(angle)
  const first = bench.events[0]
  const lead = first ? Math.max(1, first.semi, -first.rim + 1) : 1
  let x = -lead, y = height + x * dy / dx
  let i = 0, step = 1, bounces = 0, status = 'exit'
  const points = [{x, y, event: 'launch'}]
  while (i >= 0 && i < bench.events.length) {
    const e = bench.events[i]
    // Start from the specified entrance height for an initial plane.
    // A long, steep launch segment can otherwise lose a small displacement.
    const initialPlane = points.length === 1 && !Number.isFinite(e.r)
    const h = initialPlane ? {x: e.x, y: height + e.x * dy / dx, nx: 1, ny: 0} : hit(e, x, y, dx, dy)
    if (!h) { status = 'miss'; break }
    x = h.x
    y = h.y
    const point = {x, y, event: e.kind, surface: i}
    points.push(point)
    if (Math.abs(y) - e.semi > 16 * Number.EPSILON * e.semi) {
      status = 'clipped'
      point.event = status
      break
    }
    let {nx, ny} = h
    if (nx * dx + ny * dy < 0) { nx *= -1; ny *= -1 }
    const cosine = nx * dx + ny * dy
    const sine = nx * dy - ny * dx
    let reflect = e.kind === 'mirror'
    if (e.kind === 'surface' || reflect) {
      // The launch angle already is the incidence at an initial plane.
      // An extra sin/cos/atan2 round trip can flip the critical-angle test.
      point.incident = initialPlane ? angle : Math.atan2(sine, cosine)
      if (reflect) point.reflected = -point.incident
    }
    if (e.kind === 'surface') {
      const n1 = step > 0 ? e.n1 : e.n2, n2 = step > 0 ? e.n2 : e.n1
      const critical = criticalAngle(n1, n2)
      // A degree conversion or a computed normal can displace a grazing
      // hit by a couple of ulps. Keep the direct radian API exact.
      if (critical !== null && Math.abs(Math.abs(point.incident) - critical) <= 2 * Number.EPSILON * critical) {
        point.incident = Math.sign(point.incident) * critical
      }
      const solution = interfaceAngles(point.incident, n1, n2, critical)
      point.critical = solution.critical
      point.transmitted = solution.transmitted
      if (solution.tir) {
        reflect = true
        point.event = 'TIR'
        point.reflected = solution.reflected
        step *= -1
        bounces++
      } else if (n1 !== n2) {
        // Matched indices leave the ray unchanged, even on a curved face.
        const sinT = Math.sin(solution.transmitted), cosT = Math.cos(solution.transmitted)
        dx = nx * cosT - ny * sinT
        dy = ny * cosT + nx * sinT
      }
    } else if (e.kind === 'thin') {
      const slope = dy / Math.abs(dx) - y / e.f
      dx = Math.sign(dx) / Math.sqrt(1 + slope * slope)
      dy = slope * Math.abs(dx)
    }
    if (reflect) {
      dx -= 2 * cosine * nx
      dy -= 2 * cosine * ny
    }
    const norm = Math.sqrt(dx * dx + dy * dy)
    dx /= norm
    dy /= norm
    if (bounces >= 8) { status = 'trapped'; break }
    i += step
  }
  if (i < 0) status = 'returned'
  // A train of ideal slope changes and translations is exactly linear.
  // Only suppress the residual for collimated output, never a weak lens.
  if (status === 'exit' && angle === 0 && bench.afocal &&
      bench.events.every(e => e.kind === 'thin' || e.kind === 'stop' || (e.kind === 'mirror' && !Number.isFinite(e.r)))) {
    dx = Math.sign(dx)
    dy = 0
  }
  const intercept = status === 'exit' && dy !== 0 ? x - y * dx / dy : null
  const cross = Number.isFinite(intercept) ? intercept : null
  return {height, angle, points, dx, dy, status, bounces, cross}
}

export function traceFan(bench, semi, count = 9, angle = 0) {
  check(Number.isInteger(count) && count >= 3 && count <= 41 && count % 2 === 1, 'Use an odd fan count from 3 to 41')
  // The implicit fan is 80% of the first clear semi-aperture.
  semi = number(semi, 'fan height (mm)', .8 * 1e-5, 1e5)
  const rays = []
  const focus = []
  for (let i = 0; i < count; i++) {
    const ray = traceRay(bench, semi * (2 * i - count + 1) / (count - 1), angle)
    ray.role = i === (count - 1) / 2 ? 'chief' : i === 0 || i === count - 1 ? 'marginal' : 'fan'
    rays.push(ray)
    if (angle === 0 && ray.cross !== null && !ray.bounces) focus.push((ray.cross - bench.x) * bench.direction)
  }
  const finite = focus.length && Number.isFinite(bench.bfl)
  // Independently normalized rays can agree to within a few ulps at the
  // same focus. Suppress that rounding noise in the aberration readout.
  const difference = (a, b) => Math.abs(a - b) <= 8 * Number.EPSILON * Math.max(Math.abs(a), Math.abs(b)) ? 0 : a - b
  const spread = focus.length >= 2 ? difference(Math.max(...focus), Math.min(...focus)) : null
  const longitudinal = finite && rays[0].cross !== null && !rays[0].bounces ? difference(focus[0], bench.bfl) : null
  return {rays, spread, longitudinal, bounces: rays.reduce((s, r) => s + r.bounces, 0)}
}
