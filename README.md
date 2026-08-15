# Lecture Search — Frontend

A React interface for [Lecture Search](https://github.com/longanillaralph/Lecture-Search), a tool that transcribes lecture recordings and makes them semantically searchable. Ask a question about a lecture in plain language and jump straight to the timestamp where it was discussed.

This repo is the frontend only. It requires the [backend](https://github.com/longanillaralph/Lecture-Search) (FastAPI) running locally to actually return results — this app is a client, not a standalone tool.

## What it does

- A single search box — type a question about the lecture, press Search or Enter.
- Sends the question to the backend's `/search` endpoint over HTTP.
- Renders the top 3 matching moments as cards, each with a formatted timestamp (`mm:ss`) and the transcript text from that moment.
- Shows a clear error message if the backend is unreachable, instead of failing silently.

## How it talks to the backend

```
User types a question
        |
        v
  handleSearch() in App.jsx
        |
        v
  fetch("http://localhost:8000/search?q=...")
        |
        v
  FastAPI backend (separate repo, separate process)
        |
        v
  JSON response: { query, results: [{ start, end, text }] }
        |
        v
  results.map(...) renders result cards
```

The backend's CORS configuration explicitly allows requests from `http://localhost:5173` (this app's dev server port) — without that, the browser would block the request even though the code looks correct.

## Setup

Requires Node.js and the backend running separately (see the [backend README](https://github.com/longanillaralph/Lecture-Search) for its own setup).

```bash
npm install
npm run dev
```

Opens at `http://localhost:5173`.

**The backend must be running first** (`uvicorn api:app --reload` in the backend repo, on port 8000) — otherwise every search will show the "Could not reach the search server" error.

## Project structure

```
src/
  App.jsx     — the entire app: search state, fetch logic, results rendering
  App.css     — dark theme, styled input/button, result cards, error state
  main.jsx    — Vite/React entry point (unmodified from scaffold)
```

Everything meaningful lives in `App.jsx` and `App.css` — this is intentionally a single-component app, no routing or state management library, since the whole interface is one search box and a results list.

## Key implementation details

- **`useState`** for `query`, `results`, `loading`, and `error` — four pieces of state driving the whole UI. No global state management; a component this small doesn't need it.
- **`try / catch / finally`** around the fetch call — a non-OK HTTP response or a network failure both surface as a visible error message (`.error` class) rather than a silent no-op. `finally` guarantees the loading indicator always clears, success or failure.
- **`response.ok` check** — `fetch` only throws on genuine network failures (server unreachable), not on HTTP error status codes. An explicit `if (!response.ok) throw ...` catches cases like a malformed request the backend rejects.

## Current status

- [x] Search box wired to the FastAPI `/search` endpoint
- [x] Results rendered as styled cards with formatted timestamps
- [x] Dark theme styling
- [x] Error handling for backend-unreachable and non-OK responses, tested by stopping the backend mid-session
- [ ] Deploy (would need the hardcoded `localhost:8000` API URL replaced with an environment variable pointing at a deployed backend)
- [ ] Loading states beyond plain text (e.g. skeleton cards)

## Related

- [Backend repo](https://github.com/longanillaralph/Lecture-Search) — transcription, chunking, embedding, search, and the chunk-size evaluation this project is built around.