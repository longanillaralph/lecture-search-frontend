import { useState } from 'react'
import './App.css'

function App() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  async function handleSearch(e) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/search?q=${encodeURIComponent(query)}`)

      if (!response.ok) {
        throw new Error(`Server responded with ${response.status}`)
      }

      const data = await response.json()
      setResults(data.results)
    } catch (err) {
      setError('Could not reach the search server. Make sure the backend is running.')
      setResults([])
    } finally {
      setLoading(false)
    }
  }

  function formatTime(seconds) {
    const m = Math.floor(seconds / 60)
    const s = Math.floor(seconds % 60)
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  return (
    <div className="app">
      <h1>🎓 Lecture Search</h1>
      <p>Ask a question about the lecture and jump straight to the moment it was discussed.</p>

      <form onSubmit={handleSearch}>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. what is a tangent line"
        />
        <button type="submit">Search</button>
      </form>

      {loading && <p className="loading">Searching...</p>}
      {error && <p className="error">{error}</p>}

      {results.map((r, i) => (
        <div key={i} className="result">
          <span className="timestamp">⏱️ {formatTime(r.start)}</span>
          <span className="range">({r.start.toFixed(0)}s → {r.end.toFixed(0)}s)</span>
          <p>{r.text}</p>
        </div>
      ))}
    </div>
  )
}

export default App