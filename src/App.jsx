import { useState } from 'react'
import { askLecture, createLecture, getLecture } from './api.js'
import './App.css'

const READY_STATUSES = new Set(['ready', 'already_indexed', 'complete', 'completed', 'success'])
const WAITING_STATUSES = new Set(['processing', 'pending', 'queued', 'in_progress', 'indexing'])
const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
  'youtu.be',
  'www.youtu.be',
])
const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/

function isYouTubeUrl(value) {
  try {
    const url = new URL(value)
    const hostname = url.hostname.toLowerCase().replace(/\.$/, '')
    if (!YOUTUBE_HOSTS.has(hostname) || !['http:', 'https:'].includes(url.protocol)) return false

    const pathParts = url.pathname.split('/').filter(Boolean)
    let videoId = null
    if (hostname === 'youtu.be' || hostname === 'www.youtu.be') {
      videoId = pathParts[0]
    } else if (pathParts[0] === 'watch') {
      videoId = url.searchParams.get('v')
    } else if (['shorts', 'live', 'embed', 'v'].includes(pathParts[0])) {
      videoId = pathParts[1]
    } else {
      videoId = url.searchParams.get('v')
    }

    return Boolean(videoId && VIDEO_ID_PATTERN.test(videoId))
  } catch {
    return false
  }
}

function normalizeLecture(payload, youtubeUrl) {
  const lecture = payload?.lecture || payload?.data || payload || {}
  const lectureId = lecture.lecture_id ?? lecture.lectureId ?? lecture.id

  if (lectureId === undefined || lectureId === null || String(lectureId).trim() === '') {
    throw new Error('The backend returned an unexpected lecture response.')
  }

  return {
    lecture_id: String(lectureId),
    title: lecture.title || lecture.name || null,
    youtube_url: lecture.source_url || lecture.youtube_url || lecture.youtubeUrl || youtubeUrl,
    status: lecture.status || 'ready',
  }
}

function normalizeSources(sources) {
  if (!sources) return []
  return Array.isArray(sources) ? sources : [sources]
}

function normalizeAnswer(payload) {
  const answerData = payload?.answer ? payload : payload?.data || payload || {}
  const answer = answerData.answer ?? answerData.response

  if (typeof answer !== 'string' || !answer.trim()) {
    throw new Error('The backend returned an unexpected answer response.')
  }

  return {
    answer,
    sources: normalizeSources(
      answerData.sources ?? answerData.references ?? answerData.context ?? answerData.results,
    ),
  }
}

function isLectureReady(lecture) {
  if (!lecture?.lecture_id) return false
  const status = String(lecture.status || '').toLowerCase()
  if (WAITING_STATUSES.has(status)) return false
  return !status || READY_STATUSES.has(status)
}

