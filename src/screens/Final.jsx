import { useEffect, useState } from 'react'
import { storage } from '../lib/storage.js'
import { finalEvaluation } from '../lib/api.js'

function ScorePill({ score }) {
  const cls = score >= 7 ? 'good' : score >= 5 ? 'mid' : 'bad'
  return <span className={`score-pill ${cls}`}>{score}/10</span>
}

export default function Final({ run, onDone }) {
  const [evaluation, setEvaluation] = useState(run.evaluation || null)
  const [loading, setLoading] = useState(!run.evaluation)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (run.evaluation) return
    let cancelled = false
    ;(async () => {
      try {
        const apiKey = storage.getApiKey()
        const model = storage.getModel()
        const jd = storage.getJD()
        const cv = storage.getCV()
        const result = await finalEvaluation({ apiKey, model, jd, cv, run })
        if (cancelled) return
        const updated = structuredClone(run)
        updated.evaluation = result
        updated.status = 'done'
        storage.setRun(updated)
        setEvaluation(result)
      } catch (err) {
        if (!cancelled) setError(err.message || String(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [])

  function archive() {
    const summary = {
      id: run.id,
      startedAt: run.startedAt,
      finishedAt: new Date().toISOString(),
      model: run.model,
      jdSnippet: run.jdSnippet,
      perQuestion: run.questions.map((q) => ({
        topic: q.topic,
        question: q.question,
        finalScore: q.turns[q.turns.length - 1]?.grade?.score ?? null,
        turns: q.turns.length,
      })),
      evaluation,
    }
    storage.pushHistory(summary)
    storage.clearRun()
    onDone()
  }

  if (loading) {
    return (
      <div className="card">
        <h2>Evaluating…</h2>
        <div className="muted small"><span className="spinner" />Asking the model for the final write-up.</div>
      </div>
    )
  }
  if (error) {
    return (
      <div className="card">
        <div className="error">{error}</div>
        <button onClick={() => window.location.reload()}>Retry</button>
      </div>
    )
  }
  if (!evaluation) return null

  return (
    <div>
      <div className="card">
        <div className="spread">
          <h2 style={{ margin: 0 }}>Final evaluation</h2>
          <ScorePill score={evaluation.overallScore} />
        </div>
        <p style={{ marginTop: 12 }}><strong>{evaluation.headline}</strong></p>
        <p className="muted small">Recommendation: {evaluation.recommendation}</p>
      </div>

      {evaluation.strengths?.length > 0 && (
        <div className="card">
          <h3>Strengths</h3>
          <ul>{evaluation.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
        </div>
      )}

      {evaluation.weaknesses?.length > 0 && (
        <div className="card">
          <h3>Weaknesses</h3>
          <ul>{evaluation.weaknesses.map((s, i) => <li key={i}>{s}</li>)}</ul>
        </div>
      )}

      {evaluation.studyPointers?.length > 0 && (
        <div className="card">
          <h3>What to study next</h3>
          {evaluation.studyPointers.map((p, i) => (
            <div key={i} style={{ marginBottom: 12 }}>
              <div><strong>{p.topic}</strong> — <span className="muted small">{p.why}</span></div>
              {p.resources?.length > 0 && (
                <ul style={{ marginTop: 4 }}>
                  {p.resources.map((r, j) => <li key={j} className="small">{r}</li>)}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <p className="small muted">
          Archiving will save a summary to history and clear the current run's questions and answers from local storage.
        </p>
        <div className="row">
          <button onClick={archive}>Archive run & start fresh</button>
        </div>
      </div>
    </div>
  )
}
