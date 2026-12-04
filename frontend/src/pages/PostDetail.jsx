import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../api.js'
import { useAuth } from '../useAuth.js'
import Comments from '../components/Comments.jsx'
import { categoryLabel, daysLeft, formatDate } from '../format.js'

// N'affiche un lien externe que s'il commence par https:// (défense en profondeur contre javascript:, A05)
function isSafeUrl(url) {
  try {
    return new URL(url).protocol === 'https:'
  } catch {
    return false
  }
}

export default function PostDetail() {
  const { id } = useParams()
  const { isAgent } = useAuth()
  // Le résultat garde l'id demandé : tant qu'il ne correspond pas à l'URL, on affiche « Chargement… »
  const [result, setResult] = useState({ id: null, post: null, error: '' })

  useEffect(() => {
    let active = true
    api
      .getPost(id)
      .then((post) => active && setResult({ id, post, error: '' }))
      .catch(
        (err) =>
          active &&
          setResult({ id, post: null, error: err.status === 404 ? 'Cette annonce est introuvable.' : err.message }),
      )
    return () => {
      active = false
    }
  }, [id])

  const current = result.id === id ? result : { post: null, error: '' }
  const { post, error } = current

  if (error) {
    return (
      <>
        <p className="alert alert-error">{error}</p>
        <Link to="/">← Retour aux annonces</Link>
      </>
    )
  }
  if (!post) return <p className="muted">Chargement…</p>

  const left = daysLeft(post.deadline)

  return (
    <>
      <Link to="/" className="back">
        ← Toutes les annonces
      </Link>

      <article className="card post-detail">
        <span className="category">{categoryLabel(post.category)}</span>
        {post.status === 'ARCHIVED' && <span className="badge badge-muted">Archivée</span>}
        <h1>{post.title}</h1>

        <dl className="facts">
          {post.deadline && (
            <div>
              <dt>Date limite</dt>
              <dd className={left !== null && left <= 7 ? 'deadline-soon' : ''}>
                {formatDate(post.deadline)}
                {left !== null && left >= 0 && ` (J-${left})`}
                {left !== null && left < 0 && ' (clôturée)'}
              </dd>
            </div>
          )}
          <div>
            <dt>Publié par</dt>
            <dd>{post.author.fullName}</dd>
          </div>
        </dl>

        {/* Texte brut : React l'échappe, aucun HTML n'est interprété (A05) */}
        <div className="post-content">{post.content}</div>

        <div className="actions">
          {post.applyUrl && isSafeUrl(post.applyUrl) && (
            <a className="btn" href={post.applyUrl} target="_blank" rel="noopener noreferrer">
              Candidater
            </a>
          )}
          {isAgent && (
            <Link className="btn btn-secondary" to={`/baio/annonces/${post.id}/modifier`}>
              Modifier
            </Link>
          )}
        </div>
      </article>

      {post.status === 'PUBLISHED' && <Comments postId={post.id} />}
    </>
  )
}
