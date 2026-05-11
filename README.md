# Anthropic Interview Prep

A small static **vanilla HTML / CSS / JavaScript** app that runs mock Anthropic-style interviews against the Anthropic API. The app generates 10 interview questions tailored to a job description and your CV, grades each answer (text, voice, or image), optionally asks one targeted follow-up, and finishes with a written evaluation plus study pointers.

Answers can be typed **or spoken** — the browser's built-in speech recognition transcribes your voice in real time into the answer field.

Everything lives in your browser. The Anthropic API key is stored in `localStorage` and used for direct browser calls to `api.anthropic.com`. No server runs anywhere.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Deploy to GitHub Pages

A workflow at `.github/workflows/deploy.yml` builds the app on push to `main` with the correct base path (`/<repo-name>/`) and publishes it to GitHub Pages. To enable:

1. Push the repo to GitHub.
2. In the repo settings, go to **Pages** → **Build and deployment** → **Source** = **GitHub Actions**.
3. Push to `main`.

## Flow

1. Setup: enter API key, paste JD, upload CV PDF (text is extracted client-side via `pdfjs-dist`).
2. Generate 10 questions, persisted to `localStorage` so you can resume after a refresh.
3. Answer each question with text and/or images (diagrams, screenshots). Tap **Start recording** to dictate your answer with the browser's speech recognition.
4. The model grades each answer; if it isn't convinced, you get one follow-up.
5. After the 10th question, the model returns a final evaluation and study pointers. The current run's question catalog is removed and a compact JSON summary is appended to history.

## Voice input

The microphone button uses the standard [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API) (`SpeechRecognition` / `webkitSpeechRecognition`). It works in Chrome, Edge, and Safari without any extra API key. Firefox does not currently ship this API; in that browser the button is disabled and you can fall back to typing.

The first time you click **Start recording**, the browser asks for microphone permission. Interim words are previewed in the textarea while you speak and committed when the recognizer detects a pause.

## Stack

- No framework — plain HTML / CSS / ES modules, rendered by a tiny DOM helper.
- [Vite](https://vitejs.dev/) is used only as a dev server / bundler (mainly to inline the `pdfjs-dist` worker).
- [`@anthropic-ai/sdk`](https://www.npmjs.com/package/@anthropic-ai/sdk) for the model calls.
- [`pdfjs-dist`](https://www.npmjs.com/package/pdfjs-dist) for client-side CV PDF text extraction.

## Storage layout

- `aip:apiKey`, `aip:model`, `aip:jd`, `aip:cv`, `aip:cvName`
- `aip:run` — the in-progress run (questions, answers, grades). Removed after archiving.
- `aip:history` — array of compact run summaries (JSON), kept across runs.

Everything can be wiped from the Setup screen.
