import { storage } from '../lib/storage.js'
import { el, mount } from '../lib/dom.js'

export function renderHistory({ onBack }) {
  let history = storage.getHistory()
  let open = null
  const root = el('div', {})

  function clearAll() {
    if (!confirm('Delete all run history?')) return
    storage.setHistory([])
    history = []
    paint()
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(history, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `interview-history-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  function paint() {
    const actions = el('div', { class: 'row' },
      el('button', { class: 'secondary', onClick: onBack }, 'Back'),
    )
    if (history.length > 0) {
      actions.append(el('button', { class: 'secondary', onClick: exportJson }, 'Export JSON'))
      actions.append(el('button', { class: 'danger', onClick: clearAll }, 'Clear all'))
    }

    const card = el('div', { class: 'card' },
      el('div', { class: 'spread' },
        el('h2', { style: { margin: 0 } }, 'Run history'),
        actions,
      ),
    )

    if (history.length === 0) {
      card.append(el('p', { class: 'muted small' }, 'No runs archived yet.'))
    }

    history.forEach((h) => {
      card.append(el('div', { class: 'history-row' },
        el('div', {},
          el('div', {}, el('strong', {}, new Date(h.startedAt).toLocaleString())),
          el('div', { class: 'small muted' }, h.evaluation?.headline || ''),
        ),
        el('div', { class: 'row' },
          el('span', { class: 'score-pill' }, `${h.evaluation?.overallScore ?? '?'}/10`),
          el('button', {
            class: 'secondary',
            onClick: () => { open = open === h.id ? null : h.id; paint() },
          }, open === h.id ? 'Hide' : 'View'),
        ),
      ))
    })

    if (open) {
      const detail = history.find((h) => h.id === open)
      card.append(el('pre', { class: 'summary', style: { marginTop: '16px' } },
        JSON.stringify(detail, null, 2)))
    }

    mount(root, card)
  }

  paint()
  return root
}
