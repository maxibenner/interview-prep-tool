# Anthropic Interview Prep

A static **vanilla HTML / CSS / JavaScript** app that runs mock Anthropic-style interviews against the Anthropic API. It generates 10 interview questions tailored to a job description and your CV, grades each answer (text, voice, or image), optionally asks one targeted follow-up, and finishes with a written evaluation plus study pointers.

Answers can be typed **or spoken** — the browser's built-in speech recognition transcribes your voice in real time into the answer field.

Everything lives in your browser. The Anthropic API key is stored in `localStorage` and used for direct browser calls to `api.anthropic.com`. No server, no build step.

## Run locally

Serve the project root with any static file server:

```bash
# Python
python3 -m http.server

# Node (npx)
npx serve .
```

Then open `http://localhost:8000` (or whichever port your server prints).

## Flow

1. **Setup** — enter API key, paste the job description, upload your CV as a PDF (text is extracted client-side via `pdfjs-dist`).
2. **Generate** — 10 questions are created and persisted to `localStorage` so you can resume after a refresh.
3. **Answer** — respond to each question with text and/or images (diagrams, screenshots). Tap **Start recording** to dictate your answer with the browser's speech recognition.
4. **Grade** — the model grades each answer; if it isn't convinced, you get one follow-up.
5. **Evaluate** — after the 10th question the model returns a final evaluation and study pointers. The run's questions are removed and a compact JSON summary is appended to history.

## Voice input

The microphone button uses the standard [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API) (`SpeechRecognition` / `webkitSpeechRecognition`). It works in Chrome, Edge, and Safari without any extra API key. Firefox does not currently ship this API; in that browser the button is disabled and you can fall back to typing.

## Stack

- No framework — plain HTML / CSS / ES modules.
- [`pdfjs-dist`](https://www.npmjs.com/package/pdfjs-dist) loaded from CDN for client-side CV PDF text extraction.
- Anthropic API called directly from the browser via `fetch`.

## Storage layout

- `aip:apiKey`, `aip:model`, `aip:jd`, `aip:cv`, `aip:cvName`
- `aip:run` — the in-progress run (questions, answers, grades). Removed after archiving.
- `aip:history` — array of compact run summaries (JSON), kept across runs.

Everything can be wiped from the Setup screen.
