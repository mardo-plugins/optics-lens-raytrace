// SVG 1.1 only. All geometry is quantized at serialization, never in the model.
export const ink = '#132f42', muted = '#476073', grid = '#d4dfe2', teal = '#007865'
export const blue = '#305cc3', rust = '#bb4928', gold = '#99620b', paper = '#f6f8f6'
export function fmt(x, places = 2) {
  if (x === Infinity) return '∞'
  if (x === -Infinity) return '−∞'
  if (!Number.isFinite(x)) throw new RangeError('Undefined numerical result')
  if (Math.abs(x) >= 1e6 || (x !== 0 && Math.abs(x) < 0.5 * 10 ** -places)) return x.toExponential(2)
  return String(Number(x.toFixed(places)))
}

function xml(s) {
  // XML 1.0 forbids control characters and unpaired UTF-16 surrogates.
  // Unicode mode preserves valid pairs such as supplementary symbols.
  return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/gu, '�')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

export function pt(x) {
  if (!Number.isFinite(x)) throw new RangeError('Invalid plot coordinate')
  return Number(x.toFixed(3))
}

export function plate(title, description, height) {
  const out = [
    '<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="1080" height="' + height + '" viewBox="0 0 1080 ' + height + '">',
    '<title>' + xml(title) + '</title><desc>' + xml(description) + '</desc>',
    '<g font-family="Helvetica Neue, Arial, sans-serif" fill="' + ink + '">'
  ]
  function rect(x, y, w, h, color = 'white', radius = 0) {
    out.push('<rect x="' + pt(x) + '" y="' + pt(y) + '" width="' + pt(w) + '" height="' + pt(h) + '" rx="' + radius + '" fill="' + color + '"/>')
  }
  function label(x, y, value, size = 15, color = ink, weight = 400, align = 'start') {
    out.push('<text x="' + pt(x) + '" y="' + pt(y) + '" font-size="' + size + '" font-weight="' + weight +
      '" fill="' + color + '" text-anchor="' + align + '">' + xml(value) + '</text>')
  }
  function path(d, color, width = 1, fill = 'none', opacity = 1, dash = '') {
    if (d) out.push('<path d="' + d + '" stroke="' + color + '" stroke-width="' + width +
      '" stroke-linejoin="round" fill="' + fill + '" opacity="' + opacity + '"' +
      (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>')
  }
  function line(x, y, x2, y2, color = grid, width = 1, dash = '') {
    path('M' + pt(x) + ' ' + pt(y) + 'L' + pt(x2) + ' ' + pt(y2), color, width, 'none', 1, dash)
  }
  function dot(x, y, r, color) {
    out.push('<circle cx="' + pt(x) + '" cy="' + pt(y) + '" r="' + r + '" fill="' + color + '"/>')
  }
  function header(section, heading, side) {
    rect(0, 0, 1080, height, paper)
    rect(0, 0, 1080, 100, ink)
    label(36, 33, section, 14, '#96dfd3', 700)
    label(36, 75, heading, 32, 'white', 700)
    label(1044, 72, side, 17, 'white', 500, 'end')
  }
  function metrics(items, y = 100) {
    const step = 1008 / items.length
    items.forEach(([key, value, color], i) => {
      const x = 36 + i * step
      if (i) line(x - 14, y + 17, x - 14, y + 70)
      label(x, y + 31, key, 14, muted, 500)
      label(x, y + 62, value, 23, color || ink, 700)
    })
  }
  function finish(footnote) {
    line(36, height - 44, 1044, height - 44)
    label(36, height - 17, footnote, 14, muted)
    return out.join('') + '</g></svg>'
  }
  return {label, rect, path, line, dot, header, metrics, finish}
}
