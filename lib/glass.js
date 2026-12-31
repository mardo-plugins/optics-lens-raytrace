import {number, check} from './input.js'

export const F = 486.1327, d = 587.5618, C = 656.2725
// Sellmeier tables use wavelength in micrometres and squared pole wavelengths.
// Schott N-BK7 and N-SF11, Malitson fused silica, Daimon–Masumura water (20 °C).
const models = {
  'n-bk7': [[1.03961212, .231792344, 1.01046945], [.00600069867, .0200179144, 103.560653]],
  'n-sf11': [[1.73759695, .313747346, 1.89878101], [.013188707, .0623068142, 155.23629]],
  'fused-silica': [[.6961663, .4079426, .8974794], [.0684043 ** 2, .1162414 ** 2, 9.896161 ** 2]],
  water: [[.5684027565, .1726177391, .02086189578, .1130748688], [.005101829712, .01821153936, .02620722293, 10.69792721]]
}

export function sellmeier(nm, b, c) {
  const l2 = (number(nm, 'wavelength (nm)', 380, 1000) / 1000) ** 2
  check(b.length === c.length && b.length > 0, 'Supply matched Sellmeier coefficients')
  const square = b.reduce((sum, bi, i) => sum + bi * l2 / (l2 - c[i]), 1)
  check(square > 0 && Number.isFinite(square), 'Invalid Sellmeier value')
  return Math.sqrt(square)
}

export function cauchy(nm, a, b, c = 0) {
  const u = (1000 / number(nm, 'wavelength (nm)', 380, 1000)) ** 2
  return a + b * u + c * u * u
}

// Representative crown and flint families fit to nd, Vd using two Cauchy terms.
function family(nm, nd, vd) {
  const b = (nd - 1) / (vd * ((1000 / F) ** 2 - (1000 / C) ** 2))
  return cauchy(nm, nd - b * (1000 / d) ** 2, b)
}

export function index(material, nm = d) {
  nm = number(nm, 'wavelength (nm)', 380, 1000)
  if (typeof material === 'number') return number(material, 'index', 1, 4)
  const key = String(material).toLowerCase().replace(/ +/g, '-')
  if (key === 'air') return 1
  if (key === 'crown') return family(nm, 1.52, 60)
  if (key === 'flint') return family(nm, 1.62, 36)
  if (Object.hasOwn(models, key)) return sellmeier(nm, ...models[key])
  return number(key, 'index or known glass name', 1, 4)
}

export function dispersion(material) {
  const nF = index(material, F), nd = index(material, d), nC = index(material, C)
  return {material, nF, nd, nC, abbe: nF === nC ? Infinity : (nd - 1) / (nF - nC)}
}
