import { useState } from 'react'
import { storage } from '../lib/storage.js'

export default function History({ onBack }) {
  const [history, setHistory] = useState(storage.getHistory())
  const [open, setOpen] = useState(null)

  function clearAll() {
    if (!confirm('Delete all run history?')) return
    storage.setHistory([])
    setHistory([])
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

  return (
    <div>
      <div className="card">
        <div className="spread">
          <h2 style={{ margin: 0 }}>Run history</h2>
          <div className="row">
            <button className="secondary" onClick={onBack}>Back</button>
            {history.length > 0 && <button className="secondary" onClick={exportJson}>Export JSON</button>}
            {history.length > 0 && <button className="danger" onClick={clearAll}>Clear all</button>}
          </div>
        </div>
        {history.length === 0 && <p className="muted small">No runs archived yet.</p>}
        {history.map((h) => (
          <div key={h.id} className="history-row">
            <div>
              <div><strong>{new Date(h.startedAt).toLocaleString()}</strong></div>
              <div className="small muted">{h.evaluation?.headline || ''}</div>
            </div>
            <div className="row">
              <span className="score-pill">{h.evaluation?.overallScore ?? '?'}/10</span>
              <button className="secondary" onClick={() => setOpen(open === h.id ? null : h.id)}>
                {open === h.id ? 'Hide' : 'View'}
              </button>
            </div>
          </div>
        ))}
        {open && (
          <pre className="summary" style={{ marginTop: 16 }}>
            {JSON.stringify(history.find((h) => h.id === open), null, 2)}
          </pre>
        )}
      </div>
    </div>
  )
}
