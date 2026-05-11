import { storage } from '../lib/storage.js'
import { gradeAnswer } from '../lib/api.js'
import { fileToDataUrl } from '../lib/pdf.js'
import { el } from '../lib/dom.js'
import { createRecognizer, isSpeechRecognitionSupported } from '../lib/speech.js'

function scorePill(score, verdict) {
  if (score == null) return null
  const cls = score >= 7 ? 'good' : score >= 5 ? 'mid' : 'bad'
  return el('span', { class: `score-pill ${cls}` }, `${score}/10 · ${verdict}`)
}

export function renderInterview({ run, onUpdate, onFinish }) {
  const idx = run.currentIndex
  const q = run.questions[idx]
  const lastTurn = q.turns[q.turns.length - 1]
  const inFollowUp = q.turns.length > 1
  const currentQuestionText = inFollowUp
    ? q.turns[q.turns.length - 1].question
    : q.question

  const showingGrade = lastTurn?.grade != null
  const followUpAvailable = showingGrade && lastTurn.grade.followUpQuestion && !inFollowUp

  // Local state for the answer-entry view.
  let answerText = ''
  let interimText = ''
  let answerImages = []
  let grading = false
  let recognizing = false
  let recognizer = null

  const root = el('div', {})

  // Progress dots.
  const progress = el('div', { class: 'progress' })
  run.questions.forEach((_, i) => {
    const cls = i < idx ? 'dot done' : i === idx ? 'dot current' : 'dot'
    progress.append(el('div', { class: cls }))
  })
  root.append(progress)

  // Question card.
  const headerRow = el('div', { class: 'spread', style: { marginBottom: '8px' } },
    el('span', { class: 'muted small' },
      `Question ${idx + 1} of ${run.questions.length} · ${q.topic}`),
  )
  if (inFollowUp) headerRow.append(el('span', { class: 'score-pill mid' }, 'Follow-up'))
  root.append(el('div', { class: 'card' },
    headerRow,
    el('h3', { style: { marginBottom: 0 } }, currentQuestionText),
  ))

  if (!showingGrade) {
    root.append(buildAnswerCard())
  } else {
    root.append(buildGradeCard())
  }

  function buildAnswerCard() {
    const errorBox = el('div', { class: 'error hidden' })
    function showError(msg) {
      if (msg) {
        errorBox.textContent = msg
        errorBox.classList.remove('hidden')
      } else {
        errorBox.textContent = ''
        errorBox.classList.add('hidden')
      }
    }

    const textarea = el('textarea', {
      placeholder: 'Type your answer, or tap "Start recording" to dictate it. You may also attach diagrams or screenshots below.',
      rows: 8,
      oninput: (e) => { answerText = e.target.value },
    })

    function refreshTextarea() {
      const combined = interimText
        ? `${answerText}${answerText && !answerText.endsWith(' ') ? ' ' : ''}${interimText}`
        : answerText
      // Only overwrite when needed so the cursor doesn't jump while user types.
      if (textarea.value !== combined) textarea.value = combined
    }
    refreshTextarea()

    const recordingStatus = el('span', { class: 'small muted' })
    const recordButton = el('button', {
      type: 'button',
      class: 'secondary mic-button',
      onClick: () => toggleRecording(),
    })

    function setRecordingUi() {
      recordButton.textContent = ''
      if (recognizing) {
        recordButton.classList.add('recording')
        recordButton.append(el('span', { class: 'mic-dot' }), 'Stop recording')
        recordingStatus.textContent = 'Listening… speak your answer.'
      } else {
        recordButton.classList.remove('recording')
        recordButton.append('Start recording')
        recordingStatus.textContent = ''
      }
    }

    function toggleRecording() {
      if (!isSpeechRecognitionSupported()) {
        showError('Speech recognition is not supported in this browser. Try Chrome, Edge, or Safari.')
        return
      }
      if (recognizing) {
        recognizer?.stop()
        return
      }
      try {
        recognizer = createRecognizer({
          onInterim: (text) => {
            interimText = text
            refreshTextarea()
          },
          onFinal: (text) => {
            if (!text) return
            answerText = answerText
              ? `${answerText}${answerText.endsWith(' ') ? '' : ' '}${text}`
              : text
            interimText = ''
            refreshTextarea()
          },
          onError: (err) => {
            recognizing = false
            setRecordingUi()
            showError(`Microphone error: ${err}`)
          },
          onEnd: () => {
            recognizing = false
            interimText = ''
            refreshTextarea()
            setRecordingUi()
          },
        })
        recognizer.start()
        recognizing = true
        showError(null)
        setRecordingUi()
      } catch (err) {
        showError(err.message || String(err))
      }
    }

    const clearVoiceBtn = el('button', {
      type: 'button',
      class: 'secondary small-btn',
      onClick: () => {
        answerText = ''
        interimText = ''
        textarea.value = ''
      },
    }, 'Clear')

    const voiceRow = el('div', { class: 'row voice-row' }, recordButton, clearVoiceBtn, recordingStatus)
    if (!isSpeechRecognitionSupported()) {
      voiceRow.append(el('span', { class: 'small muted' },
        'Voice input not supported in this browser. You can still type.'))
      recordButton.disabled = true
    }
    setRecordingUi()

    const thumbsRow = el('div', { class: 'thumbs' })
    function refreshThumbs() {
      thumbsRow.textContent = ''
      answerImages.forEach((url, i) => {
        const removeBtn = el('button', {
          'aria-label': 'remove',
          onClick: () => {
            answerImages = answerImages.filter((_, j) => j !== i)
            refreshThumbs()
          },
        }, '×')
        thumbsRow.append(
          el('div', { class: 'thumb-wrap' },
            el('img', { class: 'thumb', src: url, alt: `attachment ${i + 1}` }),
            removeBtn,
          )
        )
      })
    }

    const imageInput = el('input', {
      type: 'file',
      accept: 'image/*',
      multiple: true,
      onchange: async (e) => {
        const files = Array.from(e.target.files || [])
        const urls = await Promise.all(files.map(fileToDataUrl))
        answerImages = [...answerImages, ...urls]
        e.target.value = ''
        refreshThumbs()
      },
    })

    const submitBtn = el('button', {
      onClick: async () => {
        if (!answerText.trim() && answerImages.length === 0) {
          showError('Add a text answer or at least one image.')
          return
        }
        showError(null)
        grading = true
        submitBtn.disabled = true
        submitBtn.textContent = ''
        submitBtn.append(el('span', { class: 'spinner' }), 'Grading…')
        // Stop recording if still active.
        if (recognizing) recognizer?.stop()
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
        } catch (err) {
          grading = false
          submitBtn.disabled = false
          submitBtn.textContent = 'Submit answer'
          showError(err.message || String(err))
        }
      },
    }, 'Submit answer')

    return el('div', { class: 'card' },
      errorBox,
      el('div', { class: 'field' },
        el('label', {}, 'Your answer'),
        textarea,
        voiceRow,
      ),
      el('div', { class: 'field' },
        el('label', {}, 'Attach images (optional — diagrams, screenshots)'),
        imageInput,
        thumbsRow,
      ),
      el('div', { class: 'row' }, submitBtn),
    )
  }

  function buildGradeCard() {
    const card = el('div', { class: 'card' },
      el('div', { class: 'spread' },
        el('strong', {}, 'Grade'),
        scorePill(lastTurn.grade.score, lastTurn.grade.verdict),
      ),
      el('div', { class: 'feedback' }, lastTurn.grade.feedback),
    )

    if (followUpAvailable) {
      card.append(
        el('div', { class: 'field', style: { marginTop: '16px' } },
          el('label', {}, 'Suggested follow-up'),
          el('div', {}, lastTurn.grade.followUpQuestion),
        ),
        el('div', { class: 'row' },
          el('button', {
            onClick: () => {
              const updated = structuredClone(run)
              updated.questions[idx].turns.push({
                question: lastTurn.grade.followUpQuestion,
                answerText: '',
                answerImages: [],
                grade: null,
              })
              onUpdate(updated)
            },
          }, 'Answer follow-up'),
          el('button', { class: 'secondary', onClick: () => nextQuestion() }, 'Skip to next question'),
        ),
      )
    } else {
      card.append(
        el('div', { class: 'row', style: { marginTop: '12px' } },
          el('button', { onClick: () => nextQuestion() },
            idx + 1 >= run.questions.length ? 'Finish & evaluate' : 'Next question'),
        ),
      )
    }
    return card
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

  return root
}
