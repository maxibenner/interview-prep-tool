import { useState } from 'react'
import { storage } from '../lib/storage.js'
import { gradeAnswer } from '../lib/api.js'
import { fileToDataUrl } from '../lib/pdf.js'

function ScorePill({ score, verdict }) {
  if (score == null) return null
  const cls = score >= 7 ? 'good' : score >= 5 ? 'mid' : 'bad'
  return <span className={`score-pill ${cls}`}>{score}/10 · {verdict}</span>
}

export default function Interview({ run, onUpdate, onFinish }) {
  const [answerText, setAnswerText] = useState('')
  const [answerImages, setAnswerImages] = useState([])
  const [grading, setGrading] = useState(false)
  const [error, setError] = useState(null)

  const idx = run.currentIndex
  const q = run.questions[idx]
  const lastTurn = q.turns[q.turns.length - 1]
  const inFollowUp = q.turns.length > 1
  const currentQuestionText = inFollowUp
    ? q.turns[q.turns.length - 1].question
    : q.question

  // If the last turn already has a grade, show it (post-grade view).
  const showingGrade = lastTurn?.grade != null
  const followUpAvailable = showingGrade && lastTurn.grade.followUpQuestion && !inFollowUp

  async function addImages(e) {
    const files = Array.from(e.target.files || [])
    const urls = await Promise.all(files.map(fileToDataUrl))
    setAnswerImages((prev) => [...prev, ...urls])
    e.target.value = ''
  }

  function removeImage(i) {
    setAnswerImages((prev) => prev.filter((_, j) => j !== i))
  }

  async function submit() {
    if (!answerText.trim() && answerImages.length === 0) {
      setError('Add a text answer or at least one image.')
      return
    }
    setError(null)
    setGrading(true)
    try {
      const apiKey = storage.getApiKey()
      const model = storage.getModel()
      const jd = storage.getJD()
      const cv = storage.getCV()
      const priorTurns = q.turns.slice(0, q.turns.length - 1)
      const grade = await gradeAnswer({
        apiKey, model, jd, cv,
        question: currentQuestionText,
        answerText, answerImages,
        priorTurns,
      })
      const updated = structuredClone(run)
      const targetTurn = updated.questions[idx].turns[updated.questions[idx].turns.length - 1]
      targetTurn.answerText = answerText
      targetTurn.answerImages = answerImages
      targetTurn.grade = grade
      onUpdate(updated)
      setAnswerText('')
      setAnswerImages([])
    } catch (err) {
      setError(err.message || String(err))
    } finally {
      setGrading(false)
    }
  }

  function acceptFollowUp() {
    const updated = structuredClone(run)
    updated.questions[idx].turns.push({
      question: lastTurn.grade.followUpQuestion,
      answerText: '',
      answerImages: [],
      grade: null,
    })
    onUpdate(updated)
  }

  function nextQuestion() {
    const updated = structuredClone(run)
    if (idx + 1 >= updated.questions.length) {
      updated.status = 'evaluating'
      onUpdate(updated)
      onFinish()
    } else {
      updated.currentIndex = idx + 1
      onUpdate(updated)
    }
  }

  return (
    <div>
      <div className="progress">
        {run.questions.map((_, i) => (
          <div
            key={i}
            className={`dot ${i < idx ? 'done' : i === idx ? 'current' : ''}`}
          />
        ))}
      </div>

      <div className="card">
        <div className="spread" style={{ marginBottom: 8 }}>
          <span className="muted small">Question {idx + 1} of {run.questions.length} · {q.topic}</span>
          {inFollowUp && <span className="score-pill mid">Follow-up</span>}
        </div>
        <h3 style={{ marginBottom: 0 }}>{currentQuestionText}</h3>
      </div>

      {!showingGrade && (
        <div className="card">
          {error && <div className="error">{error}</div>}
          <div className="field">
            <label>Your answer</label>
            <textarea
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="Type your answer. You may also attach diagrams or screenshots below."
              rows={8}
              disabled={grading}
            />
          </div>
          <div className="field">
            <label>Attach images (optional — diagrams, screenshots)</label>
            <input type="file" accept="image/*" multiple onChange={addImages} disabled={grading} />
            {answerImages.length > 0 && (
              <div className="thumbs">
                {answerImages.map((url, i) => (
                  <div key={i} className="thumb-wrap">
                    <img className="thumb" src={url} alt={`attachment ${i + 1}`} />
                    <button onClick={() => removeImage(i)} aria-label="remove">×</button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="row">
            <button onClick={submit} disabled={grading}>
              {grading ? <><span className="spinner" />Grading…</> : 'Submit answer'}
            </button>
          </div>
        </div>
      )}

      {showingGrade && (
        <div className="card">
          <div className="spread">
            <strong>Grade</strong>
            <ScorePill score={lastTurn.grade.score} verdict={lastTurn.grade.verdict} />
          </div>
          <div className="feedback">{lastTurn.grade.feedback}</div>
          {followUpAvailable && (
            <>
              <div className="field" style={{ marginTop: 16 }}>
                <label>Suggested follow-up</label>
                <div>{lastTurn.grade.followUpQuestion}</div>
              </div>
              <div className="row">
                <button onClick={acceptFollowUp}>Answer follow-up</button>
                <button className="secondary" onClick={nextQuestion}>Skip to next question</button>
              </div>
            </>
          )}
          {!followUpAvailable && (
            <div className="row" style={{ marginTop: 12 }}>
              <button onClick={nextQuestion}>
                {idx + 1 >= run.questions.length ? 'Finish & evaluate' : 'Next question'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
