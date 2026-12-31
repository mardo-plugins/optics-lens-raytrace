import {editorStudio} from './lib/editor.js'
import {audit} from './lib/analysis.js'
import {svg, csv, report} from './lib/studio.js'

export const example = [
  '```optics', 'object 240', 'wavelength 550', 'fan 11 11',
  'thick 44 -55 8 N-BK7 13', 'space 6', 'stop 10', 'space 4',
  'thick -90 130 4 N-SF11 12', 'dof 50 4 3000 full-frame', '```'
].join('\n')

export function onLoad(context) {
  return editorStudio(context, {name: 'optics', languages: ['optics', 'lens', 'dof'], example, audit, svg, report, csv})
}
