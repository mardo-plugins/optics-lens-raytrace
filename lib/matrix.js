import {number, check} from './input.js'

// Row-major ray transfer matrices act on [height, angle]ᵀ in traversal order.
export const identity = [1, 0, 0, 1]
// Afocal trains cancel two powers. Scale the tolerance to those powers so
// even a very weak single lens retains its finite focal length.
function sumPower(left, right) {
  const power = left + right
  return Math.abs(power) <= 8 * Number.EPSILON * (Math.abs(left) + Math.abs(right)) ? 0 : power
}

export function multiply([a, b, c, d], [e, f, g, h]) {
  // L₂ · (T · L₁) with separation f₁ + f₂. At high magnification the
  // subtraction in 1 − separation/f₁ loses most of the digits of A.
  if (a === 1 && b === 0 && d === 1 && c && h === 1 && g && e === 1 + f * g) {
    const f1 = -1 / g, f2 = -1 / c
    if (Math.abs(f - (f1 + f2)) <= 2 * Number.EPSILON * (Math.abs(f1) + Math.abs(f2))) {
      return [-g / c, f, 0, -c / g]
    }
  }
  return [a * e + b * g, a * f + b * h, sumPower(c * e, d * g), c * f + d * h]
}
export function cascade(matrices) {
  return matrices.reduce((m, next) => multiply(next, m), identity)
}
export function determinant([a, b, c, d]) { return a * d - b * c }
export function space(mm) { return [1, number(mm, 'translation (mm)'), 0, 1] }
export function radius(r) {
  if (r === Infinity || r === 'flat' || r === 'inf' || r === 'infinity') return Infinity
  r = number(r, 'radius (mm)')
  check(Math.abs(r) >= 1e-5, 'Use flat for an infinite radius')
  return r
}
export function thin(f) {
  f = number(f, 'focal length (mm)')
  check(Math.abs(f) >= 1e-5, 'Focal length must be nonzero')
  return [1, 0, -1 / f, 1]
}
export function refract(r, n1, n2) {
  n1 = number(n1, 'incident index', 1, 4)
  n2 = number(n2, 'exit index', 1, 4)
  return [1, 0, (n1 - n2) / (n2 * radius(r)), n1 / n2]
}
export function mirror(r) { return [1, 0, -2 / radius(r), 1] }
export function thick(r1, r2, thickness, n, ambient = 1) {
  return cascade([refract(r1, ambient, n), space(number(thickness, 'thickness', 0)), refract(r2, n, ambient)])
}
export function lensmaker(r1, r2, thickness, n, ambient = 1) {
  const m = number(n, 'glass index', 1, 4) / number(ambient, 'ambient index', 1, 4)
  const a = 1 / radius(r1), b = 1 / radius(r2)
  const power = (m - 1) * sumPower(a - b, (m - 1) * number(thickness, 'thickness', 0) * a * b / m)
  return power === 0 ? Infinity : 1 / power
}

export function cardinal(matrix, n1 = 1, n2 = 1, object = Infinity) {
  const [a, b, c, d] = matrix
  const ratio = n1 / n2, det = determinant(matrix)
  const error = Math.abs(det - ratio)
  check(error < 1e-12, 'Ill-conditioned transfer matrix. Check distances, powers and media.')
  // Signed distances relative to entrance (H1) and exit (H2) vertex planes.
  const afocal = c === 0
  const efl = afocal ? Infinity : -1 / c
  const bfl = afocal ? Infinity : -a / c
  const ffl = afocal ? Infinity : -d / c
  const h1 = afocal ? null : (d - ratio) / c
  const h2 = afocal ? null : (1 - a) / c
  let image = bfl, magnification = afocal ? a : 0
  if (object !== Infinity) {
    object = number(object, 'object distance (mm)', 1e-6, 1e9)
    const denominator = c * object + d
    const atFocus = object === ffl || Math.abs(denominator) <= 4 * Number.EPSILON * (Math.abs(c * object) + Math.abs(d))
    image = atFocus ? Infinity : -(a * object + b) / denominator
    magnification = atFocus ? Infinity : ratio / denominator
  }
  return {matrix, n1, n2, det, error, afocal, efl, bfl, ffl, h1, h2, object, image, magnification}
}
