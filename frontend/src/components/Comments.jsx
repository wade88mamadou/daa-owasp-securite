import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api.js'
import { useAuth } from '../useAuth.js'
import { formatDateTime } from '../format.js'

const MAX_LENGTH = 1000

function CommentItem({ comment, canEdit, canDelete, onChanged }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(comment.content)
  const [error, setError] = useState('')

  const save = async (event) => {
    event.preventDefault()
    try {
      await api.editComment(comment.id, draft)
      setEditing(false)
      onChanged()
    } catch (err) {
      setError(err.message)
    }
  }

  const remove = async () => {
    if (!window.confirm('Supprimer ce message ?')) return
    try {
      await api.deleteComment(comment.id)
      onChanged()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <li className={`comment ${comment.official ? 'comment-official' : ''}`}>
      <div className="comment-head">
        <strong>{comment.author.fullName}</strong>
        {comment.official && <span className="badge badge-official">Réponse officielle BAIO</span>}
        <span className="muted small">{formatDateTime(comment.createdAt)}</span>
      </div>

      {editing ? (
        <form onSubmit={save} className="comment-edit">
          <textarea
            aria-label="Modifier le message"
            value={draft}
            maxLength={MAX_LENGTH}
            rows={3}
            onChange={(e) => setDraft(e.target.value)}
            required
          />
          <div className="actions">
            <button type="submit" className="btn btn-small">
              Enregistrer
            </button>
            <button type="button" className="btn-link" onClick={() => setEditing(false)}>
              Annuler
            </button>
          </div>
        </form>
      ) : (
        // VULNÉRABLE  : le contenu est interprété comme du HTML
        <p className="comment-body" dangerouslySetInnerHTML={{ __html: comment.content }} />
      )}

      {error && <p className="alert alert-error">{error}</p>}

      {!editing && (canEdit || canDelete) && (
        <div className="comment-actions">
          {canEdit && (
            <button type="button" className="btn-link" onClick={() => setEditing(true)}>
              Modifier
            </button>
          )}
          {canDelete && (
            <button type="button" className="btn-link danger" onClick={remove}>
              Supprimer
            </button>
          )}
        </div>
      )}
    </li>
  )
}

export default function Comments({ postId }) {
  const { user, isAgent } = useAuth()
  const [comments, setComments] = useState([])
  const [content, setContent] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  const load = useCallback(() => {
    api
      .listComments(postId)
      .then(setComments)
      .catch((err) => setError(err.message))
  }, [postId])

  useEffect(() => {
    load()
  }, [load])

  const submit = async (event) => {
    event.preventDefault()
    setSending(true)
    setError('')
    try {
      await api.createComment(postId, content)
      setContent('')
      load()
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="comments-section">
      <h2>Questions et réponses ({comments.length})</h2>

      {comments.length === 0 && <p className="muted">Aucune question pour le moment. Soyez le premier !</p>}

      <ul className="comments">
        {comments.map((comment) => {
          const isAuthor = user?.id === comment.author.id
          return (
            <CommentItem
              key={comment.id}
              comment={comment}
              canEdit={isAuthor}
              canDelete={isAuthor || isAgent}
              onChanged={load}
            />
          )
        })}
      </ul>

      {user ? (
        <form className="card comment-form" onSubmit={submit}>
          <label htmlFor="new-comment">{isAgent ? 'Répondre au nom du BAIO' : 'Poser une question'}</label>
          <textarea
            id="new-comment"
            rows={3}
            maxLength={MAX_LENGTH}
            placeholder="Votre message…"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
          />
          <div className="form-footer">
            <span className="muted small">
              {content.length}/{MAX_LENGTH}
            </span>
            <button type="submit" className="btn" disabled={sending || !content.trim()}>
              {sending ? 'Envoi…' : 'Publier'}
            </button>
          </div>
          {error && <p className="alert alert-error">{error}</p>}
        </form>
      ) : (
        <p className="card login-hint">
          <Link to="/connexion">Connectez-vous</Link> ou <Link to="/inscription">créez un compte</Link> pour poser
          une question.
        </p>
      )}
    </section>
  )
}
