import { useEffect, useState } from 'react'
import { storage } from './lib/storage.js'
import { generateQuestions } from './lib/api.js'
import Setup from './screens/Setup.jsx'
import Interview from './screens/Interview.jsx'
import Final from './screens/Final.jsx'
import History from './screens/History.jsx'

const QUESTION_COUNT = 10

function newRunFromQuestions(questions, model, jd) {
  return {
    id: `run-${Date.now()}`,
    startedAt: new Date().toISOString(),
    model,
    jdSnippet: (jd || '').slice(0, 200),
    currentIndex: 0,
    status: 'in_progress',
    questions: questions.map((q) => ({
      id: q.id,
      topic: q.topic,
      question: q.question,
      turns: [{ question: q.question, answerText: '', answerImages: [], grade: null }],
    })),
    evaluation: null,
  }
}

export default function App() {
  const [run, setRun] = useState(storage.getRun())
  const [view, setView] = useState(() => {
    const r = storage.getRun()
    if (!r) return storage.getApiKey() && storage.getCV() && storage.getJD() ? 'ready' : 'setup'
    if (r.status === 'done' || r.status === 'evaluating') return 'final'
    return 'interview'
  })
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (run) storage.setRun(run)
  }, [run])

  async function startRun() {
    setError(null)
    setGenerating(true)
    try {
      const apiKey = storage.getApiKey()
      const model = storage.getModel()
      const jd = storage.getJD()
      const cv = storage.getCV()
      const questions = await generateQuestions({ apiKey, model, jd, cv, count: QUESTION_COUNT })
      const fresh = newRunFromQuestions(questions, model, jd)
      storage.setRun(fresh)
      setRun(fresh)
      setView('interview')
    } catch (err) {
      setError(err.message || String(err))
    } finally {
      setGenerating(false)
    }
  }

  function handleSetupReady() {
    setView('ready')
  }

  function handleArchiveDone() {
    setRun(null)
    setView('ready')
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>Anthropic Interview Prep</h1>
        <div className="row">
          {view !== 'history' && (
            <button className="secondary" onClick={() => setView('history')}>History</button>
          )}
          {(view === 'interview' || view === 'final' || view === 'ready') && (
            <button
              className="secondary"
              onClick={() => {
                if (run && !confirm('Discard the current run and edit setup?')) return
                if (run) { storage.clearRun(); setRun(null) }
                setView('setup')
              }}
            >
              Setup
            </button>
          )}
        </div>
      </header>

      {error && <div className="error">{error}</div>}

      {view === 'setup' && <Setup onReady={handleSetupReady} />}

      {view === 'ready' && (
        <div className="card">
          <h2>Ready</h2>
          <p className="muted small">
            JD ({storage.getJD().length.toLocaleString()} chars) and CV ({storage.getCV().length.toLocaleString()} chars) loaded.
            Model: {storage.getModel()}.
          </p>
          <div className="row">
            <button onClick={startRun} disabled={generating}>
              {generating ? <><span className="spinner" />Generating {QUESTION_COUNT} questions…</> : `Start ${QUESTION_COUNT}-question run`}
            </button>
            <button className="secondary" onClick={() => setView('setup')}>Edit setup</button>
          </div>
        </div>
      )}

      {view === 'interview' && run && (
        <Interview
          run={run}
          onUpdate={(r) => { setRun(r); storage.setRun(r) }}
          onFinish={() => setView('final')}
        />
      )}

      {view === 'final' && run && (
        <Final run={run} onDone={handleArchiveDone} />
      )}

      {view === 'history' && <History onBack={() => setView(run ? (run.status === 'done' || run.status === 'evaluating' ? 'final' : 'interview') : (storage.getApiKey() ? 'ready' : 'setup'))} />}

      <footer className="muted small" style={{ marginTop: 32, textAlign: 'center' }}>
        All data lives in your browser's local storage. Clear it any time.
      </footer>
    </div>
  )
}
