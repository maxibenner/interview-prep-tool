import { useState } from 'react'
import { storage } from '../lib/storage.js'
import { extractPdfText } from '../lib/pdf.js'

const MODELS = [
  { id: 'claude-opus-4-7', label: 'Opus 4.7 (most capable)' },
  { id: 'claude-sonnet-4-6', label: 'Sonnet 4.6 (balanced)' },
  { id: 'claude-haiku-4-5-20251001', label: 'Haiku 4.5 (fastest/cheapest)' },
]

export default function Setup({ onReady }) {
  const [apiKey, setApiKey] = useState(storage.getApiKey() || '')
  const [model, setModel] = useState(storage.getModel() || 'claude-opus-4-7')
  const [jd, setJd] = useState(storage.getJD() || '')
  const [cv, setCv] = useState(storage.getCV() || '')
  const [cvName, setCvName] = useState(storage.getCVName() || '')
  const [parsing, setParsing] = useState(false)
  const [error, setError] = useState(null)

  async function handlePdf(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    setParsing(true)
    try {
      const text = await extractPdfText(file)
      if (!text || text.length < 50) {
        throw new Error('Extracted very little text from this PDF. If it is a scanned image, the model cannot read it.')
      }
      setCv(text)
      setCvName(file.name)
    } catch (err) {
      setError(err.message || String(err))
    } finally {
      setParsing(false)
    }
  }

  function handleStart() {
    if (!apiKey.trim()) return setError('API key is required.')
    if (!jd.trim()) return setError('Job description is required.')
    if (!cv.trim()) return setError('Please upload your CV PDF.')
    storage.setApiKey(apiKey.trim())
    storage.setModel(model)
    storage.setJD(jd.trim())
    storage.setCV(cv)
    storage.setCVName(cvName)
    onReady()
  }

  return (
    <div>
      <div className="card">
        <h2>Setup</h2>
        <p className="muted small">
          Everything stays in your browser. Your API key is sent only to api.anthropic.com.
        </p>

        {error && <div className="error">{error}</div>}

        <div className="field">
          <label>Anthropic API key</label>
          <input
            type="password"
            placeholder="sk-ant-..."
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            autoComplete="off"
          />
        </div>

        <div className="field">
          <label>Model</label>
          <select value={model} onChange={(e) => setModel(e.target.value)}>
            {MODELS.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>Job description</label>
          <textarea
            placeholder="Paste the JD body text..."
            value={jd}
            onChange={(e) => setJd(e.target.value)}
            rows={8}
          />
        </div>

        <div className="field">
          <label>CV (PDF)</label>
          <input type="file" accept="application/pdf" onChange={handlePdf} />
          {parsing && <div className="small muted"><span className="spinner" />Extracting text…</div>}
          {cv && !parsing && (
            <div className="small muted" style={{ marginTop: 6 }}>
              Loaded {cvName || 'CV'} — {cv.length.toLocaleString()} chars extracted.
            </div>
          )}
        </div>

        <div className="row">
          <button onClick={handleStart} disabled={parsing}>Generate questions</button>
          <button className="secondary" onClick={() => { storage.resetAll(); window.location.reload() }}>
            Reset all data
          </button>
        </div>
      </div>
    </div>
  )
}
