import { useState } from 'react'
import './App.css'

function App() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)

  async function handleSearch(e) {
    e.preventDefault()
    setLoading(true)
    const response = await fetch(`http://localhost:8000/search?q=${encodeURIComponent(query)}`)
    const data = await response.json()
    setResults(data.results)
    setLoading(false)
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

      {loading && <p>Searching...</p>}

      {results.map((r, i) => (
        <div key={i} className="result">
          <strong>⏱️ {formatTime(r.start)}</strong> ({r.start.toFixed(0)}s → {r.end.toFixed(0)}s)
          <p>{r.text}</p>
        </div>
      ))}
    </div>
  )
}

export default App