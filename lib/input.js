export function check(valid, message) {
  if (!valid) throw new RangeError(message)
}

export function number(value, name = 'value', min = -1e9, max = 1e9) {
  if (typeof value === 'string') {
    check(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value), 'Expected decimal ' + name)
    value = Number(value)
  }
  check(Number.isFinite(value) && value >= min && value <= max, name + ' must be in [' + min + ', ' + max + ']')
  return value
}

export function parseLines(source, consume) {
  check(typeof source === 'string' && source.length <= 16384, 'Expected a block up to 16,384 characters')
  let count = 0
  const seen = new Set()
  for (const [i, row] of source.split(/\r\n?|\n/).entries()) {
    const line = row.split('#', 1)[0].trim().toLowerCase()
    if (!line) continue
    check(++count <= 96, 'Use at most 96 instructions per block')
    const [op, ...args] = line.split(/[ \t,=]+/)
    function arity(min, max = min, unique = true) {
      check(args.length >= min && args.length <= max, 'Wrong argument count for ' + op)
      check(!unique || !seen.has(op), 'Duplicate ' + op)
      seen.add(op)
    }
    try { consume(op, args, arity) }
    catch (error) { throw new Error('Line ' + (i + 1) + ' · ' + error.message) }
  }
  check(count > 0, 'Enter a calculation or copy the example block.')
}
