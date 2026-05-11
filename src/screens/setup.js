import { storage } from '../lib/storage.js'
import { extractPdfText } from '../lib/pdf.js'
import { el } from '../lib/dom.js'

const MODELS = [
  { id: 'claude-opus-4-7', label: 'Opus 4.7 (most capable)' },
  { id: 'claude-sonnet-4-6', label: 'Sonnet 4.6 (balanced)' },
  { id: 'claude-haiku-4-5-20251001', label: 'Haiku 4.5 (fastest/cheapest)' },
]

export function renderSetup({ onReady }) {
  const local = {
    apiKey: storage.getApiKey() || '',
    model: storage.getModel() || 'claude-opus-4-7',
    jd: storage.getJD() || '',
    cv: storage.getCV() || '',
    cvName: storage.getCVName() || '',
  }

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

  const apiKeyInput = el('input', {
    type: 'password',
    placeholder: 'sk-ant-...',
    value: local.apiKey,
    autocomplete: 'off',
    oninput: (e) => { local.apiKey = e.target.value },
  })

  const modelSelect = el('select', {
    onchange: (e) => { local.model = e.target.value },
  }, ...MODELS.map((m) =>
    el('option', { value: m.id, selected: m.id === local.model }, m.label)
  ))

  const jdTextarea = el('textarea', {
    placeholder: 'Paste the JD body text...',
    rows: 8,
    oninput: (e) => { local.jd = e.target.value },
  })
  jdTextarea.value = local.jd

  const pdfStatus = el('div', { class: 'small muted', style: { marginTop: '6px' } })
  function updatePdfStatus(text, parsing = false) {
    pdfStatus.textContent = ''
    if (parsing) {
      pdfStatus.append(el('span', { class: 'spinner' }), text)
    } else if (text) {
      pdfStatus.textContent = text
    }
  }
  if (local.cv) {
    updatePdfStatus(`Loaded ${local.cvName || 'CV'} — ${local.cv.length.toLocaleString()} chars extracted.`)
  }

  const fileInput = el('input', {
    type: 'file',
    accept: 'application/pdf',
    onchange: async (e) => {
      const file = e.target.files?.[0]
      if (!file) return
      showError(null)
      updatePdfStatus('Extracting text…', true)
      try {
        const text = await extractPdfText(file)
        if (!text || text.length < 50) {
          throw new Error('Extracted very little text from this PDF. If it is a scanned image, the model cannot read it.')
        }
        local.cv = text
        local.cvName = file.name
        updatePdfStatus(`Loaded ${local.cvName} — ${local.cv.length.toLocaleString()} chars extracted.`)
      } catch (err) {
        updatePdfStatus('')
        showError(err.message || String(err))
      }
    },
  })

  const startBtn = el('button', {
    onClick: () => {
      if (!local.apiKey.trim()) return showError('API key is required.')
      if (!local.jd.trim()) return showError('Job description is required.')
      if (!local.cv.trim()) return showError('Please upload your CV PDF.')
      storage.setApiKey(local.apiKey.trim())
      storage.setModel(local.model)
      storage.setJD(local.jd.trim())
      storage.setCV(local.cv)
      storage.setCVName(local.cvName)
      onReady()
    },
  }, 'Generate questions')

  const resetBtn = el('button', {
    class: 'secondary',
    onClick: () => { storage.resetAll(); window.location.reload() },
  }, 'Reset all data')

  return el('div', {},
    el('div', { class: 'card' },
      el('h2', {}, 'Setup'),
      el('p', { class: 'muted small' },
        'Everything stays in your browser. Your API key is sent only to api.anthropic.com.'
      ),
      errorBox,
      el('div', { class: 'field' }, el('label', {}, 'Anthropic API key'), apiKeyInput),
      el('div', { class: 'field' }, el('label', {}, 'Model'), modelSelect),
      el('div', { class: 'field' }, el('label', {}, 'Job description'), jdTextarea),
      el('div', { class: 'field' },
        el('label', {}, 'CV (PDF)'),
        fileInput,
        pdfStatus,
      ),
      el('div', { class: 'row' }, startBtn, resetBtn),
    ),
  )
}
