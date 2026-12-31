// Only read a matching syntax range. Hosts may include the fence lines in it.
function blockText(doc, languages) {
  const caret = doc.selection()[0]
  const blocks = doc.codeBlocks().filter(b => languages.includes((b.lang || '').trim().toLowerCase()))
  // Prefer the new block when two half-open UTF-16 ranges meet.
  const chosen = blocks.find(b => b.at[0] <= caret && caret < b.at[1]) ||
    blocks.find(b => b.at[1] === caret) ||
    (blocks.length === 1 ? blocks[0] : null)
  if (!chosen) throw new Error('Place the caret in a ' + languages.join(' / ') + ' block or copy an example from the Command Palette.')
  const [start, end] = chosen.at
  if (end - start > 16384) throw new Error('Split this calculation into blocks of at most 16,384 characters.')
  const rows = doc.readText({range: [start, end]}).trim().split(/\r\n?|\n/)
  if (/^(```|~~~)/.test(rows[0])) rows.shift()
  if (rows.length && /^(```|~~~)/.test(rows[rows.length - 1].trim())) rows.pop()
  return rows.join('\n')
}

export function editorStudio({doc, mardo}, spec) {
  let scene = []
  let serial = 0
  const readable = () => mardo.editorInfo({editor: doc.id})?.capped === false
  const inWindow = window => mardo.editorInfo({editor: doc.id})?.window === window
  function show(window, content) {
    scene = [{id: spec.name + '-' + serial, at: {window, place: 'modal'}, ...content}]
  }
  async function command({command, window, editor}) {
    if (editor !== doc.id || typeof command !== 'string' || !command.startsWith(spec.name + '-')) return
    const action = command.slice(spec.name.length + 1)
    if (!['example', 'studio', 'svg', 'report', 'csv'].includes(action)) return
    if (!readable()) { serial++; scene = []; return }
    if (!inWindow(window)) return
    const request = ++serial
    scene = []
    const current = () => request === serial && readable() && inWindow(window)
    try {
      let text
      if (action === 'example') text = spec.example
      else {
        const result = spec.audit(blockText(doc, spec.languages))
        if (action === 'studio') {
          // Static vector plate. No script, dynamic DOM or scroll listeners.
          show(window, {kind: 'html', html: '<style>.studio-plate svg{width:100%;height:auto;display:block}</style><div class="studio-plate">' + spec.svg(result) + '</div>'})
          return
        }
        if (action === 'svg') text = spec.svg(result)
        else if (action === 'report') text = spec.report(result)
        else text = spec.csv(result)
      }
      const copied = await mardo.clipboard({mode: 'write', text})
      if (current()) {
        show(window, {kind: 'text', text: copied ? 'Copied ' + action.toUpperCase() + ' to the clipboard.' : 'Clipboard unavailable.'})
      }
    } catch (error) {
      if (current()) {
        show(window, {kind: 'text', text: spec.name + ' · ' + error.message})
      }
    }
  }
  return {
    on: {command, dismiss({id}) { if (scene[0]?.id === id) scene = [] }},
    onRender() { return scene },
    onUnload() { serial++; scene = [] }
  }
}
