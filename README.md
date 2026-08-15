# Lecture Search — Frontend

This repository contains the React/Vite frontend for Lecture Search. It is a client only: transcript processing, chunking, embeddings, vector search, and answer generation remain in the separately deployed backend.

## User flow

1. Enter a supported YouTube lecture URL.
2. Select **Process lecture**.
3. The frontend sends `POST /lectures` with `{ "url": "..." }`.
4. The returned `lecture_id` is stored as the current lecture.
5. Ask one or more questions. Each question is sent to `POST /lectures/{lecture_id}/search` with `{ "q": "...", "generate_answer": true }`.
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

{ "url": "https://www.youtube.com/watch?v=..." }
```

```json
{ "lecture_id": "VIDEO_ID", "video_id": "VIDEO_ID", "title": "Networks", "source_url": "...", "status": "ready", "chunk_count": 42 }
```

```http
POST /lectures/lecture-123/search
Content-Type: application/json

{ "q": "What is TCP?", "generate_answer": true }
```

```json
{
  "query": "What is TCP?",
  "lecture_id": "VIDEO_ID",
  "answer": "...",
  "results": [{ "source_url": "...", "start": 532, "end": 560, "text": "..." }]
}
```

The frontend also handles common error shapes such as `detail`, `error`, and `message`, and displays only user-facing messages.

## Current backend compatibility note

The frontend is configured for the deployed backend-2 contract: `POST /lectures` and `POST /lectures/{lecture_id}/search`. The backend must allow the deployed frontend origin through CORS before this workflow can run end to end.
