# Lecture Search — Frontend

Modern React/Vite interface for processing YouTube lectures, searching their transcripts, and asking grounded questions with timestamped sources.

The frontend is client-only. Captions, embeddings, ChromaDB, semantic search, and LLM calls run in the separately deployed backend.

## User experience

1. Enter a YouTube video, Shorts, live, or short URL.
2. Select **Process lecture**.
3. The frontend starts asynchronous processing and polls the backend while the transcript is indexed.
4. When ready, the app opens a dedicated lecture workspace.
5. Ask questions and open source links at exact transcript timestamps.
6. Select **Process another** to return to the landing page.

The interface uses a warm white-and-beige visual system with responsive desktop and mobile layouts.

## Configuration

Create a local `.env` file or configure the variable in Vercel:

```env
VITE_API_URL=https://your-deployed-backend.example.com
```

Use only the backend’s public origin. Do not include `/docs`, `/healthz`, or `/lectures`, and do not add quotes.

The value is embedded at build time, so changing it requires a new Vercel deployment.

## Local development

```bash
npm install
npm run dev
```

The Vite development server normally runs at `http://localhost:5173`.

Before deploying:

```bash
npm run build
```

## Deployment on Vercel

1. Import this GitHub repository into Vercel.
2. Use the Vite framework preset.
3. Add `VITE_API_URL` with the deployed backend URL.
4. Deploy or redeploy after changing the variable.

The backend must allow the Vercel origin through its `CORS_ORIGINS` variable.

## Backend contract

Start processing:

```http
POST /lectures
Content-Type: application/json
```

```json
{ "url": "https://www.youtube.com/watch?v=VIDEO_ID" }
```

The response includes `lecture_id`, `status`, and source metadata. While `status` is `processing`, the frontend polls:

```http
GET /lectures/VIDEO_ID
```

Search a ready lecture:

```http
POST /lectures/VIDEO_ID/search
Content-Type: application/json
```

```json
{ "q": "What is this lecture about?", "generate_answer": true }
```

The response contains an answer and timestamped `results`. The frontend converts source timestamps into links that open YouTube at the relevant moment.

## Project structure

```text
src/
  api.js       Backend requests, timeouts, retries, and error handling
  App.jsx      Processing flow, workspace, questions, and answers
  App.css      Warm light theme and responsive layout
```

## Security

The frontend must never contain Supadata, NVIDIA, OpenAI, or other provider keys. Those credentials belong only in the backend hosting environment.