function formatTime(value) {
  if (typeof value === 'string' && value.trim() && !Number.isNaN(Number(value))) {
    value = Number(value)
  }

  if (typeof value !== 'number' || !Number.isFinite(value)) return null

  const totalSeconds = Math.max(0, Math.floor(value))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  if (hours > 0) return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

function sourceDetails(source) {
  if (typeof source === 'string') return { timestamp: null, text: source, url: null, title: null }

  const details = source?.metadata || source || {}
  const start = formatTime(details.start ?? details.start_time ?? details.timestamp)
  const end = formatTime(details.end ?? details.end_time)
  const timestamp = start && end ? `${start}–${end}` : start || details.timestamp || null
  const sourceUrl = details.url || details.youtube_url || details.source_url || null
  let url = sourceUrl

  const startSeconds = Number(details.start ?? details.start_time)
  if (sourceUrl && Number.isFinite(startSeconds) && startSeconds >= 0) {
    try {
      const parsedUrl = new URL(sourceUrl)
      parsedUrl.searchParams.set('t', `${Math.floor(startSeconds)}s`)
      url = parsedUrl.toString()
    } catch {
      url = sourceUrl
    }
  }

  return {
    timestamp,
    text: details.text || details.content || details.excerpt || details.description || null,
    title: details.title || details.name || null,
    url,
  }
}

function Spinner() {
  return <span className="spinner" aria-hidden="true" />
}

function SourceList({ sources }) {
  if (!sources.length) return null

  return (
    <div className="sources">
      <h4>Sources</h4>
      <div className="source-list">
        {sources.map((source, index) => {
          const details = sourceDetails(source)
          return (
            <article className="source" key={`${details.timestamp || 'source'}-${index}`}>
              <div className="source-heading">
                {details.timestamp && <span className="timestamp">{details.timestamp}</span>}
                {details.title && <span className="source-title">{details.title}</span>}
                {details.url && (
                  <a href={details.url} target="_blank" rel="noreferrer">
                    Open source
                  </a>
                )}
              </div>
              {details.text && <p>{details.text}</p>}
            </article>
          )
        })}
      </div>
    </div>
  )
}

function App() {
  const [youtubeUrl, setYoutubeUrl] = useState('')
  const [currentLecture, setCurrentLecture] = useState(null)
  const [processing, setProcessing] = useState(false)
  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const [answers, setAnswers] = useState([])
  const [error, setError] = useState(null)

  const lectureReady = isLectureReady(currentLecture)

  async function handleProcessLecture(event) {
    event.preventDefault()
    if (processing) return

    const url = youtubeUrl.trim()
    if (!url) {
      setError('Enter a YouTube lecture URL to get started.')
      return
    }

    if (!isYouTubeUrl(url)) {
      setError('Enter a valid YouTube URL, such as https://www.youtube.com/watch?v=...')
      return
    }

    setProcessing(true)
    setError(null)
    setCurrentLecture(null)
    setAnswers([])
    setQuestion('')

    try {
      const payload = await createLecture(url)
      let lecture = normalizeLecture(payload, url)
      if (WAITING_STATUSES.has(lecture.status)) {
        for (let attempt = 0; attempt < 180; attempt += 1) {
          await new Promise((resolve) => window.setTimeout(resolve, 3000))
          const statusPayload = await getLecture(lecture.lecture_id)
          lecture = normalizeLecture(statusPayload, url)
          if (!WAITING_STATUSES.has(lecture.status)) break
        }
      }
      if (!isLectureReady(lecture)) {
        throw new Error('Lecture processing did not finish. Please try again.')
      }
      setCurrentLecture(lecture)
    } catch (requestError) {
      setError(requestError.message || 'The lecture could not be processed. Please try again.')
    } finally {
      setProcessing(false)
    }
  }

  async function handleAsk(event) {
    event.preventDefault()
    if (asking) return

    const lectureId = currentLecture?.lecture_id
    const submittedQuestion = question.trim()

    if (!lectureReady || !lectureId) {
      setError('Process a lecture before asking a question.')
      return
    }

    if (!submittedQuestion) {
      setError('Enter a question about this lecture.')
      return
    }

    setAsking(true)
    setError(null)

    try {
      const payload = await askLecture(lectureId, submittedQuestion)
      const result = normalizeAnswer(payload)
      setAnswers((previousAnswers) => [
        ...previousAnswers,
        { question: submittedQuestion, ...result },
      ])
      setQuestion('')
    } catch (requestError) {
      setError(requestError.message || 'The question could not be answered. Please try again.')
    } finally {
      setAsking(false)
    }
  }

  function handleNewLecture() {
    if (processing || asking) return
    setYoutubeUrl('')
    setCurrentLecture(null)
    setQuestion('')
    setAnswers([])
    setError(null)
  }

  return (
    <main className="app-shell">
      <div className="ambient-glow ambient-glow-left" />
      <div className="ambient-glow ambient-glow-right" />

      <div className="app-content">
        {!lectureReady && (
          <header className="hero">
            <div className="brand-mark" aria-hidden="true">⌁</div>
            <p className="eyebrow">Lecture Search</p>
            <h1>Ask better questions about any lecture.</h1>
            <p className="hero-copy">
              Add a YouTube lecture, let it become searchable, and jump to the moments that matter.
            </p>
          </header>
        )}

        {!lectureReady && <section className="panel process-panel">
          <div className="panel-heading">
            <div>
              <p className="section-kicker">Start here</p>
              <h2>Process a lecture</h2>
            </div>
            {currentLecture && !processing && (
              <button className="text-button" type="button" onClick={handleNewLecture} disabled={asking}>
                Process another
              </button>
            )}
          </div>

          <form className="lecture-form" onSubmit={handleProcessLecture}>
            <label htmlFor="youtube-url">YouTube lecture URL</label>
            <div className="input-action-row">
              <input
                id="youtube-url"
                type="text"
                value={youtubeUrl}
                onChange={(event) => {
                  setYoutubeUrl(event.target.value)
                  if (error) setError(null)
                }}
                placeholder="https://www.youtube.com/watch?v=..."
                disabled={processing}
                autoComplete="url"
              />
              <button className="primary-button" type="submit" disabled={processing}>
                {processing ? (
                  <>
                    <Spinner />
                    Processing
                  </>
                ) : (
                  'Process lecture'
                )}
              </button>
            </div>
            <p className="helper-text">You can use a standard video, short link, Shorts, or live lecture URL.</p>
          </form>
        </section>}

        {error && (
          <div className="error-banner" role="alert">
            <span className="error-icon" aria-hidden="true">!</span>
            <p>{error}</p>
          </div>
        )}

        {processing && (
          <section className="panel processing-panel" aria-live="polite">
            <div className="processing-icon"><Spinner /></div>
            <div>
              <p className="section-kicker">Working on it</p>
              <h2>Processing lecture…</h2>
              <p className="muted-copy">The backend is preparing this lecture for semantic search. This can take a little while.</p>
            </div>
          </section>
        )}

        {lectureReady && !processing && (
          <header className="workspace-header">
            <div>
              <p className="eyebrow">Lecture workspace</p>
              <h1>Explore your lecture.</h1>
              <p className="hero-copy">Search the transcript and jump to the moments that matter.</p>
            </div>
            <button className="text-button" type="button" onClick={handleNewLecture} disabled={asking}>
              Process another
            </button>
          </header>
        )}

        {currentLecture && !processing && (
          <section className="panel lecture-panel" aria-live="polite">
            <div className="lecture-status-row">
              <span className={`status-pill ${lectureReady ? 'status-ready' : 'status-waiting'}`}>
                <span className="status-dot" />
                {lectureReady ? 'Ready to search' : currentLecture.status || 'Processing'}
              </span>
              <span className="lecture-id">ID {currentLecture.lecture_id}</span>
            </div>
            <h2>{currentLecture.title || 'Lecture ready'}</h2>
            <a className="lecture-link" href={currentLecture.youtube_url} target="_blank" rel="noreferrer">
              {currentLecture.youtube_url}
            </a>
          </section>
        )}

        {currentLecture && !processing && lectureReady && (
          <section className="panel question-panel">
            <div className="panel-heading question-heading">
              <div>
                <p className="section-kicker">Explore the transcript</p>
                <h2>Ask about this lecture</h2>
              </div>
              <span className="question-count">{answers.length} {answers.length === 1 ? 'question' : 'questions'}</span>
            </div>

            <form className="question-form" onSubmit={handleAsk}>
              <label className="visually-hidden" htmlFor="lecture-question">Question</label>
              <textarea
                id="lecture-question"
                value={question}
                maxLength={2000}
                onChange={(event) => {
                  setQuestion(event.target.value)
                  if (error) setError(null)
                }}
                placeholder="What would you like to know?"
                rows="3"
                disabled={asking}
              />
              <div className="question-actions">
                <p className="helper-text">Questions stay connected to the current lecture.</p>
                <button className="primary-button" type="submit" disabled={asking}>
                  {asking ? (
                    <>
                      <Spinner />
                      Thinking
                    </>
                  ) : (
                    'Ask question'
                  )}
                </button>
              </div>
            </form>
          </section>
        )}

        {answers.length > 0 && (
          <section className="answers" aria-live="polite">
            <div className="answers-heading">
              <p className="section-kicker">Conversation</p>
              <h2>Answers from this lecture</h2>
            </div>
            {answers.map((item, index) => (
              <article className="answer-card" key={`${item.question}-${index}`}>
                <div className="question-label">Question {index + 1}</div>
                <h3>{item.question}</h3>
                <div className="answer-divider" />
                <div className="answer-label">Answer</div>
                <p className="answer-text">{item.answer}</p>
                <SourceList sources={item.sources} />
              </article>
            ))}
          </section>
        )}

        {!currentLecture && !processing && answers.length === 0 && (
          <div className="empty-state">
            <span className="empty-line" />
            <p>Your lecture workspace will appear here after processing.</p>
          </div>
        )}

        <footer className="app-footer">
          <span>Frontend client</span>
          <span className="footer-dot">·</span>
          <span>Your lecture, your questions</span>
        </footer>
      </div>
    </main>
  )
}

export default App
