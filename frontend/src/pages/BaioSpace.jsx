import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api.js'
import { categoryLabel, formatDate } from '../format.js'

// Espace des agents BAIO : gestion des annonces publiées.
// La modération des messages se fait directement sous chaque annonce (bouton « Supprimer »).
export default function BaioSpace() {
  const [data, setData] = useState(null)
  const [page, setPage] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(() => {
    api
      .listPosts({ page, size: 20 })
      .then(setData)
      .catch((err) => setError(err.message))
  }, [page])

  useEffect(() => {
    load()
  }, [load])

  const archive = async (post) => {
    if (!window.confirm(`Archiver « ${post.title} » ? Elle ne sera plus visible des étudiants.`)) return
    try {
      await api.archivePost(post.id)
      setNotice(`Annonce « ${post.title} » archivée.`)
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Espace BAIO</h1>
          <p className="muted">Publiez et gérez les annonces ; modérez les questions depuis chaque annonce.</p>
        </div>
        <Link to="/baio/annonces/nouvelle" className="btn">
          + Nouvelle annonce
        </Link>
      </div>

      {notice && <p className="alert alert-success">{notice}</p>}
      {error && <p className="alert alert-error">{error}</p>}
      {!data && !error && <p className="muted">Chargement…</p>}

      {data && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Annonce</th>
                <th>Rubrique</th>
                <th>Date limite</th>
                <th>Questions</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.content.map((post) => (
                <tr key={post.id}>
                  <td>
                    <Link to={`/annonces/${post.id}`}>{post.title}</Link>
                  </td>
                  <td>{categoryLabel(post.category)}</td>
                  <td>{post.deadline ? formatDate(post.deadline) : '—'}</td>
                  <td>{post.commentCount}</td>
                  <td>
                    <div className="row-actions">
                      <Link to={`/baio/annonces/${post.id}/modifier`}>Modifier</Link>
                      <button type="button" className="btn-link danger" onClick={() => archive(post)}>
                        Archiver
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {data.content.length === 0 && (
                <tr>
                  <td colSpan={5} className="muted">
                    Aucune annonce publiée.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {data && data.totalPages > 1 && (
        <nav className="pagination" aria-label="Pagination">
          <button type="button" className="btn btn-secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Précédent
          </button>
          <span>
            Page {page + 1} sur {data.totalPages}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={page + 1 >= data.totalPages}
            onClick={() => setPage(page + 1)}
          >
            Suivant
          </button>
        </nav>
      )}
    </>
  )
}
