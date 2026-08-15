const API_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '')
const LECTURE_TIMEOUT_MS = 5 * 60 * 1000
const QUESTION_TIMEOUT_MS = 2 * 60 * 1000

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function messageFromPayload(payload) {
  if (!payload) return null

  if (typeof payload === 'string') {
    const message = payload.trim()
    return message && !/traceback|stack trace|at \w+\s*\(/i.test(message) ? message : null
  }

  if (Array.isArray(payload)) {
    const messages = payload.map(messageFromPayload).filter(Boolean)
    return messages.length ? messages.join(' ') : null
  }

  if (typeof payload === 'object') {
    const candidates = [payload.message, payload.error, payload.detail, payload.msg, payload.title]
    for (const candidate of candidates) {
      const message = messageFromPayload(candidate)
      if (message) return message
    }
  }

  return null
}

async function readResponse(response) {
  if (response.status === 204) return null

  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    try {
      return await response.json()
    } catch {
      return null
    }
  }

  try {
    return await response.text()
  } catch {
    return null
  }
}

export async function requestJson(path, options = {}, timeoutMs = QUESTION_TIMEOUT_MS) {
  if (!API_URL) {
    throw new ApiError('The backend URL is not configured. Set VITE_API_URL before building the app.')
  }

  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      signal: controller.signal,
    })
    const payload = await readResponse(response)

    if (!response.ok) {
      const message = messageFromPayload(payload)
      throw new ApiError(
        message || `The backend could not complete this request (HTTP ${response.status}).`,
        response.status,
      )
    }

    return payload
  } catch (error) {
    if (error instanceof ApiError) throw error

    if (error?.name === 'AbortError') {
      throw new ApiError('The request timed out. The lecture may still be processing; please try again.')
    }

    throw new ApiError('Could not reach the lecture backend. Check the connection and try again.')
  } finally {
    window.clearTimeout(timeoutId)
  }
}

export function createLecture(youtubeUrl) {
  const options = {
    method: 'POST',
    body: JSON.stringify({ url: youtubeUrl }),
  }

  return (async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await requestJson('/lectures', options, LECTURE_TIMEOUT_MS)
      } catch (error) {
        if (error?.status !== 503 || attempt === 2) throw error
        await new Promise((resolve) => window.setTimeout(resolve, 10000))
      }
    }
  })()
}

export function getLecture(lectureId) {
  return requestJson(`/lectures/${encodeURIComponent(lectureId)}`, {}, QUESTION_TIMEOUT_MS)
}

export function askLecture(lectureId, question) {
  return requestJson(`/lectures/${encodeURIComponent(lectureId)}/search`, {
    method: 'POST',
    body: JSON.stringify({ q: question, generate_answer: true }),
  })
}
