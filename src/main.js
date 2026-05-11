import './styles.css'
import { storage } from './lib/storage.js'
import { generateQuestions } from './lib/api.js'
import { el, mount } from './lib/dom.js'
import { renderSetup } from './screens/setup.js'
import { renderInterview } from './screens/interview.js'
import { renderFinal } from './screens/final.js'
import { renderHistory } from './screens/history.js'

const QUESTION_COUNT = 10

const state = {
  run: storage.getRun(),
  view: null,
  generating: false,
  error: null,
}

function initialView() {
  const r = state.run
  if (!r) return storage.getApiKey() && storage.getCV() && storage.getJD() ? 'ready' : 'setup'
  if (r.status === 'done' || r.status === 'evaluating') return 'final'
  return 'interview'
}

function setRun(run) {
  state.run = run
  if (run) storage.setRun(run)
}

function setView(view) {
  state.view = view
  state.error = null
  render()
}

function showError(message) {
  state.error = message
  renderError()
}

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

async function startRun(button) {
  state.error = null
  state.generating = true
  if (button) {
    button.disabled = true
    button.innerHTML = '<span class="spinner"></span>Generating questions…'
  }
  renderError()
  try {
    const apiKey = storage.getApiKey()
    const model = storage.getModel()
    const jd = storage.getJD()
    const cv = storage.getCV()
    const questions = await generateQuestions({ apiKey, model, jd, cv, count: QUESTION_COUNT })
    const fresh = newRunFromQuestions(questions, model, jd)
    setRun(fresh)
    setView('interview')
  } catch (err) {
    state.generating = false
    showError(err.message || String(err))
    if (button) {
      button.disabled = false
      button.textContent = `Start ${QUESTION_COUNT}-question run`
    }
  }
}

function renderError() {
  const banner = document.getElementById('error-banner')
  if (!banner) return
  if (state.error) {
    banner.textContent = state.error
    banner.classList.remove('hidden')
  } else {
    banner.textContent = ''
    banner.classList.add('hidden')
  }
}

function renderNav() {
  const nav = document.getElementById('nav-actions')
  mount(nav)
  if (state.view !== 'history') {
    nav.append(el('button', {
      class: 'secondary',
      onClick: () => setView('history'),
    }, 'History'))
  }
  if (state.view === 'interview' || state.view === 'final' || state.view === 'ready') {
    nav.append(el('button', {
      class: 'secondary',
      onClick: () => {
        if (state.run && !confirm('Discard the current run and edit setup?')) return
        if (state.run) { storage.clearRun(); state.run = null }
        setView('setup')
      },
    }, 'Setup'))
  }
}

function renderReady() {
  const card = el('div', { class: 'card' },
    el('h2', {}, 'Ready'),
    el('p', { class: 'muted small' },
      `JD (${storage.getJD().length.toLocaleString()} chars) and CV (${storage.getCV().length.toLocaleString()} chars) loaded. Model: ${storage.getModel()}.`
    ),
  )
  const startBtn = el('button', {}, `Start ${QUESTION_COUNT}-question run`)
  startBtn.addEventListener('click', () => startRun(startBtn))
  card.append(el('div', { class: 'row' },
    startBtn,
    el('button', { class: 'secondary', onClick: () => setView('setup') }, 'Edit setup'),
  ))
  return card
}

function render() {
  renderNav()
  renderError()
  const root = document.getElementById('view')
  mount(root)

  switch (state.view) {
    case 'setup':
      root.append(renderSetup({ onReady: () => setView('ready') }))
      break
    case 'ready':
      root.append(renderReady())
      break
    case 'interview':
      if (state.run) {
        root.append(renderInterview({
          run: state.run,
          onUpdate: (r) => { setRun(r) },
          onFinish: () => setView('final'),
        }))
      } else {
        setView('setup')
      }
      break
    case 'final':
      if (state.run) {
        root.append(renderFinal({
          run: state.run,
          onDone: () => { setRun(null); setView('ready') },
        }))
      } else {
        setView('ready')
      }
      break
    case 'history':
      root.append(renderHistory({
        onBack: () => {
          if (state.run) {
            setView(state.run.status === 'done' || state.run.status === 'evaluating' ? 'final' : 'interview')
          } else {
            setView(storage.getApiKey() ? 'ready' : 'setup')
          }
        },
      }))
      break
  }
}

state.view = initialView()
render()
