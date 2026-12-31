import {number, check} from './input.js'

export const formats = {'full-frame': .030, 'aps-c': .020, mft: .015, 'medium-format': .045}

export function depthOfField(focal, fNumber, distance, format = 'full-frame') {
  const f = number(focal, 'focal length (mm)', .01, 1e5)
  const N = number(fNumber, 'f-number', .1, 1e4)
  const coc = Object.hasOwn(formats, format) ? formats[format] : number(format, 'CoC (mm)', 1e-6, 10)
  const q = f * f / (N * coc)
  const hyperfocal = q + f
  const focus = distance === 'hyper' ? hyperfocal : distance === 'inf' || distance === Infinity ? Infinity :
    number(distance, 'focus distance (mm)', 0, 1e18)
  check(focus > f, 'Focus distance must exceed focal length')
  const near = focus === Infinity ? q : focus === hyperfocal ? hyperfocal / 2 : focus * q / (q + (focus - f))
  const far = focus >= hyperfocal ? Infinity : focus * q / (hyperfocal - focus)
  return {f, N, coc, focus, hyperfocal, near, far, depth: far - near, format}
}

export function diffraction(nm, fNumber, diameter) {
  const mm = number(nm, 'wavelength (nm)', 380, 1000) * 1e-6
  const airy = 1.22 * mm * number(fNumber, 'f-number', .1, 1e4)
  const rayleigh = 1.22 * mm / number(diameter, 'pupil diameter (mm)', 1e-7, 1e6)
  return {airy, rayleigh, arcseconds: rayleigh * 180 * 3600 / Math.PI}
}
