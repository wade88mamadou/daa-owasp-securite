import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../api.js'
import { CATEGORIES, categoryLabel, daysLeft, formatDate } from '../format.js'

export default function PostList() {
  const [searchParams, setSearchParams] = useSearchParams()
  const category = searchParams.get('category') || ''
  const q = searchParams.get('q') || ''
  const page = Number(searchParams.get('page') || 0)

  const [search, setSearch] = useState(q)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api
      .listPosts({ category, q, page })
      .then((result) => {
        if (!active) return
        setData(result)
        setError('')
      })
      .catch((err) => active && setError(err.message))
    return () => {
      active = false
    }
  }, [category, q, page])

  const update = (changes) => {
    const next = new URLSearchParams(searchParams)
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
    if (!('page' in changes)) next.delete('page')
    setSearchParams(next)
  }

  const submitSearch = (event) => {
    event.preventDefault()
    update({ q: search.trim() })
  }

  return (
    <>
      <section className="hero">
        <h1>Les opportunités du BAIO</h1>
        <p>Bourses, stages, concours et événements pour les étudiants de l'Université Alioune Diop.</p>
        <form className="search" role="search" onSubmit={submitSearch}>
          <input
            type="search"
            aria-label="Rechercher une annonce"
            placeholder="Rechercher : bourse, stage, Master…"
            maxLength={100}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="submit" className="btn">
            Rechercher
          </button>
        </form>
      </section>

      <div className="chips" role="group" aria-label="Filtrer par rubrique">
        <button
          type="button"
          className={`chip ${category === '' ? 'chip-active' : ''}`}
          onClick={() => update({ category: '' })}
        >
          Toutes
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.value}
            type="button"
            className={`chip ${category === c.value ? 'chip-active' : ''}`}
            onClick={() => update({ category: c.value })}
          >
            {c.label}
          </button>
        ))}
      </div>

      {error && <p className="alert alert-error">{error}</p>}
      {!data && !error && <p className="muted">Chargement des annonces…</p>}

      {data && data.content.length === 0 && (
        <p className="empty">Aucune annonce ne correspond à votre recherche.</p>
      )}

      {data && data.content.length > 0 && (
        <ul className="post-grid">
          {data.content.map((post) => {
            const left = daysLeft(post.deadline)
            return (
              <li key={post.id} className="card post-card">
                <span className="category">{categoryLabel(post.category)}</span>
                <h2>
                  <Link to={`/annonces/${post.id}`}>{post.title}</Link>
                </h2>
                <div className="post-meta">
                  {post.deadline && (
                    <span className={left !== null && left <= 7 ? 'deadline-soon' : ''}>
                      Date limite : {formatDate(post.deadline)}
                      {left !== null && left >= 0 && ` (J-${left})`}
                      {left !== null && left < 0 && ' (clôturée)'}
                    </span>
                  )}
                  <span>
                    {post.commentCount} question{post.commentCount > 1 ? 's' : ''}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {data && data.totalPages > 1 && (
        <nav className="pagination" aria-label="Pagination">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={page === 0}
            onClick={() => update({ page: String(page - 1) })}
          >
            Précédent
          </button>
          <span>
            Page {page + 1} sur {data.totalPages}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={page + 1 >= data.totalPages}
            onClick={() => update({ page: String(page + 1) })}
          >
            Suivant
          </button>
        </nav>
      )}
    </>
  )
}
