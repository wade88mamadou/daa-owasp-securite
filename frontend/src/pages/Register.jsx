import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../useAuth.js'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  const change = (field) => (event) => setForm({ ...form, [field]: event.target.value })

  const submit = async (event) => {
    event.preventDefault()
    if (form.password !== form.confirm) {
      setError('Les deux mots de passe ne correspondent pas.')
      return
    }
    setSending(true)
    setError('')
    try {
      await register(form.email, form.password, form.fullName)
      navigate('/connexion', { state: { registered: true } })
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="card auth-card">
      <h1>Créer un compte étudiant</h1>
      <form onSubmit={submit} className="form">
        <label htmlFor="fullName">Prénom et nom</label>
        <input id="fullName" value={form.fullName} onChange={change('fullName')} minLength={2} maxLength={80} required />
        <label htmlFor="email">E-mail</label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          value={form.email}
          onChange={change('email')}
          maxLength={120}
          required
        />
        <label htmlFor="password">Mot de passe (8 caractères minimum)</label>
        <input
          id="password"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={change('password')}
          minLength={8}
          maxLength={72}
          required
        />
        <label htmlFor="confirm">Confirmer le mot de passe</label>
        <input
          id="confirm"
          type="password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={change('confirm')}
          required
        />
        {error && <p className="alert alert-error">{error}</p>}
        <button type="submit" className="btn" disabled={sending}>
          {sending ? 'Création…' : 'Créer mon compte'}
        </button>
      </form>
      <p className="muted">
        Déjà inscrit ? <Link to="/connexion">Connectez-vous</Link>
      </p>
    </section>
  )
}
