import { storage } from '../lib/storage.js'
import { finalEvaluation } from '../lib/api.js'
import { el, mount } from '../lib/dom.js'

function scorePill(score) {
  const cls = score >= 7 ? 'good' : score >= 5 ? 'mid' : 'bad'
  return el('span', { class: `score-pill ${cls}` }, `${score}/10`)
}

export function renderFinal({ run, onDone }) {
  const root = el('div', {})

  function renderLoading() {
    mount(root, el('div', { class: 'card' },
      el('h2', {}, 'Evaluating…'),
      el('div', { class: 'muted small' },
        el('span', { class: 'spinner' }),
        'Asking the model for the final write-up.',
      ),
    ))
  }

  function renderError(message) {
    mount(root, el('div', { class: 'card' },
      el('div', { class: 'error' }, message),
      el('button', { onClick: () => window.location.reload() }, 'Retry'),
    ))
  }

  function archive(evaluation) {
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

  function renderResult(evaluation) {
    const children = []
    children.push(el('div', { class: 'card' },
      el('div', { class: 'spread' },
        el('h2', { style: { margin: 0 } }, 'Final evaluation'),
        scorePill(evaluation.overallScore),
      ),
      el('p', { style: { marginTop: '12px' } },
        el('strong', {}, evaluation.headline || '')),
      el('p', { class: 'muted small' }, `Recommendation: ${evaluation.recommendation || ''}`),
    ))

    if (evaluation.strengths?.length > 0) {
      children.push(el('div', { class: 'card' },
        el('h3', {}, 'Strengths'),
        el('ul', {}, ...evaluation.strengths.map((s) => el('li', {}, s))),
      ))
    }
    if (evaluation.weaknesses?.length > 0) {
      children.push(el('div', { class: 'card' },
        el('h3', {}, 'Weaknesses'),
        el('ul', {}, ...evaluation.weaknesses.map((s) => el('li', {}, s))),
      ))
    }
    if (evaluation.studyPointers?.length > 0) {
      const card = el('div', { class: 'card' }, el('h3', {}, 'What to study next'))
      evaluation.studyPointers.forEach((p) => {
        const block = el('div', { style: { marginBottom: '12px' } },
          el('div', {},
            el('strong', {}, p.topic || ''),
            ' — ',
            el('span', { class: 'muted small' }, p.why || ''),
          ),
        )
        if (p.resources?.length > 0) {
          block.append(el('ul', { style: { marginTop: '4px' } },
            ...p.resources.map((r) => el('li', { class: 'small' }, r))))
        }
        card.append(block)
      })
      children.push(card)
    }

    children.push(el('div', { class: 'card' },
      el('p', { class: 'small muted' },
        "Archiving will save a summary to history and clear the current run's questions and answers from local storage."),
      el('div', { class: 'row' },
        el('button', { onClick: () => archive(evaluation) }, 'Archive run & start fresh'),
      ),
    ))

    mount(root, ...children)
  }

  if (run.evaluation) {
    renderResult(run.evaluation)
  } else {
    renderLoading()
    ;(async () => {
      try {
        const apiKey = storage.getApiKey()
        const model = storage.getModel()
        const jd = storage.getJD()
        const cv = storage.getCV()
        const result = await finalEvaluation({ apiKey, model, jd, cv, run })
        const updated = structuredClone(run)
        updated.evaluation = result
        updated.status = 'done'
        storage.setRun(updated)
        renderResult(result)
      } catch (err) {
        renderError(err.message || String(err))
      }
    })()
  }

  return root
}
