# Anthropic Interview Prep

A small static React app that runs mock Anthropic-style interviews against the Anthropic API. The app generates 10 interview questions tailored to a job description and your CV, grades each answer (text or image), optionally asks one targeted follow-up, and finishes with a written evaluation plus study pointers.

Everything lives in your browser. The Anthropic API key is stored in `localStorage` and used for direct browser calls to `api.anthropic.com`.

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
3. Answer each question with text and/or images (diagrams, screenshots).
4. The model grades each answer; if it isn't convinced, you get one follow-up.
5. After the 10th question, the model returns a final evaluation and study pointers. The current run's question catalog is removed and a compact JSON summary is appended to history.

## Storage layout

- `aip:apiKey`, `aip:model`, `aip:jd`, `aip:cv`, `aip:cvName`
- `aip:run` — the in-progress run (questions, answers, grades). Removed after archiving.
- `aip:history` — array of compact run summaries (JSON), kept across runs.

Everything can be wiped from the Setup screen.
