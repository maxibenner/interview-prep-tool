// Thin wrapper around the browser's Web Speech API (SpeechRecognition).
// Returns a controller object with start/stop methods and callbacks.

export function isSpeechRecognitionSupported() {
  return typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition)
}

export function createRecognizer({ onInterim, onFinal, onError, onEnd, lang = 'en-US' } = {}) {
  const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!Ctor) {
    throw new Error('Speech recognition is not supported in this browser. Try Chrome, Edge, or Safari.')
  }
  const recognition = new Ctor()
  recognition.continuous = true
  recognition.interimResults = true
  recognition.lang = lang

  let manuallyStopped = false

  recognition.addEventListener('result', (event) => {
    let interim = ''
    let finalText = ''
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i]
      const transcript = result[0]?.transcript || ''
      if (result.isFinal) finalText += transcript
      else interim += transcript
    }
    if (finalText && onFinal) onFinal(finalText.trim())
    if (interim && onInterim) onInterim(interim.trim())
  })

  recognition.addEventListener('error', (event) => {
    if (onError) onError(event.error || 'speech-recognition-error')
  })

  recognition.addEventListener('end', () => {
    // Chrome sometimes ends the session after a pause; restart unless manually stopped.
    if (!manuallyStopped) {
      try {
        recognition.start()
        return
      } catch {
        // fall through to onEnd
      }
    }
    if (onEnd) onEnd()
  })

  return {
    start() {
      manuallyStopped = false
      try {
        recognition.start()
      } catch (err) {
        if (onError) onError(err?.message || String(err))
      }
    },
    stop() {
      manuallyStopped = true
      try {
        recognition.stop()
      } catch {
        // ignore
      }
    },
  }
}
