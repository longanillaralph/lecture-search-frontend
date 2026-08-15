# Lecture Search — Frontend

This repository contains the React/Vite frontend for Lecture Search. It is a client only: transcript processing, chunking, embeddings, vector search, and answer generation remain in the separately deployed backend.

## User flow

1. Enter a supported YouTube lecture URL.
2. Select **Process lecture**.
3. The frontend sends `POST /lectures` with `{ "youtube_url": "..." }`.
4. The returned `lecture_id` is stored as the current lecture.
5. Ask one or more questions. Each question is sent to `POST /lectures/{lecture_id}/ask` with `{ "question": "..." }`.
6. Process another lecture to clear the previous lecture and its answer history.

The app only enables question submission when it has a valid current `lecture_id`, so questions cannot accidentally be sent to a previous lecture.

## Configuration

Set the public backend URL in the Vite environment:

```env
VITE_API_URL=https://your-deployed-backend.example.com
```

The value is read at build time. Do not put backend secrets or API keys in this variable. The production frontend must be rebuilt after changing it.

## Development

```bash
npm install
npm run dev
```

Run `npm run lint` and `npm run build` before deploying.

## Backend contract

The frontend expects these JSON responses:

```http
POST /lectures
Content-Type: application/json

{ "youtube_url": "https://www.youtube.com/watch?v=..." }
```

```json
{ "lecture_id": "lecture-123", "title": "Networks", "youtube_url": "...", "status": "ready" }
```

```http
POST /lectures/lecture-123/ask
Content-Type: application/json

{ "question": "What is TCP?" }
```

```json
{
  "answer": "...",
  "sources": [{ "start": 532, "end": 560, "text": "..." }]
}
```

The frontend also handles common error shapes such as `detail`, `error`, and `message`, and displays only user-facing messages.

## Current backend compatibility note

The original backend linked by this project currently exposes a single-lecture `GET /search` endpoint and does not yet expose the lecture-scoped endpoints above. The frontend is intentionally prepared for the requested multi-lecture API contract; the backend must implement those endpoints and allow the deployed frontend origin through CORS before this workflow can run end to end.
