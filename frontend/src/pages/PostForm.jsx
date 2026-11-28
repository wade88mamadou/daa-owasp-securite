import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../api.js'
import { CATEGORIES } from '../format.js'

const EMPTY = { title: '', category: 'BOURSE_ETUDES', content: '', deadline: '', applyUrl: '' }

// Création (sans :id) ou modification (avec :id) d'une annonce
export default function PostForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [form, setForm] = useState(EMPTY)
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!id) return
    api
      .getPost(id)
      .then((post) =>
        setForm({
          title: post.title,
          category: post.category,
          content: post.content,
          deadline: post.deadline || '',
          applyUrl: post.applyUrl || '',
        }),
      )
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [id])

  const change = (field) => (event) => setForm({ ...form, [field]: event.target.value })

  const submit = async (event) => {
    event.preventDefault()
    setSending(true)
    setError('')
    const body = {
      ...form,
      deadline: form.deadline || null,
      applyUrl: form.applyUrl.trim() || null,
    }
    try {
      const saved = id ? await api.updatePost(id, body) : await api.createPost(body)
      navigate(`/annonces/${saved.id}`)
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  if (loading) return <p className="muted">Chargement…</p>

  return (
    <section className="card form-card">
      <Link to="/baio" className="back">
        ← Espace BAIO
      </Link>
      <h1>{id ? "Modifier l'annonce" : 'Nouvelle annonce'}</h1>

      <form onSubmit={submit} className="form">
        <label htmlFor="title">Titre</label>
        <input id="title" value={form.title} onChange={change('title')} minLength={5} maxLength={150} required />

        <label htmlFor="category">Rubrique</label>
        <select id="category" value={form.category} onChange={change('category')}>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>

        <label htmlFor="content">Description</label>
        <textarea id="content" rows={8} value={form.content} onChange={change('content')} maxLength={20000} required />

        <div className="form-row">
          <div>
            <label htmlFor="deadline">Date limite (facultative)</label>
            <input id="deadline" type="date" value={form.deadline} onChange={change('deadline')} />
          </div>
          <div>
            <label htmlFor="applyUrl">Lien de candidature (facultatif)</label>
            <input
              id="applyUrl"
              type="url"
              placeholder="https://…"
              pattern="https://.*"
              title="Le lien doit commencer par https://"
              value={form.applyUrl}
              onChange={change('applyUrl')}
              maxLength={500}
            />
          </div>
        </div>

        {error && <p className="alert alert-error">{error}</p>}

        <div className="actions">
          <button type="submit" className="btn" disabled={sending}>
            {sending ? 'Enregistrement…' : id ? 'Enregistrer' : 'Publier'}
          </button>
          <Link to="/baio" className="btn btn-secondary">
            Annuler
          </Link>
        </div>
      </form>
    </section>
  )
}
